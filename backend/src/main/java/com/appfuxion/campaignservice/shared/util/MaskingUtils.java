package com.appfuxion.campaignservice.shared.util;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

public final class MaskingUtils {

    private MaskingUtils() {}

    public static String maskEmail(String email) {
        if (email == null || !email.contains("@")) {
            return "***";
        }
        int at = email.indexOf('@');
        String local = email.substring(0, at);
        String domain = email.substring(at);
        if (local.length() <= 1) {
            return "*" + domain;
        }
        return local.charAt(0) + "***" + domain;
    }

    public static String maskPhone(String phone) {
        if (phone == null || phone.length() < 4) {
            return "****";
        }
        int visibleTail = Math.min(4, phone.length());
        int prefixLen = phone.startsWith("+") ? Math.min(3, phone.length() - visibleTail) : Math.min(2, phone.length() - visibleTail);
        String prefix = prefixLen > 0 ? phone.substring(0, prefixLen) : "";
        String suffix = phone.substring(phone.length() - visibleTail);
        return prefix + "****" + suffix;
    }

    public static String maskDestination(String destination, String channel) {
        if (destination == null) {
            return "***";
        }
        if ("EMAIL".equalsIgnoreCase(channel)) {
            return maskEmail(destination);
        }
        if ("SMS".equalsIgnoreCase(channel)) {
            return maskPhone(destination);
        }
        if (destination.length() <= 4) {
            return "****";
        }
        return destination.substring(0, 2) + "***" + destination.substring(destination.length() - 2);
    }

    public static String maskMessagePreview(String message) {
        if (message == null || message.isBlank()) {
            return "[EMPTY]";
        }
        String sanitized = message.replaceAll("[0-9]{4,}", "****");
        if (sanitized.length() <= 24) {
            return sanitized.substring(0, Math.min(4, sanitized.length())) + "***";
        }
        return sanitized.substring(0, 20) + "...[REDACTED]";
    }

    public static String sha256(String input) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest((input == null ? "" : input).getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder(hash.length * 2);
            for (byte b : hash) {
                hex.append(String.format("%02x", b));
            }
            return hex.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 algorithm unavailable", e);
        }
    }
}
