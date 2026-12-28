package com.appfuxion.campaignservice.delivery.application;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Instant;

@Component
public class ExponentialBackoffPolicy {

    private final long baseBackoffSeconds;
    private final long maxBackoffSeconds;

    @Autowired
    public ExponentialBackoffPolicy(
            @Value("${app.worker.base-backoff-seconds:5}") long baseBackoffSeconds) {
        this(baseBackoffSeconds, 300);
    }

    public ExponentialBackoffPolicy(long baseBackoffSeconds, long maxBackoffSeconds) {
        this.baseBackoffSeconds = Math.max(1, baseBackoffSeconds);
        this.maxBackoffSeconds = Math.max(baseBackoffSeconds, maxBackoffSeconds);
    }

    public long computeDelaySeconds(int retryNumber) {
        int exponent = Math.max(0, retryNumber - 1);
        long delay = baseBackoffSeconds * (1L << Math.min(exponent, 10));
        return Math.min(delay, maxBackoffSeconds);
    }

    public Instant nextRetryAt(Instant from, int retryNumber) {
        return from.plusSeconds(computeDelaySeconds(retryNumber));
    }
}
