package com.appfuxion.campaignservice.campaign.application;

import com.appfuxion.campaignservice.campaign.domain.Campaign;
import com.appfuxion.campaignservice.campaign.domain.CampaignStatus;
import com.appfuxion.campaignservice.campaign.domain.Tenant;
import com.appfuxion.campaignservice.campaign.infrastructure.persistence.CampaignRepository;
import com.appfuxion.campaignservice.campaign.infrastructure.persistence.TenantRepository;
import com.appfuxion.campaignservice.delivery.application.ChannelCircuitBreaker;
import com.appfuxion.campaignservice.delivery.application.PartitionedWorkerPool;
import com.appfuxion.campaignservice.delivery.application.TokenBucketRateLimiter;
import com.appfuxion.campaignservice.delivery.domain.DeliveryAttempt;
import com.appfuxion.campaignservice.delivery.domain.JobStatus;
import com.appfuxion.campaignservice.delivery.domain.NotificationJob;
import com.appfuxion.campaignservice.delivery.infrastructure.persistence.DeliveryAttemptRepository;
import com.appfuxion.campaignservice.delivery.infrastructure.persistence.NotificationJobRepository;
import com.appfuxion.campaignservice.provider.domain.ProviderNotificationLog;
import com.appfuxion.campaignservice.provider.infrastructure.ProviderNotificationLogRepository;
import com.appfuxion.campaignservice.rules.SuppressionEntry;
import com.appfuxion.campaignservice.rules.SuppressionRepository;
import com.appfuxion.campaignservice.shared.api.ResourceNotFoundException;
import com.appfuxion.campaignservice.shared.domain.Channel;
import com.appfuxion.campaignservice.shared.util.MaskingUtils;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class CampaignQueryService {

    private static final DateTimeFormatter BUCKET_FORMATTER =
            DateTimeFormatter.ofPattern("HH:mm:ss").withZone(ZoneId.systemDefault());

    public record CampaignSummaryDto(
            String id,
            String tenantId,
            String name,
            Channel channel,
            String messageTemplate,
            CampaignStatus status,
            int totalRecipients,
            int sentCount,
            int failedCount,
            int skippedCount,
            int delayedCount,
            long pendingCount,
            Instant scheduledAt,
            Instant createdAt,
            Instant updatedAt
    ) {}

    public record DeliveryRatePoint(String timeLabel, int sent, int failed, double deliveryRatePct,
                                    long bucketEpochSeconds) {}

    public record ErrorBreakdownItem(String error, long count) {}

    public record JobItemDto(
            String id,
            String externalRecipientId,
            String maskedDestination,
            JobStatus status,
            int retryCount,
            String lastError,
            String ruleReason,
            Instant updatedAt
    ) {}

    public record CampaignDetailDto(
            CampaignSummaryDto campaign,
            double deliveryRatePct,
            double throughputPerMinute,
            long retryQueueSize,
            long activeQueueBacklog,
            String circuitBreakerState,
            int rateLimitPerMinute,
            List<DeliveryRatePoint> deliveryRateSeries,
            List<ErrorBreakdownItem> errorBreakdown,
            List<ProviderNotificationLog> providerLogs,
            List<JobItemDto> recentJobs
    ) {}

    private final CampaignRepository campaignRepository;
    private final TenantRepository tenantRepository;
    private final NotificationJobRepository jobRepository;
    private final DeliveryAttemptRepository attemptRepository;
    private final ProviderNotificationLogRepository providerLogRepository;
    private final SuppressionRepository suppressionRepository;
    private final PartitionedWorkerPool workerPool;
    private final ChannelCircuitBreaker circuitBreaker;
    private final TokenBucketRateLimiter rateLimiter;

    public CampaignQueryService(
            CampaignRepository campaignRepository,
            TenantRepository tenantRepository,
            NotificationJobRepository jobRepository,
            DeliveryAttemptRepository attemptRepository,
            ProviderNotificationLogRepository providerLogRepository,
            SuppressionRepository suppressionRepository,
            PartitionedWorkerPool workerPool,
            ChannelCircuitBreaker circuitBreaker,
            TokenBucketRateLimiter rateLimiter) {
        this.campaignRepository = campaignRepository;
        this.tenantRepository = tenantRepository;
        this.jobRepository = jobRepository;
        this.attemptRepository = attemptRepository;
        this.providerLogRepository = providerLogRepository;
        this.suppressionRepository = suppressionRepository;
        this.workerPool = workerPool;
        this.circuitBreaker = circuitBreaker;
        this.rateLimiter = rateLimiter;
    }

    @Transactional(readOnly = true)
    public Page<CampaignSummaryDto> listCampaigns(
            String tenantId,
            Channel channel,
            CampaignStatus status,
            String search,
            int page,
            int size) {
        PageRequest pageable = PageRequest.of(
                Math.max(0, page),
                Math.min(100, Math.max(1, size)),
                Sort.by(Sort.Direction.DESC, "createdAt")
        );
        return campaignRepository.searchCampaigns(tenantId, channel, status, search, pageable)
                .map(this::toSummary);
    }

    @Transactional(readOnly = true)
    public CampaignDetailDto getCampaignDetail(String id) {
        Campaign campaign = campaignRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Campaign not found: " + id));
        CampaignSummaryDto summary = toSummary(campaign);

        List<DeliveryAttempt> attempts = attemptRepository.findByCampaignIdOrderByAttemptedAtAsc(id);
        long retryQueueSize = jobRepository.countByCampaignIdAndStatusAndRetryCountGreaterThan(
                id, JobStatus.PENDING, 0);

        double deliveryRatePct = summary.totalRecipients() == 0
                ? 0.0
                : Math.round((summary.sentCount() * 10000.0) / summary.totalRecipients()) / 100.0;

        double throughputPerMinute = computeThroughputPerMinute(attempts);
        List<DeliveryRatePoint> series = buildDeliveryRateSeries(attempts);
        List<ErrorBreakdownItem> errorBreakdown = buildErrorBreakdown(attempts);
        List<ProviderNotificationLog> providerLogs = providerLogRepository.findTop50ByCampaignIdOrderByLoggedAtDesc(id);
        List<JobItemDto> recentJobs = jobRepository.findTop50ByCampaignIdOrderByUpdatedAtDesc(id)
                .stream()
                .map(this::toJobDto)
                .toList();

        return new CampaignDetailDto(
                summary,
                deliveryRatePct,
                throughputPerMinute,
                retryQueueSize,
                workerPool.totalQueueBacklog(),
                circuitBreaker.getState(campaign.getChannel()).name(),
                rateLimiter.getRequestsPerMinute(),
                series,
                errorBreakdown,
                providerLogs,
                recentJobs
        );
    }

    @Transactional(readOnly = true)
    public List<Tenant> listTenants() {
        return tenantRepository.findAll(Sort.by("name"));
    }

    @Transactional(readOnly = true)
    public List<SuppressionEntry> listSuppressionEntries() {
        return suppressionRepository.findAll(Sort.by("tenantId", "channel", "externalRecipientId"));
    }

    private CampaignSummaryDto toSummary(Campaign c) {
        long pending = jobRepository.countByCampaignIdAndStatusIn(
                c.getId(), List.of(JobStatus.PENDING, JobStatus.PROCESSING, JobStatus.DELAYED));
        return new CampaignSummaryDto(
                c.getId(),
                c.getTenantId(),
                c.getName(),
                c.getChannel(),
                c.getMessageTemplate(),
                c.getStatus(),
                c.getTotalRecipients(),
                c.getSentCount(),
                c.getFailedCount(),
                c.getSkippedCount(),
                c.getDelayedCount(),
                pending,
                c.getScheduledAt(),
                c.getCreatedAt(),
                c.getUpdatedAt()
        );
    }

    private JobItemDto toJobDto(NotificationJob job) {
        return new JobItemDto(
                job.getId(),
                job.getExternalRecipientId(),
                MaskingUtils.maskDestination(job.getDestination(), job.getChannel().name()),
                job.getStatus(),
                job.getRetryCount(),
                job.getLastError(),
                job.getRuleReason(),
                job.getUpdatedAt()
        );
    }

    private double computeThroughputPerMinute(List<DeliveryAttempt> attempts) {
        if (attempts.isEmpty()) {
            return 0.0;
        }
        Instant first = attempts.get(0).getAttemptedAt();
        Instant last = attempts.get(attempts.size() - 1).getAttemptedAt();
        long millis = Math.max(1000L, Duration.between(first, last).toMillis());
        double perMin = (attempts.size() * 60_000.0) / millis;
        return Math.round(perMin * 10.0) / 10.0;
    }

    private List<DeliveryRatePoint> buildDeliveryRateSeries(List<DeliveryAttempt> attempts) {
        if (attempts.isEmpty()) {
            return List.of();
        }
        Map<Long, int[]> buckets = new LinkedHashMap<>();
        for (DeliveryAttempt attempt : attempts) {
            long bucketEpochSec = (attempt.getAttemptedAt().getEpochSecond() / 5) * 5;
            int[] counts = buckets.computeIfAbsent(bucketEpochSec, k -> new int[2]);
            if ("SENT".equals(attempt.getStatus())) {
                counts[0]++;
            } else {
                counts[1]++;
            }
        }
        List<DeliveryRatePoint> points = new ArrayList<>();
        for (Map.Entry<Long, int[]> entry : buckets.entrySet()) {
            int sent = entry.getValue()[0];
            int failed = entry.getValue()[1];
            int total = sent + failed;
            double pct = total == 0 ? 0.0 : Math.round((sent * 1000.0) / total) / 10.0;
            String label = BUCKET_FORMATTER.format(Instant.ofEpochSecond(entry.getKey()));
            points.add(new DeliveryRatePoint(label, sent, failed, pct, entry.getKey()));
        }
        return points;
    }

    private List<ErrorBreakdownItem> buildErrorBreakdown(List<DeliveryAttempt> attempts) {
        Map<String, Long> counts = new LinkedHashMap<>();
        for (DeliveryAttempt attempt : attempts) {
            if (!"SENT".equals(attempt.getStatus())) {
                String key = attempt.getErrorMessage() != null && !attempt.getErrorMessage().isBlank()
                        ? attempt.getErrorMessage()
                        : "HTTP " + attempt.getProviderResponseCode();
                counts.merge(key, 1L, Long::sum);
            }
        }
        return counts.entrySet().stream()
                .map(e -> new ErrorBreakdownItem(e.getKey(), e.getValue()))
                .toList();
    }
}
