-- Demo completed campaign so MySQL Workbench and React Operations Dashboard show data on first boot
INSERT INTO campaigns (
    id, tenant_id, name, channel, message_template, message_hash,
    transactional, status, scheduled_at,
    total_recipients, sent_count, failed_count, skipped_count, delayed_count,
    created_at, updated_at
) VALUES (
    'demo-camp-001',
    'tenant-maybank-01',
    'Q4 Welcome Onboarding Digest',
    'EMAIL',
    'Welcome {{recipientId}}! Your digital banking profile is ready.',
    'demo_hash_q4_welcome_digest_001',
    TRUE,
    'COMPLETED',
    NULL,
    3, 2, 0, 1, 0,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
);

INSERT INTO recipients (id, tenant_id, campaign_id, external_recipient_id, email, phone, timezone, created_at)
VALUES
    ('demo-rec-001', 'tenant-maybank-01', 'demo-camp-001', 'cust-demo-01', 'aisyah.demo@example.com', '+60123450101', 'Asia/Kuala_Lumpur', CURRENT_TIMESTAMP),
    ('demo-rec-002', 'tenant-maybank-01', 'demo-camp-001', 'cust-demo-02', 'daniel.demo@example.com', '+60123450102', 'Asia/Kuala_Lumpur', CURRENT_TIMESTAMP),
    ('demo-rec-003', 'tenant-maybank-01', 'demo-camp-001', 'cust-optout-02', 'optout.demo@example.com', '+60123450103', 'Asia/Kuala_Lumpur', CURRENT_TIMESTAMP);

INSERT INTO notification_jobs (
    id, tenant_id, campaign_id, recipient_id, external_recipient_id,
    channel, destination, rendered_message, idempotency_key, partition_key,
    status, retry_count, max_retries, next_retry_at, last_error, rule_reason,
    created_at, updated_at
) VALUES
    (
        'demo-job-001', 'tenant-maybank-01', 'demo-camp-001', 'demo-rec-001', 'cust-demo-01',
        'EMAIL', 'aisyah.demo@example.com', 'Welcome cust-demo-01! Your digital banking profile is ready.',
        'demo-camp-001:cust-demo-01:EMAIL', 0, 'SENT', 0, 3, NULL, NULL, NULL,
        CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    ),
    (
        'demo-job-002', 'tenant-maybank-01', 'demo-camp-001', 'demo-rec-002', 'cust-demo-02',
        'EMAIL', 'daniel.demo@example.com', 'Welcome cust-demo-02! Your digital banking profile is ready.',
        'demo-camp-001:cust-demo-02:EMAIL', 1, 'SENT', 0, 3, NULL, NULL, NULL,
        CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    ),
    (
        'demo-job-003', 'tenant-maybank-01', 'demo-camp-001', 'demo-rec-003', 'cust-optout-02',
        'EMAIL', 'optout.demo@example.com', 'Welcome cust-optout-02! Your digital banking profile is ready.',
        'demo-camp-001:cust-optout-02:EMAIL', 2, 'SKIPPED', 0, 3, NULL, NULL, 'Recipient unsubscribed',
        CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    );

INSERT INTO delivery_attempts (
    id, tenant_id, campaign_id, notification_job_id, attempt_number,
    channel, status, provider_response_code, latency_ms, error_message, attempted_at
) VALUES
    ('demo-att-001', 'tenant-maybank-01', 'demo-camp-001', 'demo-job-001', 1, 'EMAIL', 'SENT', 202, 84, NULL, CURRENT_TIMESTAMP),
    ('demo-att-002', 'tenant-maybank-01', 'demo-camp-001', 'demo-job-002', 1, 'EMAIL', 'SENT', 202, 112, NULL, CURRENT_TIMESTAMP);

INSERT INTO provider_notification_logs (
    id, tenant_id, campaign_id, notification_job_id, channel,
    masked_destination, message_preview, provider_status, latency_ms, logged_at
) VALUES
    ('demo-plog-001', 'tenant-maybank-01', 'demo-camp-001', 'demo-job-001', 'EMAIL', 'a***@example.com', 'Welcome cust-demo-01...[REDACTED]', 'ACCEPTED_BY_PROVIDER', 84, CURRENT_TIMESTAMP),
    ('demo-plog-002', 'tenant-maybank-01', 'demo-camp-001', 'demo-job-002', 'EMAIL', 'd***@example.com', 'Welcome cust-demo-02...[REDACTED]', 'ACCEPTED_BY_PROVIDER', 112, CURRENT_TIMESTAMP);
