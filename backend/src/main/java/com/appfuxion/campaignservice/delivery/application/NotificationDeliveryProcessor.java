package com.appfuxion.campaignservice.delivery.application;

import com.appfuxion.campaignservice.campaign.domain.Campaign;
import com.appfuxion.campaignservice.campaign.domain.CampaignStatus;
import com.appfuxion.campaignservice.campaign.infrastructure.persistence.CampaignRepository;
import com.appfuxion.campaignservice.delivery.domain.DeliveryAttempt;
import com.appfuxion.campaignservice.delivery.domain.JobStatus;
import com.appfuxion.campaignservice.delivery.domain.NotificationJob;
import com.appfuxion.campaignservice.delivery.infrastructure.persistence.DeliveryAttemptRepository;
import com.appfuxion.campaignservice.delivery.infrastructure.persistence.NotificationJobRepository;
import com.appfuxion.campaignservice.provider.application.SimulatedProviderService;
import com.appfuxion.campaignservice.provider.application.SimulatedProviderService.ProviderSendRequest;
import com.appfuxion.campaignservice.provider.application.SimulatedProviderService.ProviderSendResponse;
import com.appfuxion.campaignservice.provider.infrastructure.ProviderNotificationLogRepository;
import com.appfuxion.campaignservice.shared.logging.MdcContext;
import com.appfuxion.campaignservice.shared.util.MaskingUtils;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class NotificationDeliveryProcessor {

    private static final Logger log = LoggerFactory.getLogger(NotificationDeliveryProcessor.class);

    private final NotificationJobRepository jobRepository;
    private final DeliveryAttemptRepository attemptRepository;
    private final CampaignRepository campaignRepository;
    private final ProviderNotificationLogRepository providerLogRepository;
    private final TokenBucketRateLimiter rateLimiter;
    private final ChannelCircuitBreaker circuitBreaker;
    private final ExponentialBackoffPolicy backoffPolicy;
    private final SimulatedProviderService providerService;
    private final SimpMessagingTemplate messagingTemplate;

    public NotificationDeliveryProcessor(
            NotificationJobRepository jobRepository,
            DeliveryAttemptRepository attemptRepository,
            CampaignRepository campaignRepository,
            ProviderNotificationLogRepository providerLogRepository,
            TokenBucketRateLimiter rateLimiter,
            ChannelCircuitBreaker circuitBreaker,
            ExponentialBackoffPolicy backoffPolicy,
            SimulatedProviderService providerService,
            SimpMessagingTemplate messagingTemplate) {
        this.jobRepository = jobRepository;
        this.attemptRepository = attemptRepository;
        this.campaignRepository = campaignRepository;
        this.providerLogRepository = providerLogRepository;
        this.rateLimiter = rateLimiter;
        this.circuitBreaker = circuitBreaker;
        this.backoffPolicy = backoffPolicy;
        this.providerService = providerService;
        this.messagingTemplate = messagingTemplate;
    }

    public void processJob(String jobId) {
        Optional<NotificationJob> optJob = jobRepository.findById(jobId);
        if (optJob.isEmpty()) {
            return;
        }
        NotificationJob job = optJob.get();
        Instant now = Instant.now();

        if (job.getNextRetryAt() != null && job.getNextRetryAt().isAfter(now)) {
            return;
        }

        int claimed = jobRepository.claimForProcessing(jobId, now);
        if (claimed == 0) {
            return; // Idempotent guard: already claimed or terminal
        }

        try (MdcContext ignored = MdcContext.open(
                job.getTenantId(),
                job.getCampaignId(),
                job.getId(),
                job.getIdempotencyKey(),
                job.getRetryCount(),
                JobStatus.PROCESSING.name())) {

            // Double-check DB-level idempotency before hitting provider
            if (providerLogRepository.existsByNotificationJobId(job.getId())) {
                job.markSent();
                jobRepository.save(job);
                campaignRepository.incrementSentCount(job.getCampaignId(), Instant.now());
                recomputeCampaignStatus(job.getCampaignId());
                log.info("Idempotent recovery: job already logged in provider_notification_logs");
                return;
            }

            if (!circuitBreaker.allowRequest(job.getChannel())) {
                Instant retryAt = Instant.now().plusSeconds(5);
                jobRepository.deferWithoutRetryIncrement(
                        job.getId(), retryAt, "Circuit breaker OPEN for " + job.getChannel(), Instant.now());
                log.warn("Deferred notification due to OPEN circuit breaker for channel={}", job.getChannel());
                return;
            }

            if (!rateLimiter.tryAcquire(job.getChannel())) {
                Instant retryAt = Instant.now().plusSeconds(1);
                jobRepository.deferWithoutRetryIncrement(
                        job.getId(), retryAt, "Throttled by per-channel 100 req/min rate limit", Instant.now());
                log.debug("Rate limit throttled for channel={}, rescheduled +1s", job.getChannel());
                return;
            }

            ProviderSendResponse response = providerService.send(
                    job.getChannel(),
                    new ProviderSendRequest(
                            job.getTenantId(),
                            job.getCampaignId(),
                            job.getId(),
                            job.getDestination(),
                            job.getRenderedMessage()
                    )
            );

            int attemptNum = job.getRetryCount() + 1;
            attemptRepository.save(DeliveryAttempt.record(
                    job.getTenantId(),
                    job.getCampaignId(),
                    job.getId(),
                    attemptNum,
                    job.getChannel(),
                    response.success(),
                    response.statusCode(),
                    response.latencyMs(),
                    response.success() ? null : response.message()
            ));

            if (response.success()) {
                circuitBreaker.recordSuccess(job.getChannel());
                job.markSent();
                jobRepository.save(job);
                campaignRepository.incrementSentCount(job.getCampaignId(), Instant.now());
                MdcContext.updateStatus(JobStatus.SENT.name(), job.getRetryCount());
                log.info("Notification delivered destination={}",
                        MaskingUtils.maskDestination(job.getDestination(), job.getChannel().name()));
            } else {
                circuitBreaker.recordFailure(job.getChannel());
                Instant retryAt = backoffPolicy.nextRetryAt(Instant.now(), job.getRetryCount() + 1);
                boolean willRetry = job.recordFailure(response.message(), retryAt);
                jobRepository.save(job);
                if (!willRetry) {
                    campaignRepository.incrementFailedCount(job.getCampaignId(), Instant.now());
                    MdcContext.updateStatus(JobStatus.FAILED.name(), job.getRetryCount());
                    log.error("Notification permanently failed after max retries error={}", response.message());
                } else {
                    MdcContext.updateStatus(JobStatus.PENDING.name(), job.getRetryCount());
                    log.warn("Notification failed, scheduled retry #{} at {}", job.getRetryCount(), retryAt);
                }
            }

            recomputeCampaignStatus(job.getCampaignId());
            broadcastCampaignUpdate(job.getCampaignId());
        }
    }

    public void recomputeCampaignStatus(String campaignId) {
        long activeCount = jobRepository.countByCampaignIdAndStatusIn(
                campaignId, List.of(JobStatus.PENDING, JobStatus.PROCESSING, JobStatus.DELAYED));
        if (activeCount > 0) {
            return;
        }
        Optional<Campaign> opt = campaignRepository.findById(campaignId);
        if (opt.isEmpty()) {
            return;
        }
        Campaign campaign = opt.get();
        if (campaign.getStatus() == CampaignStatus.SCHEDULED) {
            return;
        }
        long sentCount = jobRepository.countByCampaignIdAndStatus(campaignId, JobStatus.SENT);
        long failedCount = jobRepository.countByCampaignIdAndStatus(campaignId, JobStatus.FAILED);
        CampaignStatus terminal = (sentCount == 0 && failedCount > 0)
                ? CampaignStatus.FAILED
                : CampaignStatus.COMPLETED;
        campaignRepository.updateStatus(campaignId, terminal, Instant.now());
    }

    public void broadcastCampaignUpdate(String campaignId) {
        try {
            campaignRepository.findById(campaignId).ifPresent(campaign ->
                    messagingTemplate.convertAndSend("/topic/campaigns", Map.of(
                            "campaignId", campaign.getId(),
                            "tenantId", campaign.getTenantId(),
                            "status", campaign.getStatus().name(),
                            "sentCount", campaign.getSentCount(),
                            "failedCount", campaign.getFailedCount(),
                            "totalRecipients", campaign.getTotalRecipients()
                    ))
            );
        } catch (Exception ignored) {
            // Non-fatal if no WebSocket subscribers connected
        }
    }
}
