package com.appfuxion.campaignservice.rules;

import com.appfuxion.campaignservice.shared.domain.Channel;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "suppression_list")
public class SuppressionEntry {

    @Id
    private String id;

    @Column(name = "tenant_id", nullable = false)
    private String tenantId;

    @Column(name = "external_recipient_id", nullable = false)
    private String externalRecipientId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Channel channel;

    @Column(nullable = false)
    private String reason;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected SuppressionEntry() {}

    public String getId() { return id; }
    public String getTenantId() { return tenantId; }
    public String getExternalRecipientId() { return externalRecipientId; }
    public Channel getChannel() { return channel; }
    public String getReason() { return reason; }
    public Instant getCreatedAt() { return createdAt; }
}
