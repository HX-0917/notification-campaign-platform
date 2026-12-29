-- Keep only clean, realistic enterprise seed data and reset canonical tenant counters

DELETE FROM provider_notification_logs
WHERE campaign_id NOT IN (
    'cmp-mb-q4-statement',
    'cmp-grab-weekend-cashback',
    'cmp-aa-flight-ak512',
    'cmp-shopee-ny-flashsale',
    'cmp-mb-card-security-sms'
);

DELETE FROM delivery_attempts
WHERE campaign_id NOT IN (
    'cmp-mb-q4-statement',
    'cmp-grab-weekend-cashback',
    'cmp-aa-flight-ak512',
    'cmp-shopee-ny-flashsale',
    'cmp-mb-card-security-sms'
);

DELETE FROM notification_jobs
WHERE campaign_id NOT IN (
    'cmp-mb-q4-statement',
    'cmp-grab-weekend-cashback',
    'cmp-aa-flight-ak512',
    'cmp-shopee-ny-flashsale',
    'cmp-mb-card-security-sms'
);

DELETE FROM recipients
WHERE campaign_id NOT IN (
    'cmp-mb-q4-statement',
    'cmp-grab-weekend-cashback',
    'cmp-aa-flight-ak512',
    'cmp-shopee-ny-flashsale',
    'cmp-mb-card-security-sms'
);

DELETE FROM outbox_events;

DELETE FROM campaigns
WHERE id NOT IN (
    'cmp-mb-q4-statement',
    'cmp-grab-weekend-cashback',
    'cmp-aa-flight-ak512',
    'cmp-shopee-ny-flashsale',
    'cmp-mb-card-security-sms'
);

DELETE FROM suppression_list
WHERE id NOT IN ('sup-001', 'sup-002', 'sup-003', 'sup-004');

DELETE FROM tenants
WHERE id NOT IN (
    'tenant-maybank-01',
    'tenant-airasia-02',
    'tenant-grab-03',
    'tenant-shopee-04',
    'tenant-quota-exceeded'
);

UPDATE tenants SET campaigns_used_this_month = 4, messages_used_this_month = 12500 WHERE id = 'tenant-maybank-01';
UPDATE tenants SET campaigns_used_this_month = 2, messages_used_this_month = 4200 WHERE id = 'tenant-airasia-02';
UPDATE tenants SET campaigns_used_this_month = 1, messages_used_this_month = 800 WHERE id = 'tenant-grab-03';
UPDATE tenants SET campaigns_used_this_month = 3, messages_used_this_month = 18450 WHERE id = 'tenant-shopee-04';
UPDATE tenants SET campaigns_used_this_month = 5, messages_used_this_month = 100 WHERE id = 'tenant-quota-exceeded';

-- 6. Shopee MY Commerce — EMAIL — COMPLETED (3 sent)
INSERT INTO campaigns (
    id, tenant_id, name, channel, message_template, message_hash,
    transactional, status, scheduled_at,
    total_recipients, sent_count, failed_count, skipped_count, delayed_count,
    created_at, updated_at
) VALUES (
    'cmp-shopee-order-receipt',
    'tenant-shopee-04',
    'Shopee Order Receipt Confirmation',
    'EMAIL',
    'Hi {{recipientId}}, thank you for your order! Your digital receipt has been sent to {{email}}.',
    'hash_shopee_order_receipt_20261227',
    TRUE,
    'COMPLETED',
    NULL,
    3, 3, 0, 0, 0,
    '2026-12-27 16:40:00',
    '2026-12-27 16:41:02'
);

INSERT INTO recipients (id, tenant_id, campaign_id, external_recipient_id, email, phone, timezone, created_at)
VALUES
    ('rec-shp-8101', 'tenant-shopee-04', 'cmp-shopee-order-receipt', 'shp-ord-8101', 'amira.yusuf@shopee-buyer.my', '+60187708101', 'Asia/Kuala_Lumpur', '2026-12-27 16:40:00'),
    ('rec-shp-8102', 'tenant-shopee-04', 'cmp-shopee-order-receipt', 'shp-ord-8102', 'kevin.chua@shopee-buyer.my', '+60187708102', 'Asia/Kuala_Lumpur', '2026-12-27 16:40:00'),
    ('rec-shp-8103', 'tenant-shopee-04', 'cmp-shopee-order-receipt', 'shp-ord-8103', 'priya.nair@shopee-buyer.my', '+60187708103', 'Asia/Kuala_Lumpur', '2026-12-27 16:40:00');

