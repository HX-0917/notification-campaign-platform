package com.appfuxion.campaignservice.rules;

import com.appfuxion.campaignservice.campaign.domain.Tenant;
import com.appfuxion.campaignservice.campaign.infrastructure.persistence.CampaignRepository;
import com.appfuxion.campaignservice.shared.domain.Channel;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.Set;
import java.util.stream.Collectors;

@Component
public class RuleEngine {

    private static final String DEFAULT_TIMEZONE = "Asia/Kuala_Lumpur";

    public record PolicySettings(int quietHoursStart, int quietHoursEnd, int dedupWindowMinutes,
                                 String defaultTimezone) {}

    public PolicySettings policySettings() {
        return new PolicySettings(quietHoursStart, quietHoursEnd, dedupWindowMinutes, DEFAULT_TIMEZONE);
    }

    private final SuppressionRepository suppressionRepository;
    private final CampaignRepository campaignRepository;
    private final int quietHoursStart;
    private final int quietHoursEnd;
    private final int dedupWindowMinutes;
    private final Clock clock;

    @Autowired
    public RuleEngine(
            SuppressionRepository suppressionRepository,
            CampaignRepository campaignRepository,
            @Value("${app.rules.quiet-hours-start:22}") int quietHoursStart,
            @Value("${app.rules.quiet-hours-end:8}") int quietHoursEnd,
            @Value("${app.rules.dedup-window-minutes:5}") int dedupWindowMinutes) {
        this(suppressionRepository, campaignRepository, quietHoursStart, quietHoursEnd, dedupWindowMinutes, Clock.systemUTC());
    }

    public RuleEngine(
            SuppressionRepository suppressionRepository,
            CampaignRepository campaignRepository,
            int quietHoursStart,
            int quietHoursEnd,
            int dedupWindowMinutes,
            Clock clock) {
        this.suppressionRepository = suppressionRepository;
        this.campaignRepository = campaignRepository;
        this.quietHoursStart = quietHoursStart;
        this.quietHoursEnd = quietHoursEnd;
        this.dedupWindowMinutes = dedupWindowMinutes;
        this.clock = clock;
    }

    public RuleDecision evaluateCampaignRules(Tenant tenant, Channel channel, String messageHash, int recipientCount) {
        if (!tenant.canLaunchCampaign(recipientCount)) {
            return RuleDecision.reject("Credit Check", "Tenant has exceeded monthly billing limit");
        }
        Instant windowStart = clock.instant().minus(Duration.ofMinutes(dedupWindowMinutes));
        if (campaignRepository.existsByTenantIdAndChannelAndMessageHashAndCreatedAtAfter(
                tenant.getId(), channel, messageHash, windowStart)) {
            return RuleDecision.discard("Deduplication", "Exact message sent in last " + dedupWindowMinutes + " mins");
        }
        return RuleDecision.allow();
    }

    public Set<String> loadSuppressedRecipientIds(String tenantId, Channel channel) {
        return suppressionRepository.findByTenantIdAndChannel(tenantId, channel)
                .stream()
                .map(SuppressionEntry::getExternalRecipientId)
                .collect(Collectors.toSet());
    }

    public RuleDecision evaluateRecipientRules(
            Set<String> suppressedRecipientIds,
            String externalRecipientId,
            Channel channel,
            boolean transactional,
            String recipientTimezone,
            Instant targetDispatchTime) {
        if (suppressedRecipientIds.contains(externalRecipientId)) {
            return RuleDecision.skip("Global Suppression", "Recipient unsubscribed");
        }

        if (!transactional && (channel == Channel.SMS || channel == Channel.PUSH)) {
            ZoneId zone = parseZone(recipientTimezone);
            Instant effectiveTime = targetDispatchTime != null ? targetDispatchTime : clock.instant();
            ZonedDateTime localTime = effectiveTime.atZone(zone);
            int hour = localTime.getHour();
            if (hour >= quietHoursStart || hour < quietHoursEnd) {
                ZonedDateTime nextAllowed = hour >= quietHoursStart
                        ? localTime.plusDays(1).withHour(quietHoursEnd).withMinute(0).withSecond(0).withNano(0)
                        : localTime.withHour(quietHoursEnd).withMinute(0).withSecond(0).withNano(0);
                return RuleDecision.delay(
                        "DND Window",
                        "Outside social hours (10pm-8am)",
                        nextAllowed.toInstant()
                );
            }
        }
        return RuleDecision.allow();
    }

    private ZoneId parseZone(String timezone) {
        try {
            return (timezone == null || timezone.isBlank()) ? ZoneId.of(DEFAULT_TIMEZONE) : ZoneId.of(timezone.trim());
        } catch (Exception ex) {
            return ZoneId.of(DEFAULT_TIMEZONE);
        }
    }
}
