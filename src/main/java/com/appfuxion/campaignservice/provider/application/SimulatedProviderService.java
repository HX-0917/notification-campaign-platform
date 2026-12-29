package com.appfuxion.campaignservice.provider.application;

import com.appfuxion.campaignservice.provider.domain.ProviderNotificationLog;
import com.appfuxion.campaignservice.demo.AssessmentDemoSeeder;
import com.appfuxion.campaignservice.provider.infrastructure.ProviderNotificationLogRepository;
import com.appfuxion.campaignservice.shared.domain.Channel;
import com.appfuxion.campaignservice.shared.util.MaskingUtils;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;

import java.util.concurrent.ThreadLocalRandom;

@Service
public class SimulatedProviderService {

    private static final Logger log = LoggerFactory.getLogger(SimulatedProviderService.class);

    public record ProviderSendRequest(
            String tenantId,
            String campaignId,
            String notificationJobId,
            String destination,
            String message
    ) {}

    public record ProviderSendResponse(
            boolean success,
            int statusCode,
            long latencyMs,
            String message
    ) {}

    private final ProviderNotificationLogRepository logRepository;
    private final int minLatencyMs;
    private final int maxLatencyMs;
    private final double failureRate;
    private final boolean demoSeedEnabled;

    public SimulatedProviderService(
            ProviderNotificationLogRepository logRepository,
            @Value("${app.provider.min-latency-ms:50}") int minLatencyMs,
            @Value("${app.provider.max-latency-ms:200}") int maxLatencyMs,
            @Value("${app.provider.failure-rate:0.20}") double failureRate,
            @Value("${app.demo-seed.enabled:false}") boolean demoSeedEnabled) {
        this.logRepository = logRepository;
        this.minLatencyMs = minLatencyMs;
        this.maxLatencyMs = maxLatencyMs;
        this.failureRate = failureRate;
        this.demoSeedEnabled = demoSeedEnabled;
    }

    public ProviderSendResponse send(Channel channel, ProviderSendRequest request) {
        long latencyMs = simulateLatency();

        if (request.notificationJobId() != null && logRepository.existsByNotificationJobId(request.notificationJobId())) {
            log.info("Idempotent provider hit for job {}; skipping duplicate external log", request.notificationJobId());
            return new ProviderSendResponse(true, 200, latencyMs, "Already delivered (idempotent)");
        }

        // The opt-in assessment tenant exercises real retries and terminal failure.
        if (demoSeedEnabled && AssessmentDemoSeeder.FAILURE.equals(request.tenantId())) {
            return new ProviderSendResponse(false, 503, latencyMs, "Demo provider timeout (503)");
        }
        boolean failed = ThreadLocalRandom.current().nextDouble() < failureRate;
        if (failed) {
            int statusCode = ThreadLocalRandom.current().nextBoolean() ? 503 : 429;
            String err = statusCode == 429 ? "Provider temporary throttling (429)" : "Simulated upstream provider timeout (503)";
            log.warn("Simulated {} failure for destination={} code={} latencyMs={}",
                    channel, MaskingUtils.maskDestination(request.destination(), channel.name()), statusCode, latencyMs);
            return new ProviderSendResponse(false, statusCode, latencyMs, err);
        }

        String maskedDestination = MaskingUtils.maskDestination(request.destination(), channel.name());
        String preview = MaskingUtils.maskMessagePreview(request.message());

        try {
            logRepository.save(ProviderNotificationLog.create(
                    request.tenantId(),
                    request.campaignId(),
                    request.notificationJobId(),
                    channel,
                    maskedDestination,
                    preview,
                    "ACCEPTED_BY_PROVIDER",
                    latencyMs
            ));
        } catch (DataIntegrityViolationException duplicate) {
            log.info("Duplicate provider log prevented by DB unique constraint for job {}", request.notificationJobId());
        }

        log.info("Simulated {} delivery logged to DB destination={} latencyMs={}", channel, maskedDestination, latencyMs);
        return new ProviderSendResponse(true, 202, latencyMs, "Accepted by simulated " + channel + " provider");
    }

    private long simulateLatency() {
        if (maxLatencyMs <= minLatencyMs) {
            return Math.max(0, minLatencyMs);
        }
        long delay = ThreadLocalRandom.current().nextLong(minLatencyMs, maxLatencyMs + 1L);
        try {
            Thread.sleep(delay);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        return delay;
    }
}
