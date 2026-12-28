package com.appfuxion.campaignservice.campaign.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "tenants")
public class Tenant {

    @Id
    private String id;

    @Column(nullable = false)
    private String name;

    @Column(name = "plan_tier", nullable = false)
    private String planTier;

    @Column(name = "monthly_campaign_limit", nullable = false)
    private int monthlyCampaignLimit;

    @Column(name = "monthly_message_limit", nullable = false)
    private int monthlyMessageLimit;

    @Column(name = "campaigns_used_this_month", nullable = false)
    private int campaignsUsedThisMonth;

    @Column(name = "messages_used_this_month", nullable = false)
    private int messagesUsedThisMonth;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected Tenant() {}

    public Tenant(String id, String name, String planTier, int monthlyCampaignLimit, int monthlyMessageLimit) {
        this.id = id;
        this.name = name;
        this.planTier = planTier;
        this.monthlyCampaignLimit = monthlyCampaignLimit;
        this.monthlyMessageLimit = monthlyMessageLimit;
        this.campaignsUsedThisMonth = 0;
        this.messagesUsedThisMonth = 0;
        this.createdAt = Instant.now();
    }

    public boolean canLaunchCampaign(int requestedMessages) {
        return campaignsUsedThisMonth + 1 <= monthlyCampaignLimit
                && messagesUsedThisMonth + requestedMessages <= monthlyMessageLimit;
    }

    public void recordUsage(int messagesCount) {
        if (!canLaunchCampaign(messagesCount)) {
            throw new IllegalStateException("Tenant has exceeded monthly billing limit");
        }
        this.campaignsUsedThisMonth += 1;
        this.messagesUsedThisMonth += messagesCount;
    }

    public String getId() { return id; }
    public String getName() { return name; }
    public String getPlanTier() { return planTier; }
    public int getMonthlyCampaignLimit() { return monthlyCampaignLimit; }
    public int getMonthlyMessageLimit() { return monthlyMessageLimit; }
    public int getCampaignsUsedThisMonth() { return campaignsUsedThisMonth; }
    public int getMessagesUsedThisMonth() { return messagesUsedThisMonth; }
    public Instant getCreatedAt() { return createdAt; }
}
