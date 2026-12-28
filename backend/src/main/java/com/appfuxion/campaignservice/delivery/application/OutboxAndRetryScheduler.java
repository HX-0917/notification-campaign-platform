package com.appfuxion.campaignservice.delivery.application;

import com.appfuxion.campaignservice.campaign.domain.Campaign;
import com.appfuxion.campaignservice.campaign.domain.CampaignStatus;
import com.appfuxion.campaignservice.campaign.domain.OutboxEvent;
import com.appfuxion.campaignservice.campaign.infrastructure.persistence.CampaignRepository;
import com.appfuxion.campaignservice.campaign.infrastructure.persistence.OutboxEventRepository;
import com.appfuxion.campaignservice.delivery.domain.JobStatus;
import com.appfuxion.campaignservice.delivery.domain.NotificationJob;
import com.appfuxion.campaignservice.delivery.infrastructure.persistence.NotificationJobRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

@Component
public class OutboxAndRetryScheduler {

    private static final Logger log = LoggerFactory.getLogger(OutboxAndRetryScheduler.class);

    private final OutboxEventRepository outboxRepository;
    private final CampaignRepository campaignRepository;
    private final NotificationJobRepository jobRepository;
    private final PartitionedWorkerPool workerPool;

    public OutboxAndRetryScheduler(
            OutboxEventRepository outboxRepository,
            CampaignRepository campaignRepository,
            NotificationJobRepository jobRepository,
            PartitionedWorkerPool workerPool) {
        this.outboxRepository = outboxRepository;
        this.campaignRepository = campaignRepository;
        this.jobRepository = jobRepository;
        this.workerPool = workerPool;
    }

    @Scheduled(fixedDelayString = "${app.worker.outbox-poll-interval-ms:500}")
    @Transactional
    public void pollOutboxEvents() {
        List<OutboxEvent> pending = outboxRepository.findByStatusOrderByCreatedAtAsc("PENDING", PageRequest.of(0, 50));
        Instant now = Instant.now();
        for (OutboxEvent event : pending) {
            if ("CampaignCreated".equals(event.getEventType()) || "CampaignRetryRequested".equals(event.getEventType())) {
                String campaignId = event.getAggregateId();
                Campaign campaign = campaignRepository.findById(campaignId).orElse(null);
                if (campaign != null && campaign.getStatus() == CampaignStatus.SCHEDULED && !campaign.isDueForExecution(now)) {
                    continue; // Wait until scheduled_at arrives
                }
                List<NotificationJob> jobs = jobRepository.findReadyToDispatch(campaignId, now);
                int submitted = 0;
                for (NotificationJob job : jobs) {
                    if (workerPool.trySubmit(job.getPartitionKey(), job.getId())) {
                        submitted++;
                    } else {
                        log.warn("Back-pressure engaged: partition queue full while dispatching campaign={}", campaignId);
                        break;
                    }
                }
                event.markPublished();
                outboxRepository.save(event);
                log.info("Published outbox event={} campaign={} enqueuedJobs={}", event.getEventType(), campaignId, submitted);
            } else {
                event.markPublished();
                outboxRepository.save(event);
            }
        }
    }

    @Scheduled(fixedDelayString = "${app.worker.retry-poll-interval-ms:2000}")
    public void pollScheduledCampaignsAndRetries() {
        Instant now = Instant.now();

        List<Campaign> dueCampaigns = campaignRepository.findByStatusAndScheduledAtLessThanEqual(CampaignStatus.SCHEDULED, now);
        for (Campaign campaign : dueCampaigns) {
            campaign.markRunning();
            campaignRepository.save(campaign);
            List<NotificationJob> ready = jobRepository.findReadyToDispatch(campaign.getId(), now);
            for (NotificationJob job : ready) {
                if (!workerPool.trySubmit(job.getPartitionKey(), job.getId())) {
                    break;
                }
            }
        }

        List<NotificationJob> dueJobs = jobRepository.findDueForRetryOrDnd(
                List.of(JobStatus.PENDING, JobStatus.DELAYED),
                now,
                PageRequest.of(0, 200)
        );
        for (NotificationJob job : dueJobs) {
            if (!workerPool.trySubmit(job.getPartitionKey(), job.getId())) {
                break; // Back-pressure: wait for next poll cycle
            }
        }
    }
}
