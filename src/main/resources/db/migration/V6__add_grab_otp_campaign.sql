-- Add transactional GrabPay Login OTP verification SMS campaign (7th canonical campaign)

UPDATE tenants
SET campaigns_used_this_month = 2, messages_used_this_month = 803
WHERE id = 'tenant-grab-03';

INSERT INTO campaigns (
    id, tenant_id, name, channel, message_template, message_hash,
    transactional, status, scheduled_at,
    total_recipients, sent_count, failed_count, skipped_count, delayed_count,
    created_at, updated_at
) VALUES (
    'cmp-grab-wallet-otp',
    'tenant-grab-03',
    'GrabPay Login OTP Verification',
    'SMS',
    'Hi {{recipientId}}, your GrabPay verification code is 482910. Sent to {{phone}}. Do not share.',
    'hash_grab_wallet_otp_20261229',
    TRUE,
    'COMPLETED',
    NULL,
    3, 3, 0, 0, 0,
    '2026-12-29 10:15:00',
    '2026-12-29 10:15:48'
);

INSERT INTO recipients (id, tenant_id, campaign_id, external_recipient_id, email, phone, timezone, created_at)
VALUES
    ('rec-grab-6011', 'tenant-grab-03', 'cmp-grab-wallet-otp', 'grab-otp-6011', 'syafiq.adam@grab-user.my', '+60178806011', 'Asia/Kuala_Lumpur', '2026-12-29 10:15:00'),
    ('rec-grab-6012', 'tenant-grab-03', 'cmp-grab-wallet-otp', 'grab-otp-6012', 'michelle.goh@grab-user.my', '+60178806012', 'Asia/Kuala_Lumpur', '2026-12-29 10:15:00'),
    ('rec-grab-6013', 'tenant-grab-03', 'cmp-grab-wallet-otp', 'grab-otp-6013', 'vincent.koh@grab-user.my', '+60178806013', 'Asia/Singapore', '2026-12-29 10:15:00');

INSERT INTO notification_jobs (
    id, tenant_id, campaign_id, recipient_id, external_recipient_id,
    channel, destination, rendered_message, idempotency_key, partition_key,
    status, retry_count, max_retries, next_retry_at, last_error, rule_reason,
    created_at, updated_at
) VALUES
    (
        'job-grab-otp-6011', 'tenant-grab-03', 'cmp-grab-wallet-otp', 'rec-grab-6011', 'grab-otp-6011',
        'SMS', '+60178806011',
        'Hi grab-otp-6011, your GrabPay verification code is 482910. Sent to +60178806011. Do not share.',
        'cmp-grab-wallet-otp:grab-otp-6011:SMS', 0, 'SENT', 0, 3, NULL, NULL, NULL,
        '2026-12-29 10:15:00', '2026-12-29 10:15:16'
    ),
    (
        'job-grab-otp-6012', 'tenant-grab-03', 'cmp-grab-wallet-otp', 'rec-grab-6012', 'grab-otp-6012',
        'SMS', '+60178806012',
        'Hi grab-otp-6012, your GrabPay verification code is 482910. Sent to +60178806012. Do not share.',
        'cmp-grab-wallet-otp:grab-otp-6012:SMS', 1, 'SENT', 0, 3, NULL, NULL, NULL,
        '2026-12-29 10:15:00', '2026-12-29 10:15:31'
    ),
    (
        'job-grab-otp-6013', 'tenant-grab-03', 'cmp-grab-wallet-otp', 'rec-grab-6013', 'grab-otp-6013',
        'SMS', '+60178806013',
        'Hi grab-otp-6013, your GrabPay verification code is 482910. Sent to +60178806013. Do not share.',
        'cmp-grab-wallet-otp:grab-otp-6013:SMS', 2, 'SENT', 0, 3, NULL, NULL, NULL,
        '2026-12-29 10:15:00', '2026-12-29 10:15:48'
    );

INSERT INTO delivery_attempts (
    id, tenant_id, campaign_id, notification_job_id, attempt_number,
    channel, status, provider_response_code, latency_ms, error_message, attempted_at
) VALUES
    ('att-grab-otp-01', 'tenant-grab-03', 'cmp-grab-wallet-otp', 'job-grab-otp-6011', 1, 'SMS', 'SENT', 202, 54, NULL, '2026-12-29 10:15:16'),
    ('att-grab-otp-02', 'tenant-grab-03', 'cmp-grab-wallet-otp', 'job-grab-otp-6012', 1, 'SMS', 'SENT', 202, 68, NULL, '2026-12-29 10:15:31'),
    ('att-grab-otp-03', 'tenant-grab-03', 'cmp-grab-wallet-otp', 'job-grab-otp-6013', 1, 'SMS', 'SENT', 202, 79, NULL, '2026-12-29 10:15:48');

INSERT INTO provider_notification_logs (
    id, tenant_id, campaign_id, notification_job_id, channel,
    masked_destination, message_preview, provider_status, latency_ms, logged_at
) VALUES
    ('plog-grab-otp-01', 'tenant-grab-03', 'cmp-grab-wallet-otp', 'job-grab-otp-6011', 'SMS', '+60****6011', 'Hi grab-otp-6011, your Gra...[REDACTED]', 'ACCEPTED_BY_PROVIDER', 54, '2026-12-29 10:15:16'),
    ('plog-grab-otp-02', 'tenant-grab-03', 'cmp-grab-wallet-otp', 'job-grab-otp-6012', 'SMS', '+60****6012', 'Hi grab-otp-6012, your Gra...[REDACTED]', 'ACCEPTED_BY_PROVIDER', 68, '2026-12-29 10:15:31'),
    ('plog-grab-otp-03', 'tenant-grab-03', 'cmp-grab-wallet-otp', 'job-grab-otp-6013', 'SMS', '+60****6013', 'Hi grab-otp-6013, your Gra...[REDACTED]', 'ACCEPTED_BY_PROVIDER', 79, '2026-12-29 10:15:48');
