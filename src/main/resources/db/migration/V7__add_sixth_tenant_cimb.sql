-- Add 6th canonical tenant (CIMB Bank Alerts) with a completed transactional payroll email campaign

INSERT INTO tenants (id, name, plan_tier, monthly_campaign_limit, monthly_message_limit, campaigns_used_this_month, messages_used_this_month)
VALUES ('tenant-cimb-05', 'CIMB Bank Alerts', 'ENTERPRISE', 400, 6000000, 2, 9650);

INSERT INTO suppression_list (id, tenant_id, external_recipient_id, channel, reason)
VALUES ('sup-005', 'tenant-cimb-05', 'cimb-optout-01', 'EMAIL', 'Recipient unsubscribed from bank newsletters');

INSERT INTO campaigns (
    id, tenant_id, name, channel, message_template, message_hash,
    transactional, status, scheduled_at,
    total_recipients, sent_count, failed_count, skipped_count, delayed_count,
    created_at, updated_at
) VALUES (
    'cmp-cimb-octo-payroll',
    'tenant-cimb-05',
    'CIMB OCTO Salary Credit Notice',
    'EMAIL',
    'Hi {{recipientId}}, your monthly salary has been credited to your CIMB account ({{email}}).',
    'hash_cimb_octo_payroll_20261228',
    TRUE,
    'COMPLETED',
    NULL,
    3, 3, 0, 0, 0,
    '2026-12-28 10:30:00',
    '2026-12-28 10:30:55'
);

INSERT INTO recipients (id, tenant_id, campaign_id, external_recipient_id, email, phone, timezone, created_at)
VALUES
    ('rec-cimb-9101', 'tenant-cimb-05', 'cmp-cimb-octo-payroll', 'cimb-acc-9101', 'hakim.ismail@cimb-client.my', '+60193309101', 'Asia/Kuala_Lumpur', '2026-12-28 10:30:00'),
    ('rec-cimb-9102', 'tenant-cimb-05', 'cmp-cimb-octo-payroll', 'cimb-acc-9102', 'samantha.chew@cimb-client.my', '+60193309102', 'Asia/Kuala_Lumpur', '2026-12-28 10:30:00'),
    ('rec-cimb-9103', 'tenant-cimb-05', 'cmp-cimb-octo-payroll', 'cimb-acc-9103', 'vikram.das@cimb-client.my', '+60193309103', 'Asia/Kuala_Lumpur', '2026-12-28 10:30:00');

INSERT INTO notification_jobs (
    id, tenant_id, campaign_id, recipient_id, external_recipient_id,
    channel, destination, rendered_message, idempotency_key, partition_key,
    status, retry_count, max_retries, next_retry_at, last_error, rule_reason,
    created_at, updated_at
) VALUES
    (
        'job-cimb-pay-9101', 'tenant-cimb-05', 'cmp-cimb-octo-payroll', 'rec-cimb-9101', 'cimb-acc-9101',
        'EMAIL', 'hakim.ismail@cimb-client.my',
        'Hi cimb-acc-9101, your monthly salary has been credited to your CIMB account (hakim.ismail@cimb-client.my).',
        'cmp-cimb-octo-payroll:cimb-acc-9101:EMAIL', 0, 'SENT', 0, 3, NULL, NULL, NULL,
        '2026-12-28 10:30:00', '2026-12-28 10:30:18'
    ),
    (
        'job-cimb-pay-9102', 'tenant-cimb-05', 'cmp-cimb-octo-payroll', 'rec-cimb-9102', 'cimb-acc-9102',
        'EMAIL', 'samantha.chew@cimb-client.my',
        'Hi cimb-acc-9102, your monthly salary has been credited to your CIMB account (samantha.chew@cimb-client.my).',
        'cmp-cimb-octo-payroll:cimb-acc-9102:EMAIL', 1, 'SENT', 0, 3, NULL, NULL, NULL,
        '2026-12-28 10:30:00', '2026-12-28 10:30:36'
    ),
    (
        'job-cimb-pay-9103', 'tenant-cimb-05', 'cmp-cimb-octo-payroll', 'rec-cimb-9103', 'cimb-acc-9103',
        'EMAIL', 'vikram.das@cimb-client.my',
        'Hi cimb-acc-9103, your monthly salary has been credited to your CIMB account (vikram.das@cimb-client.my).',
        'cmp-cimb-octo-payroll:cimb-acc-9103:EMAIL', 2, 'SENT', 0, 3, NULL, NULL, NULL,
        '2026-12-28 10:30:00', '2026-12-28 10:30:55'
    );

INSERT INTO delivery_attempts (
    id, tenant_id, campaign_id, notification_job_id, attempt_number,
    channel, status, provider_response_code, latency_ms, error_message, attempted_at
) VALUES
    ('att-cimb-pay-01', 'tenant-cimb-05', 'cmp-cimb-octo-payroll', 'job-cimb-pay-9101', 1, 'EMAIL', 'SENT', 202, 65, NULL, '2026-12-28 10:30:18'),
    ('att-cimb-pay-02', 'tenant-cimb-05', 'cmp-cimb-octo-payroll', 'job-cimb-pay-9102', 1, 'EMAIL', 'SENT', 202, 94, NULL, '2026-12-28 10:30:36'),
    ('att-cimb-pay-03', 'tenant-cimb-05', 'cmp-cimb-octo-payroll', 'job-cimb-pay-9103', 1, 'EMAIL', 'SENT', 202, 77, NULL, '2026-12-28 10:30:55');

INSERT INTO provider_notification_logs (
    id, tenant_id, campaign_id, notification_job_id, channel,
    masked_destination, message_preview, provider_status, latency_ms, logged_at
) VALUES
    ('plog-cimb-pay-01', 'tenant-cimb-05', 'cmp-cimb-octo-payroll', 'job-cimb-pay-9101', 'EMAIL', 'h***@cimb-client.my', 'Hi cimb-acc-9101, your mon...[REDACTED]', 'ACCEPTED_BY_PROVIDER', 65, '2026-12-28 10:30:18'),
    ('plog-cimb-pay-02', 'tenant-cimb-05', 'cmp-cimb-octo-payroll', 'job-cimb-pay-9102', 'EMAIL', 's***@cimb-client.my', 'Hi cimb-acc-9102, your mon...[REDACTED]', 'ACCEPTED_BY_PROVIDER', 94, '2026-12-28 10:30:36'),
    ('plog-cimb-pay-03', 'tenant-cimb-05', 'cmp-cimb-octo-payroll', 'job-cimb-pay-9103', 'EMAIL', 'v***@cimb-client.my', 'Hi cimb-acc-9103, your mon...[REDACTED]', 'ACCEPTED_BY_PROVIDER', 77, '2026-12-28 10:30:55');
