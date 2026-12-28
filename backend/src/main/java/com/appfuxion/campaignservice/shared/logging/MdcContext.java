package com.appfuxion.campaignservice.shared.logging;

import org.slf4j.MDC;

import java.util.UUID;

public final class MdcContext implements AutoCloseable {

    private MdcContext() {}

    public static MdcContext open(
            String tenantId,
            String campaignId,
            String notificationId,
            String correlationId,
            Integer retryCount,
            String status) {
        if (tenantId != null) MDC.put("tenantId", tenantId);
        if (campaignId != null) MDC.put("campaignId", campaignId);
        if (notificationId != null) MDC.put("notificationId", notificationId);
        MDC.put("correlationId", correlationId != null ? correlationId : UUID.randomUUID().toString());
        if (retryCount != null) MDC.put("retryCount", String.valueOf(retryCount));
        if (status != null) MDC.put("status", status);
        return new MdcContext();
    }

    public static void updateStatus(String status, int retryCount) {
        if (status != null) MDC.put("status", status);
        MDC.put("retryCount", String.valueOf(retryCount));
    }

    @Override
    public void close() {
        MDC.clear();
    }
}