INSERT INTO notification_jobs (
    id, tenant_id, campaign_id, recipient_id, external_recipient_id,
    channel, destination, rendered_message, idempotency_key, partition_key,
    status, retry_count, max_retries, next_retry_at, last_error, rule_reason,
    created_at, updated_at
) VALUES
    (
        'job-shp-ord-8101', 'tenant-shopee-04', 'cmp-shopee-order-receipt', 'rec-shp-8101', 'shp-ord-8101',
        'EMAIL', 'amira.yusuf@shopee-buyer.my',
        'Hi shp-ord-8101, thank you for your order! Your digital receipt has been sent to amira.yusuf@shopee-buyer.my.',
        'cmp-shopee-order-receipt:shp-ord-8101:EMAIL', 0, 'SENT', 0, 3, NULL, NULL, NULL,
        '2026-12-27 16:40:00', '2026-12-27 16:40:19'
    ),
    (
        'job-shp-ord-8102', 'tenant-shopee-04', 'cmp-shopee-order-receipt', 'rec-shp-8102', 'shp-ord-8102',
        'EMAIL', 'kevin.chua@shopee-buyer.my',
        'Hi shp-ord-8102, thank you for your order! Your digital receipt has been sent to kevin.chua@shopee-buyer.my.',
        'cmp-shopee-order-receipt:shp-ord-8102:EMAIL', 1, 'SENT', 0, 3, NULL, NULL, NULL,
        '2026-12-27 16:40:00', '2026-12-27 16:40:38'
    ),
    (
        'job-shp-ord-8103', 'tenant-shopee-04', 'cmp-shopee-order-receipt', 'rec-shp-8103', 'shp-ord-8103',
        'EMAIL', 'priya.nair@shopee-buyer.my',
        'Hi shp-ord-8103, thank you for your order! Your digital receipt has been sent to priya.nair@shopee-buyer.my.',
        'cmp-shopee-order-receipt:shp-ord-8103:EMAIL', 2, 'SENT', 0, 3, NULL, NULL, NULL,
        '2026-12-27 16:40:00', '2026-12-27 16:41:00'
    );

INSERT INTO delivery_attempts (
    id, tenant_id, campaign_id, notification_job_id, attempt_number,
    channel, status, provider_response_code, latency_ms, error_message, attempted_at
) VALUES
    ('att-shp-ord-01', 'tenant-shopee-04', 'cmp-shopee-order-receipt', 'job-shp-ord-8101', 1, 'EMAIL', 'SENT', 202, 71, NULL, '2026-12-27 16:40:19'),
    ('att-shp-ord-02', 'tenant-shopee-04', 'cmp-shopee-order-receipt', 'job-shp-ord-8102', 1, 'EMAIL', 'SENT', 202, 86, NULL, '2026-12-27 16:40:38'),
    ('att-shp-ord-03', 'tenant-shopee-04', 'cmp-shopee-order-receipt', 'job-shp-ord-8103', 1, 'EMAIL', 'SENT', 202, 64, NULL, '2026-12-27 16:41:00');

INSERT INTO provider_notification_logs (
    id, tenant_id, campaign_id, notification_job_id, channel,
    masked_destination, message_preview, provider_status, latency_ms, logged_at
) VALUES
    ('plog-shp-ord-01', 'tenant-shopee-04', 'cmp-shopee-order-receipt', 'job-shp-ord-8101', 'EMAIL', 'a***@shopee-buyer.my', 'Hi shp-ord-8101, thank you...[REDACTED]', 'ACCEPTED_BY_PROVIDER', 71, '2026-12-27 16:40:19'),
    ('plog-shp-ord-02', 'tenant-shopee-04', 'cmp-shopee-order-receipt', 'job-shp-ord-8102', 'EMAIL', 'k***@shopee-buyer.my', 'Hi shp-ord-8102, thank you...[REDACTED]', 'ACCEPTED_BY_PROVIDER', 86, '2026-12-27 16:40:38'),
    ('plog-shp-ord-03', 'tenant-shopee-04', 'cmp-shopee-order-receipt', 'job-shp-ord-8103', 'EMAIL', 'p***@shopee-buyer.my', 'Hi shp-ord-8103, thank you...[REDACTED]', 'ACCEPTED_BY_PROVIDER', 64, '2026-12-27 16:41:00');
