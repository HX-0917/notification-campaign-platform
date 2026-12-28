package com.appfuxion.campaignservice.delivery.application;

import com.appfuxion.campaignservice.shared.domain.Channel;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.util.EnumMap;
import java.util.Map;

@Component
public class TokenBucketRateLimiter {

    private static final class Bucket {
        private final double capacity;
        private final double refillTokensPerNano;
        private double availableTokens;
        private long lastRefillNanos;

        private Bucket(double capacity, int requestsPerMinute, long nowNanos) {
            this.capacity = capacity;
            this.refillTokensPerNano = requestsPerMinute / 60_000_000_000.0;
            this.availableTokens = capacity;
            this.lastRefillNanos = nowNanos;
        }

        synchronized boolean tryConsume(long nowNanos) {
            refill(nowNanos);
            if (availableTokens >= 1.0) {
                availableTokens -= 1.0;
                return true;
            }
            return false;
        }

        synchronized double getAvailableTokens(long nowNanos) {
            refill(nowNanos);
            return availableTokens;
        }

        private void refill(long nowNanos) {
            long elapsed = nowNanos - lastRefillNanos;
            if (elapsed > 0) {
                double added = elapsed * refillTokensPerNano;
                availableTokens = Math.min(capacity, availableTokens + added);
                lastRefillNanos = nowNanos;
            }
        }
    }

    private final Map<Channel, Bucket> buckets = new EnumMap<>(Channel.class);
    private final NanoTimeSource timeSource;
    private final int requestsPerMinute;

    @FunctionalInterface
    public interface NanoTimeSource {
        long nanoTime();
    }

    @Autowired
    public TokenBucketRateLimiter(
            @Value("${app.rate-limit.requests-per-minute-per-channel:100}") int requestsPerMinute) {
        this(requestsPerMinute, Math.min(25, requestsPerMinute), System::nanoTime);
    }

    public TokenBucketRateLimiter(int requestsPerMinute, int burstCapacity, NanoTimeSource timeSource) {
        this.requestsPerMinute = Math.max(1, requestsPerMinute);
        this.timeSource = timeSource;
        long now = timeSource.nanoTime();
        double cap = Math.max(1, Math.min(burstCapacity, this.requestsPerMinute));
        for (Channel channel : Channel.values()) {
            buckets.put(channel, new Bucket(cap, this.requestsPerMinute, now));
        }
    }

    public boolean tryAcquire(Channel channel) {
        return buckets.get(channel).tryConsume(timeSource.nanoTime());
    }

    public double availableTokens(Channel channel) {
        return buckets.get(channel).getAvailableTokens(timeSource.nanoTime());
    }

    public int getRequestsPerMinute() {
        return requestsPerMinute;
    }
}
