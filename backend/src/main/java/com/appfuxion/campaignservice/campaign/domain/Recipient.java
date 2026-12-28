package com.appfuxion.campaignservice.campaign.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "recipients")
public class Recipient {

    @Id
    private String id;

    @Column(name = "tenant_id", nullable = false)
    private String tenantId;

    @Column(name = "campaign_id", nullable = false)
    private String campaignId;

    @Column(name = "external_recipient_id", nullable = false)
    private String externalRecipientId;

    private String email;

    private String phone;

    @Column(nullable = false)
    private String timezone;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected Recipient() {}

    public Recipient(
            String tenantId,
            String campaignId,
            String externalRecipientId,
            String email,
            String phone,
            String timezone) {
        this.id = UUID.randomUUID().toString();
        this.tenantId = tenantId;
        this.campaignId = campaignId;
        this.externalRecipientId = externalRecipientId;
        this.email = email;
        this.phone = phone;
        this.timezone = (timezone == null || timezone.isBlank()) ? "Asia/Kuala_Lumpur" : timezone.trim();
        this.createdAt = Instant.now();
    }

    public String getId() { return id; }
    public String getTenantId() { return tenantId; }
    public String getCampaignId() { return campaignId; }
    public String getExternalRecipientId() { return externalRecipientId; }
    public String getEmail() { return email; }
    public String getPhone() { return phone; }
    public String getTimezone() { return timezone; }
    public Instant getCreatedAt() { return createdAt; }
}
