package com.appfuxion.campaignservice.campaign.domain;

import com.appfuxion.campaignservice.shared.domain.Channel;
import com.appfuxion.campaignservice.shared.domain.ValueObjects.TenantId;
import com.appfuxion.campaignservice.shared.util.MaskingUtils;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.Locale;
import java.util.UUID;

@Entity
@Table(name = "campaigns")
public class Campaign {

    @Id
    private String id;

    @Column(name = "tenant_id", nullable = false)
    private String tenantId;

    @Column(nullable = false)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Channel channel;

    @Column(name = "message_template", nullable = false, columnDefinition = "TEXT")
    private String messageTemplate;

    @Column(name = "message_hash", nullable = false)
    private String messageHash;

    @Column(nullable = false)
    private boolean transactional;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private CampaignStatus status;

    @Column(name = "scheduled_at")
    private Instant scheduledAt;

    @Column(name = "total_recipients", nullable = false)
    private int totalRecipients;

    @Column(name = "sent_count", nullable = false)
    private int sentCount;

    @Column(name = "failed_count", nullable = false)
    private int failedCount;

    @Column(name = "skipped_count", nullable = false)
    private int skippedCount;

    @Column(name = "delayed_count", nullable = false)
    private int delayedCount;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Campaign() {}

    public static Campaign create(
            TenantId tenantId,
            String name,
            Channel channel,
            String messageTemplate,
            boolean transactional,
            Instant scheduledAt) {
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Campaign name is required");
        }
        if (messageTemplate == null || messageTemplate.isBlank()) {
            throw new IllegalArgumentException("Message template is required");
        }
        Instant now = Instant.now();
        Campaign campaign = new Campaign();
        campaign.id = generateReadableId(tenantId.value(), channel, name);
        campaign.tenantId = tenantId.value();
        campaign.name = name.trim();
        campaign.channel = channel;
        campaign.messageTemplate = messageTemplate;
        campaign.messageHash = MaskingUtils.sha256(channel.name() + ":" + messageTemplate.trim());
        campaign.transactional = transactional;
        campaign.scheduledAt = scheduledAt;
        campaign.status = (scheduledAt != null && scheduledAt.isAfter(now))
                ? CampaignStatus.SCHEDULED
                : CampaignStatus.RUNNING;
        campaign.createdAt = now;
        campaign.updatedAt = now;
        return campaign;
    }

    private static String generateReadableId(String tenantId, Channel channel, String name) {
        String tenantSlug = slugify(tenantId.replaceFirst("^tenant-", "").replaceFirst("-\\d+$", ""), 12, "tenant");
        String channelSlug = channel.name().toLowerCase(Locale.ROOT);
        String nameSlug = slugify(name, 22, "campaign");
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 6);
        String candidate = "cmp-" + tenantSlug + "-" + channelSlug + "-" + nameSlug + "-" + suffix;
        return candidate.length() <= 64 ? candidate : candidate.substring(0, 64);
    }

    private static String slugify(String raw, int maxLen, String fallback) {
        if (raw == null || raw.isBlank()) {
            return fallback;
        }
        String slug = raw.toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-+|-+$", "");
        if (slug.isEmpty()) {
            return fallback;
        }
        if (slug.length() <= maxLen) {
            return slug;
        }
        String cut = slug.substring(0, maxLen).replaceAll("-+$", "");
        return cut.isEmpty() ? fallback : cut;
    }

    public void attachInitialCounts(int total, int skipped, int delayed) {
        this.totalRecipients = total;
        this.skippedCount = skipped;
        this.delayedCount = delayed;
        if (total > 0 && skipped == total) {
            this.status = CampaignStatus.COMPLETED;
        }
        this.updatedAt = Instant.now();
    }

    public void markRunning() {
        this.status = CampaignStatus.RUNNING;
        this.updatedAt = Instant.now();
    }

    public boolean isDueForExecution(Instant now) {
        return this.status == CampaignStatus.SCHEDULED
                && (this.scheduledAt == null || !this.scheduledAt.isAfter(now));
    }

    public String getId() { return id; }
    public String getTenantId() { return tenantId; }
    public String getName() { return name; }
    public Channel getChannel() { return channel; }
    public String getMessageTemplate() { return messageTemplate; }
    public String getMessageHash() { return messageHash; }
    public boolean isTransactional() { return transactional; }
    public CampaignStatus getStatus() { return status; }
    public Instant getScheduledAt() { return scheduledAt; }
    public int getTotalRecipients() { return totalRecipients; }
    public int getSentCount() { return sentCount; }
    public int getFailedCount() { return failedCount; }
    public int getSkippedCount() { return skippedCount; }
    public int getDelayedCount() { return delayedCount; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
