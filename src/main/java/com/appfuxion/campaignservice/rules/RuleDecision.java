package com.appfuxion.campaignservice.rules;

import java.time.Instant;

public record RuleDecision(
        String ruleName,
        String level,
        RuleAction action,
        String reason,
        Instant delayUntil
) {
    public static RuleDecision allow() {
        return new RuleDecision("NONE", "NONE", RuleAction.ALLOW, "Passed all compliance and cost rules", null);
    }

    public static RuleDecision skip(String ruleName, String reason) {
        return new RuleDecision(ruleName, "Recipient", RuleAction.SKIP, reason, null);
    }

    public static RuleDecision delay(String ruleName, String reason, Instant delayUntil) {
        return new RuleDecision(ruleName, "Channel", RuleAction.DELAY, reason, delayUntil);
    }

    public static RuleDecision reject(String ruleName, String reason) {
        return new RuleDecision(ruleName, "Tenant", RuleAction.REJECT, reason, null);
    }

    public static RuleDecision discard(String ruleName, String reason) {
        return new RuleDecision(ruleName, "Campaign", RuleAction.DISCARD, reason, null);
    }
}
