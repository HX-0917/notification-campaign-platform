package com.appfuxion.campaignservice;

import com.appfuxion.campaignservice.delivery.application.ChannelCircuitBreaker;
import com.appfuxion.campaignservice.delivery.application.ExponentialBackoffPolicy;
import com.appfuxion.campaignservice.shared.domain.Channel;
import com.appfuxion.campaignservice.shared.util.MaskingUtils;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;

class ResiliencyAndMaskingTest {

    @Test
    void exponentialBackoffGrowsAndCaps() {
        ExponentialBackoffPolicy policy = new ExponentialBackoffPolicy(5, 60);
        assertEquals(5, policy.computeDelaySeconds(1));
        assertEquals(10, policy.computeDelaySeconds(2));
        assertEquals(20, policy.computeDelaySeconds(3));
        assertEquals(40, policy.computeDelaySeconds(4));
        assertEquals(60, policy.computeDelaySeconds(5));
    }

    @Test
    void circuitBreakerOpensAndRecoversThroughHalfOpen() {
        AtomicReference<Instant> now = new AtomicReference<>(Instant.parse("2026-12-28T10:00:00Z"));
        Clock clock = new Clock() {
            @Override public java.time.ZoneId getZone() { return ZoneOffset.UTC; }
            @Override public Clock withZone(java.time.ZoneId zone) { return this; }
            @Override public Instant instant() { return now.get(); }
        };

        ChannelCircuitBreaker cb = new ChannelCircuitBreaker(3, 15, clock);
        assertTrue(cb.allowRequest(Channel.SMS));
        cb.recordFailure(Channel.SMS);
        cb.recordFailure(Channel.SMS);
        assertEquals(ChannelCircuitBreaker.State.CLOSED, cb.getState(Channel.SMS));

        cb.recordFailure(Channel.SMS);
        assertEquals(ChannelCircuitBreaker.State.OPEN, cb.getState(Channel.SMS));
        assertFalse(cb.allowRequest(Channel.SMS));

        now.set(now.get().plusSeconds(16));
        assertTrue(cb.allowRequest(Channel.SMS));
        assertEquals(ChannelCircuitBreaker.State.HALF_OPEN, cb.getState(Channel.SMS));

        cb.recordSuccess(Channel.SMS);
        assertEquals(ChannelCircuitBreaker.State.CLOSED, cb.getState(Channel.SMS));
    }

    @Test
    void masksPiiInLogsAndProviderRecords() {
        assertEquals("a***@example.com", MaskingUtils.maskEmail("alice@example.com"));
        assertEquals("+60****5678", MaskingUtils.maskPhone("+60123455678"));
        assertFalse(MaskingUtils.maskMessagePreview("Your OTP is 987654 for transfer").contains("987654"));
    }
}
