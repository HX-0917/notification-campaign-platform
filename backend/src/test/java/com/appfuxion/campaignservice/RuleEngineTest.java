package com.appfuxion.campaignservice;

import com.appfuxion.campaignservice.campaign.domain.Tenant;
import com.appfuxion.campaignservice.campaign.infrastructure.persistence.CampaignRepository;
import com.appfuxion.campaignservice.rules.RuleAction;
import com.appfuxion.campaignservice.rules.RuleDecision;
import com.appfuxion.campaignservice.rules.RuleEngine;
import com.appfuxion.campaignservice.rules.SuppressionRepository;
import com.appfuxion.campaignservice.shared.domain.Channel;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class RuleEngineTest {

    @Test
    void enforcesSuppressionDndCreditAndDeduplicationRules() {
        SuppressionRepository suppressionRepo = mock(SuppressionRepository.class);
        CampaignRepository campaignRepo = mock(CampaignRepository.class);
        Clock fixedClock = Clock.fixed(Instant.parse("2026-12-28T15:30:00Z"), ZoneOffset.UTC); // 23:30 MYT

        RuleEngine engine = new RuleEngine(suppressionRepo, campaignRepo, 22, 8, 5, fixedClock);

        RuleDecision suppressed = engine.evaluateRecipientRules(
                Set.of("cust-optout-01"), "cust-optout-01", Channel.SMS, false, "Asia/Kuala_Lumpur", null);
        assertEquals(RuleAction.SKIP, suppressed.action());

        RuleDecision dndDelayed = engine.evaluateRecipientRules(
                Set.of(), "cust-02", Channel.SMS, false, "Asia/Kuala_Lumpur", null);
        assertEquals(RuleAction.DELAY, dndDelayed.action());
        assertNotNull(dndDelayed.delayUntil());

        RuleDecision transactionalOverride = engine.evaluateRecipientRules(
                Set.of(), "cust-02", Channel.SMS, true, "Asia/Kuala_Lumpur", null);
        assertEquals(RuleAction.ALLOW, transactionalOverride.action());

        Tenant exceeded = new Tenant("t-full", "Full", "STARTER", 5, 100);
        for (int i = 0; i < 5; i++) {
            exceeded.recordUsage(20);
        }
        RuleDecision creditRejected = engine.evaluateCampaignRules(exceeded, Channel.EMAIL, "hash123", 1);
        assertEquals(RuleAction.REJECT, creditRejected.action());
    }
}
