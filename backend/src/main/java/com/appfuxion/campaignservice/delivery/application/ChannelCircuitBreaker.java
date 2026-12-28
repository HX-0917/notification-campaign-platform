package com.appfuxion.campaignservice.delivery.application;

import com.appfuxion.campaignservice.shared.domain.Channel;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Instant;
import java.util.EnumMap;
import java.util.Map;

@Component
public class ChannelCircuitBreaker {

    public enum State {
        CLOSED, OPEN, HALF_OPEN
    }

    private static final class CircuitState {
        State state = State.CLOSED;
        int consecutiveFailures = 0;
        Instant openedUntil = Instant.EPOCH;
    }

    private final Map<Channel, CircuitState> states = new EnumMap<>(Channel.class);
    private final int failureThreshold;
    private final long openDurationSeconds;
    private final Clock clock;

    @Autowired
    public ChannelCircuitBreaker(
            @Value("${app.circuit-breaker.failure-threshold:5}") int failureThreshold,
            @Value("${app.circuit-breaker.open-duration-seconds:15}") long openDurationSeconds) {
        this(failureThreshold, openDurationSeconds, Clock.systemUTC());
    }

    public ChannelCircuitBreaker(int failureThreshold, long openDurationSeconds, Clock clock) {
        this.failureThreshold = Math.max(1, failureThreshold);
        this.openDurationSeconds = Math.max(1, openDurationSeconds);
        this.clock = clock;
        for (Channel channel : Channel.values()) {
            states.put(channel, new CircuitState());
        }
    }

    public synchronized boolean allowRequest(Channel channel) {
        CircuitState cs = states.get(channel);
        Instant now = clock.instant();
        if (cs.state == State.OPEN) {
            if (now.isAfter(cs.openedUntil)) {
                cs.state = State.HALF_OPEN;
                return true;
            }
            return false;
        }
        return true;
    }

    public synchronized void recordSuccess(Channel channel) {
        CircuitState cs = states.get(channel);
        cs.consecutiveFailures = 0;
        cs.state = State.CLOSED;
    }

    public synchronized void recordFailure(Channel channel) {
        CircuitState cs = states.get(channel);
        cs.consecutiveFailures += 1;
        if (cs.state == State.HALF_OPEN || cs.consecutiveFailures >= failureThreshold) {
            cs.state = State.OPEN;
            cs.openedUntil = clock.instant().plusSeconds(openDurationSeconds);
        }
    }

    public synchronized State getState(Channel channel) {
        CircuitState cs = states.get(channel);
        if (cs.state == State.OPEN && clock.instant().isAfter(cs.openedUntil)) {
            return State.HALF_OPEN;
        }
        return cs.state;
    }
}
