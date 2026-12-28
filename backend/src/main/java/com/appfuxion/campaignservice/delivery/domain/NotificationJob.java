package com.appfuxion.campaignservice.delivery.domain;

import com.appfuxion.campaignservice.shared.domain.Channel;
import com.appfuxion.campaignservice.shared.domain.ValueObjects.IdempotencyKey;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "notification_jobs")
public class NotificationJob {

    @Id
    private String id;

    @Column(name = "tenant_id", nullable = false)
    private String tenantId;

    @Column(name = "campaign_id", nullable = false)
    private String campaignId;

    @Column(name = "recipient_id", nullable = false)
    private String recipientId;

    @Column(name = "external_recipient_id", nullable = false)
    private String externalRecipientId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Channel channel;

    @Column(nullable = false)
    private String destination;

    @Column(name = "rendered_message", nullable = false, columnDefinition = "TEXT")
    private String renderedMessage;

    @Column(name = "idempotency_key", nullable = false, unique = true)
    private String idempotencyKey;

    @Column(name = "partition_key", nullable = false)
    private int partitionKey;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private JobStatus status;

    @Column(name = "retry_count", nullable = false)
    private int retryCount;

    @Column(name = "max_retries", nullable = false)
    private int maxRetries;

    @Column(name = "next_retry_at")
    private Instant nextRetryAt;

    @Column(name = "last_error", length = 512)
    private String lastError;

    @Column(name = "rule_reason")
    private String ruleReason;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected NotificationJob() {}

    public static NotificationJob create(
            String tenantId,
            String campaignId,
            String recipientId,
            String externalRecipientId,
            Channel channel,
            String destination,
            String renderedMessage,
            int maxRetries,
            int partitions,
            JobStatus initialStatus,
            Instant nextRetryAt,
            String ruleReason) {
        Instant now = Instant.now();
        NotificationJob job = new NotificationJob();
        job.id = UUID.randomUUID().toString();
        job.tenantId = tenantId;
        job.campaignId = campaignId;
        job.recipientId = recipientId;
        job.externalRecipientId = externalRecipientId;
        job.channel = channel;
        job.destination = destination;
        job.renderedMessage = renderedMessage;
        job.idempotencyKey = IdempotencyKey.of(campaignId, externalRecipientId, channel).value();
        job.partitionKey = Math.floorMod((tenantId + ":" + externalRecipientId).hashCode(), Math.max(1, partitions));
        job.status = initialStatus;
        job.retryCount = 0;
        job.maxRetries = maxRetries;
        job.nextRetryAt = nextRetryAt;
        job.ruleReason = ruleReason;
        job.createdAt = now;
        job.updatedAt = now;
        return job;
    }

    public void markSent() {
        this.status = JobStatus.SENT;
        this.nextRetryAt = null;
        this.lastError = null;
        this.updatedAt = Instant.now();
    }

    public boolean recordFailure(String errorMessage, Instant retryAt) {
        this.lastError = errorMessage != null && errorMessage.length() > 500
                ? errorMessage.substring(0, 500)
                : errorMessage;
        this.updatedAt = Instant.now();
        if (this.retryCount < this.maxRetries) {
            this.retryCount += 1;
            this.status = JobStatus.PENDING;
            this.nextRetryAt = retryAt;
            return true;
        }
        this.status = JobStatus.FAILED;
        this.nextRetryAt = null;
        return false;
    }

    public String getId() { return id; }
    public String getTenantId() { return tenantId; }
    public String getCampaignId() { return campaignId; }
    public String getRecipientId() { return recipientId; }
    public String getExternalRecipientId() { return externalRecipientId; }
    public Channel getChannel() { return channel; }
    public String getDestination() { return destination; }
    public String getRenderedMessage() { return renderedMessage; }
    public String getIdempotencyKey() { return idempotencyKey; }
    public int getPartitionKey() { return partitionKey; }
    public JobStatus getStatus() { return status; }
    public int getRetryCount() { return retryCount; }
    public int getMaxRetries() { return maxRetries; }
    public Instant getNextRetryAt() { return nextRetryAt; }
    public String getLastError() { return lastError; }
    public String getRuleReason() { return ruleReason; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
