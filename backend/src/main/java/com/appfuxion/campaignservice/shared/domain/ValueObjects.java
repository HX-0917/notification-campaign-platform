package com.appfuxion.campaignservice.shared.domain;

import java.util.regex.Pattern;

public final class ValueObjects {

    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");
    private static final Pattern PHONE_PATTERN = Pattern.compile("^\\+?[0-9]{7,15}$");

    private ValueObjects() {}

    public record TenantId(String value) {
        public TenantId {
            if (value == null || value.isBlank()) {
                throw new IllegalArgumentException("tenantId must not be blank");
            }
            value = value.trim();
        }
    }

    public record EmailAddress(String value) {
        public EmailAddress {
            if (value == null || !EMAIL_PATTERN.matcher(value.trim()).matches()) {
                throw new IllegalArgumentException("Invalid email address: " + value);
            }
            value = value.trim().toLowerCase();
        }
    }

    public record PhoneNumber(String value) {
        public PhoneNumber {
            if (value == null) {
                throw new IllegalArgumentException("Phone number must not be null");
            }
            String normalized = value.replaceAll("[\\s\\-()]", "");
            if (!PHONE_PATTERN.matcher(normalized).matches()) {
                throw new IllegalArgumentException("Invalid phone number: " + value);
            }
            value = normalized;
        }
    }

    public record IdempotencyKey(String value) {
        public IdempotencyKey {
            if (value == null || value.isBlank()) {
                throw new IllegalArgumentException("IdempotencyKey must not be blank");
            }
        }

        public static IdempotencyKey of(String campaignId, String externalRecipientId, Channel channel) {
            return new IdempotencyKey(campaignId + ":" + externalRecipientId.trim() + ":" + channel.name());
        }
    }
}
