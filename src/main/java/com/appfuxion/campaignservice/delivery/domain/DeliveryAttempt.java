package com.appfuxion.campaignservice.delivery.domain;

import com.appfuxion.campaignservice.shared.domain.Channel;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "delivery_attempts")
public class DeliveryAttempt {

    @Id
    private String id;

    @Column(name = "tenant_id", nullable = false)
    private String tenantId;

    @Column(name = "campaign_id", nullable = false)
    private String campaignId;

    @Column(name = "notification_job_id", nullable = false)
    private String notificationJobId;

    @Column(name = "attempt_number", nullable = false)
    private int attemptNumber;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Channel channel;

    @Column(nullable = false)
    private String status;

    @Column(name = "provider_response_code", nullable = false)
    private int providerResponseCode;

    @Column(name = "latency_ms", nullable = false)
    private long latencyMs;

    @Column(name = "error_message", length = 512)
    private String errorMessage;

    @Column(name = "attempted_at", nullable = false)
    private Instant attemptedAt;

    protected DeliveryAttempt() {}

    public static DeliveryAttempt record(
            String tenantId,
            String campaignId,
            String notificationJobId,
            int attemptNumber,
            Channel channel,
            boolean success,
            int providerResponseCode,
            long latencyMs,
            String errorMessage) {
        DeliveryAttempt attempt = new DeliveryAttempt();
        attempt.id = UUID.randomUUID().toString();
        attempt.tenantId = tenantId;
        attempt.campaignId = campaignId;
        attempt.notificationJobId = notificationJobId;
        attempt.attemptNumber = attemptNumber;
        attempt.channel = channel;
        attempt.status = success ? "SENT" : "FAILED";
        attempt.providerResponseCode = providerResponseCode;
        attempt.latencyMs = latencyMs;
        attempt.errorMessage = errorMessage;
        attempt.attemptedAt = Instant.now();
        return attempt;
    }

    public String getId() { return id; }
    public String getTenantId() { return tenantId; }
    public String getCampaignId() { return campaignId; }
    public String getNotificationJobId() { return notificationJobId; }
    public int getAttemptNumber() { return attemptNumber; }
    public Channel getChannel() { return channel; }
    public String getStatus() { return status; }
    public int getProviderResponseCode() { return providerResponseCode; }
    public long getLatencyMs() { return latencyMs; }
    public String getErrorMessage() { return errorMessage; }
    public Instant getAttemptedAt() { return attemptedAt; }
}
