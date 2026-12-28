package com.appfuxion.campaignservice;

import com.appfuxion.campaignservice.delivery.application.TokenBucketRateLimiter;
import com.appfuxion.campaignservice.shared.domain.Channel;
import org.junit.jupiter.api.Test;

import java.util.concurrent.atomic.AtomicLong;

import static org.junit.jupiter.api.Assertions.*;

class TokenBucketRateLimiterTest {

    @Test
    void enforcesPerChannelRateLimitAndRefillsOverTime() {
        AtomicLong fakeNanos = new AtomicLong(1_000_000_000L);
        TokenBucketRateLimiter limiter = new TokenBucketRateLimiter(100, 10, fakeNanos::get);

        for (int i = 0; i < 10; i++) {
            assertTrue(limiter.tryAcquire(Channel.EMAIL), "Expected token " + i + " to succeed");
        }
        assertFalse(limiter.tryAcquire(Channel.EMAIL), "Expected bucket to be empty after burst");
        assertTrue(limiter.tryAcquire(Channel.SMS), "SMS bucket must be independent from EMAIL");

        // Advance 600ms -> 100 tokens/min = 1.666 tokens/sec -> 1 token available after 600ms
        fakeNanos.addAndGet(650_000_000L);
        assertTrue(limiter.tryAcquire(Channel.EMAIL), "Expected token refill after 650ms");
    }
}
