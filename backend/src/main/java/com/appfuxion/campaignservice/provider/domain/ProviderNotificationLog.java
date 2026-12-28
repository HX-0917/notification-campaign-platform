package com.appfuxion.campaignservice.provider.domain;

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
@Table(name = "provider_notification_logs")
public class ProviderNotificationLog {

    @Id
    private String id;

    @Column(name = "tenant_id", nullable = false)
    private String tenantId;

    @Column(name = "campaign_id", nullable = false)
    private String campaignId;

    @Column(name = "notification_job_id", nullable = false, unique = true)
    private String notificationJobId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Channel channel;

    @Column(name = "masked_destination", nullable = false)
    private String maskedDestination;

    @Column(name = "message_preview", nullable = false)
    private String messagePreview;

    @Column(name = "provider_status", nullable = false)
    private String providerStatus;

    @Column(name = "latency_ms", nullable = false)
    private long latencyMs;

    @Column(name = "logged_at", nullable = false)
    private Instant loggedAt;

    protected ProviderNotificationLog() {}

    public static ProviderNotificationLog create(
            String tenantId,
            String campaignId,
            String notificationJobId,
            Channel channel,
            String maskedDestination,
            String messagePreview,
            String providerStatus,
            long latencyMs) {
        ProviderNotificationLog log = new ProviderNotificationLog();
        log.id = UUID.randomUUID().toString();
        log.tenantId = tenantId;
        log.campaignId = campaignId;
        log.notificationJobId = notificationJobId;
        log.channel = channel;
        log.maskedDestination = maskedDestination;
        log.messagePreview = messagePreview;
        log.providerStatus = providerStatus;
        log.latencyMs = latencyMs;
        log.loggedAt = Instant.now();
        return log;
    }

    public String getId() { return id; }
    public String getTenantId() { return tenantId; }
    public String getCampaignId() { return campaignId; }
    public String getNotificationJobId() { return notificationJobId; }
    public Channel getChannel() { return channel; }
    public String getMaskedDestination() { return maskedDestination; }
    public String getMessagePreview() { return messagePreview; }
    public String getProviderStatus() { return providerStatus; }
    public long getLatencyMs() { return latencyMs; }
    public Instant getLoggedAt() { return loggedAt; }
}
