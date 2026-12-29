-- Upgrade seed data to realistic Malaysian enterprise tenants and multi-status campaigns

UPDATE tenants
SET name = 'Touch n Go eWallet'
WHERE id = 'tenant-quota-exceeded';

INSERT INTO tenants (id, name, plan_tier, monthly_campaign_limit, monthly_message_limit, campaigns_used_this_month, messages_used_this_month)
VALUES ('tenant-shopee-04', 'Shopee MY Commerce', 'ENTERPRISE', 300, 8000000, 3, 18450);

INSERT INTO suppression_list (id, tenant_id, external_recipient_id, channel, reason)
VALUES ('sup-004', 'tenant-shopee-04', 'shp-optout-01', 'PUSH', 'Push notifications muted by user');

-- Remove legacy initial seed campaign in foreign-key-safe order
DELETE FROM provider_notification_logs WHERE campaign_id = 'demo-camp-001';
DELETE FROM delivery_attempts WHERE campaign_id = 'demo-camp-001';
DELETE FROM notification_jobs WHERE campaign_id = 'demo-camp-001';
DELETE FROM recipients WHERE campaign_id = 'demo-camp-001';
DELETE FROM campaigns WHERE id = 'demo-camp-001';

-- 1. Maybank Digital Ops — EMAIL — COMPLETED (3 sent, 1 skipped via suppression list)
INSERT INTO campaigns (
    id, tenant_id, name, channel, message_template, message_hash,
    transactional, status, scheduled_at,
    total_recipients, sent_count, failed_count, skipped_count, delayed_count,
    created_at, updated_at
) VALUES (
    'cmp-mb-q4-statement',
    'tenant-maybank-01',
    'Maybank Q4 e-Statement Ready',
    'EMAIL',
    'Hi {{recipientId}}, your Q4 digital statement is ready to review in MAE ({{email}}).',
    'hash_mb_q4_statement_20261226',
    TRUE,
    'COMPLETED',
    NULL,
    4, 3, 0, 1, 0,
    '2026-12-26 09:15:00',
    '2026-12-26 09:16:12'
);

INSERT INTO recipients (id, tenant_id, campaign_id, external_recipient_id, email, phone, timezone, created_at)
VALUES
    ('rec-mb-1041', 'tenant-maybank-01', 'cmp-mb-q4-statement', 'mb-acc-1041', 'nadia.azman@maybank-client.my', '+60123451041', 'Asia/Kuala_Lumpur', '2026-12-26 09:15:00'),
    ('rec-mb-1042', 'tenant-maybank-01', 'cmp-mb-q4-statement', 'mb-acc-1042', 'farid.hassan@maybank-client.my', '+60123451042', 'Asia/Kuala_Lumpur', '2026-12-26 09:15:00'),
    ('rec-mb-1043', 'tenant-maybank-01', 'cmp-mb-q4-statement', 'mb-acc-1043', 'wei.lin@maybank-client.my', '+60123451043', 'Asia/Kuala_Lumpur', '2026-12-26 09:15:00'),
    ('rec-mb-opt2', 'tenant-maybank-01', 'cmp-mb-q4-statement', 'cust-optout-02', 'optout.member@maybank-client.my', '+60123451044', 'Asia/Kuala_Lumpur', '2026-12-26 09:15:00');

INSERT INTO notification_jobs (
    id, tenant_id, campaign_id, recipient_id, external_recipient_id,
    channel, destination, rendered_message, idempotency_key, partition_key,
    status, retry_count, max_retries, next_retry_at, last_error, rule_reason,
    created_at, updated_at
) VALUES
    (
        'job-mb-q4-1041', 'tenant-maybank-01', 'cmp-mb-q4-statement', 'rec-mb-1041', 'mb-acc-1041',
        'EMAIL', 'nadia.azman@maybank-client.my',
        'Hi mb-acc-1041, your Q4 digital statement is ready to review in MAE (nadia.azman@maybank-client.my).',
        'cmp-mb-q4-statement:mb-acc-1041:EMAIL', 0, 'SENT', 0, 3, NULL, NULL, NULL,
        '2026-12-26 09:15:00', '2026-12-26 09:15:18'
    ),
    (
        'job-mb-q4-1042', 'tenant-maybank-01', 'cmp-mb-q4-statement', 'rec-mb-1042', 'mb-acc-1042',
        'EMAIL', 'farid.hassan@maybank-client.my',
        'Hi mb-acc-1042, your Q4 digital statement is ready to review in MAE (farid.hassan@maybank-client.my).',
        'cmp-mb-q4-statement:mb-acc-1042:EMAIL', 1, 'SENT', 0, 3, NULL, NULL, NULL,
        '2026-12-26 09:15:00', '2026-12-26 09:15:34'
    ),
    (
        'job-mb-q4-1043', 'tenant-maybank-01', 'cmp-mb-q4-statement', 'rec-mb-1043', 'mb-acc-1043',
        'EMAIL', 'wei.lin@maybank-client.my',
        'Hi mb-acc-1043, your Q4 digital statement is ready to review in MAE (wei.lin@maybank-client.my).',
        'cmp-mb-q4-statement:mb-acc-1043:EMAIL', 2, 'SENT', 0, 3, NULL, NULL, NULL,
        '2026-12-26 09:15:00', '2026-12-26 09:16:08'
    ),
    (
        'job-mb-q4-opt2', 'tenant-maybank-01', 'cmp-mb-q4-statement', 'rec-mb-opt2', 'cust-optout-02',
        'EMAIL', 'optout.member@maybank-client.my',
        'Hi cust-optout-02, your Q4 digital statement is ready to review in MAE (optout.member@maybank-client.my).',
        'cmp-mb-q4-statement:cust-optout-02:EMAIL', 3, 'SKIPPED', 0, 3, NULL, NULL, 'Recipient unsubscribed',
        '2026-12-26 09:15:00', '2026-12-26 09:15:01'
    );

INSERT INTO delivery_attempts (
    id, tenant_id, campaign_id, notification_job_id, attempt_number,
    channel, status, provider_response_code, latency_ms, error_message, attempted_at
) VALUES
    ('att-mb-q4-01', 'tenant-maybank-01', 'cmp-mb-q4-statement', 'job-mb-q4-1041', 1, 'EMAIL', 'SENT', 202, 78, NULL, '2026-12-26 09:15:18'),
    ('att-mb-q4-02', 'tenant-maybank-01', 'cmp-mb-q4-statement', 'job-mb-q4-1042', 1, 'EMAIL', 'SENT', 202, 95, NULL, '2026-12-26 09:15:34'),
    ('att-mb-q4-03', 'tenant-maybank-01', 'cmp-mb-q4-statement', 'job-mb-q4-1043', 1, 'EMAIL', 'SENT', 202, 112, NULL, '2026-12-26 09:16:08');

INSERT INTO provider_notification_logs (
    id, tenant_id, campaign_id, notification_job_id, channel,
    masked_destination, message_preview, provider_status, latency_ms, logged_at
) VALUES
    ('plog-mb-q4-01', 'tenant-maybank-01', 'cmp-mb-q4-statement', 'job-mb-q4-1041', 'EMAIL', 'n***@maybank-client.my', 'Hi mb-acc-1041, your Q4 di...[REDACTED]', 'ACCEPTED_BY_PROVIDER', 78, '2026-12-26 09:15:18'),
    ('plog-mb-q4-02', 'tenant-maybank-01', 'cmp-mb-q4-statement', 'job-mb-q4-1042', 'EMAIL', 'f***@maybank-client.my', 'Hi mb-acc-1042, your Q4 di...[REDACTED]', 'ACCEPTED_BY_PROVIDER', 95, '2026-12-26 09:15:34'),
    ('plog-mb-q4-03', 'tenant-maybank-01', 'cmp-mb-q4-statement', 'job-mb-q4-1043', 'EMAIL', 'w***@maybank-client.my', 'Hi mb-acc-1043, your Q4 di...[REDACTED]', 'ACCEPTED_BY_PROVIDER', 112, '2026-12-26 09:16:08');

-- 2. Grab Fintech Promo — PUSH — COMPLETED (4 sent)
INSERT INTO campaigns (
    id, tenant_id, name, channel, message_template, message_hash,
    transactional, status, scheduled_at,
    total_recipients, sent_count, failed_count, skipped_count, delayed_count,
    created_at, updated_at
) VALUES (
    'cmp-grab-weekend-cashback',
    'tenant-grab-03',
    'GrabPay Weekend Cashback',
    'PUSH',
    'Hi {{recipientId}}, earn 10% GrabRewards cashback on dining payments this weekend.',
    'hash_grab_weekend_cashback_20261227',
    FALSE,
    'COMPLETED',
    NULL,
    4, 4, 0, 0, 0,
    '2026-12-27 11:30:00',
    '2026-12-27 11:31:05'
);

INSERT INTO recipients (id, tenant_id, campaign_id, external_recipient_id, email, phone, timezone, created_at)
VALUES
    ('rec-grab-4091', 'tenant-grab-03', 'cmp-grab-weekend-cashback', 'grab-pay-4091', 'mei.ling@grab-user.my', '+60172344091', 'Asia/Kuala_Lumpur', '2026-12-27 11:30:00'),
    ('rec-grab-4092', 'tenant-grab-03', 'cmp-grab-weekend-cashback', 'grab-pay-4092', 'arjun.rao@grab-user.my', '+60172344092', 'Asia/Kuala_Lumpur', '2026-12-27 11:30:00'),
    ('rec-grab-4093', 'tenant-grab-03', 'cmp-grab-weekend-cashback', 'grab-pay-4093', 'hannah.lim@grab-user.my', '+60172344093', 'Asia/Kuala_Lumpur', '2026-12-27 11:30:00'),
    ('rec-grab-4094', 'tenant-grab-03', 'cmp-grab-weekend-cashback', 'grab-pay-4094', 'zaki.omar@grab-user.my', '+60172344094', 'Asia/Kuala_Lumpur', '2026-12-27 11:30:00');

INSERT INTO notification_jobs (
    id, tenant_id, campaign_id, recipient_id, external_recipient_id,
    channel, destination, rendered_message, idempotency_key, partition_key,
    status, retry_count, max_retries, next_retry_at, last_error, rule_reason,
    created_at, updated_at
) VALUES
    (
        'job-grab-cb-4091', 'tenant-grab-03', 'cmp-grab-weekend-cashback', 'rec-grab-4091', 'grab-pay-4091',
        'PUSH', 'grab-pay-4091',
        'Hi grab-pay-4091, earn 10% GrabRewards cashback on dining payments this weekend.',
        'cmp-grab-weekend-cashback:grab-pay-4091:PUSH', 0, 'SENT', 0, 3, NULL, NULL, NULL,
        '2026-12-27 11:30:00', '2026-12-27 11:30:14'
    ),
    (
        'job-grab-cb-4092', 'tenant-grab-03', 'cmp-grab-weekend-cashback', 'rec-grab-4092', 'grab-pay-4092',
        'PUSH', 'grab-pay-4092',
        'Hi grab-pay-4092, earn 10% GrabRewards cashback on dining payments this weekend.',
        'cmp-grab-weekend-cashback:grab-pay-4092:PUSH', 1, 'SENT', 0, 3, NULL, NULL, NULL,
        '2026-12-27 11:30:00', '2026-12-27 11:30:27'
    ),
    (
        'job-grab-cb-4093', 'tenant-grab-03', 'cmp-grab-weekend-cashback', 'rec-grab-4093', 'grab-pay-4093',
        'PUSH', 'grab-pay-4093',
        'Hi grab-pay-4093, earn 10% GrabRewards cashback on dining payments this weekend.',
        'cmp-grab-weekend-cashback:grab-pay-4093:PUSH', 2, 'SENT', 0, 3, NULL, NULL, NULL,
        '2026-12-27 11:30:00', '2026-12-27 11:30:44'
    ),
    (
        'job-grab-cb-4094', 'tenant-grab-03', 'cmp-grab-weekend-cashback', 'rec-grab-4094', 'grab-pay-4094',
        'PUSH', 'grab-pay-4094',
        'Hi grab-pay-4094, earn 10% GrabRewards cashback on dining payments this weekend.',
        'cmp-grab-weekend-cashback:grab-pay-4094:PUSH', 3, 'SENT', 0, 3, NULL, NULL, NULL,
        '2026-12-27 11:30:00', '2026-12-27 11:31:02'
    );

INSERT INTO delivery_attempts (
    id, tenant_id, campaign_id, notification_job_id, attempt_number,
    channel, status, provider_response_code, latency_ms, error_message, attempted_at
) VALUES
    ('att-grab-cb-01', 'tenant-grab-03', 'cmp-grab-weekend-cashback', 'job-grab-cb-4091', 1, 'PUSH', 'SENT', 202, 62, NULL, '2026-12-27 11:30:14'),
    ('att-grab-cb-02', 'tenant-grab-03', 'cmp-grab-weekend-cashback', 'job-grab-cb-4092', 1, 'PUSH', 'SENT', 202, 74, NULL, '2026-12-27 11:30:27'),
    ('att-grab-cb-03', 'tenant-grab-03', 'cmp-grab-weekend-cashback', 'job-grab-cb-4093', 1, 'PUSH', 'SENT', 202, 58, NULL, '2026-12-27 11:30:44'),
    ('att-grab-cb-04', 'tenant-grab-03', 'cmp-grab-weekend-cashback', 'job-grab-cb-4094', 1, 'PUSH', 'SENT', 202, 81, NULL, '2026-12-27 11:31:02');

INSERT INTO provider_notification_logs (
    id, tenant_id, campaign_id, notification_job_id, channel,
    masked_destination, message_preview, provider_status, latency_ms, logged_at
) VALUES
    ('plog-grab-cb-01', 'tenant-grab-03', 'cmp-grab-weekend-cashback', 'job-grab-cb-4091', 'PUSH', 'gr****91', 'Hi grab-pay-4091, earn 10%...[REDACTED]', 'ACCEPTED_BY_PROVIDER', 62, '2026-12-27 11:30:14'),
    ('plog-grab-cb-02', 'tenant-grab-03', 'cmp-grab-weekend-cashback', 'job-grab-cb-4092', 'PUSH', 'gr****92', 'Hi grab-pay-4092, earn 10%...[REDACTED]', 'ACCEPTED_BY_PROVIDER', 74, '2026-12-27 11:30:27'),
    ('plog-grab-cb-03', 'tenant-grab-03', 'cmp-grab-weekend-cashback', 'job-grab-cb-4093', 'PUSH', 'gr****93', 'Hi grab-pay-4093, earn 10%...[REDACTED]', 'ACCEPTED_BY_PROVIDER', 58, '2026-12-27 11:30:44'),
    ('plog-grab-cb-04', 'tenant-grab-03', 'cmp-grab-weekend-cashback', 'job-grab-cb-4094', 'PUSH', 'gr****94', 'Hi grab-pay-4094, earn 10%...[REDACTED]', 'ACCEPTED_BY_PROVIDER', 81, '2026-12-27 11:31:02');

-- 3. AirAsia Flight Alerts — SMS — RUNNING (2 sent, 2 delayed by DND quiet hours)
INSERT INTO campaigns (
    id, tenant_id, name, channel, message_template, message_hash,
    transactional, status, scheduled_at,
    total_recipients, sent_count, failed_count, skipped_count, delayed_count,
    created_at, updated_at
) VALUES (
    'cmp-aa-flight-ak512',
    'tenant-airasia-02',
    'AirAsia AK512 Gate Update',
    'SMS',
    'Hi {{recipientId}}, flight AK512 boarding moves to Gate G12. Contact updates sent to {{phone}}.',
    'hash_aa_flight_ak512_20261228',
    FALSE,
    'RUNNING',
    NULL,
    4, 2, 0, 0, 2,
    '2026-12-28 14:20:00',
    '2026-12-28 14:21:00'
);

INSERT INTO recipients (id, tenant_id, campaign_id, external_recipient_id, email, phone, timezone, created_at)
VALUES
    ('rec-aa-7701', 'tenant-airasia-02', 'cmp-aa-flight-ak512', 'aa-pax-7701', 'rizal.noor@airasia-guest.my', '+60162207701', 'Asia/Kuala_Lumpur', '2026-12-28 14:20:00'),
    ('rec-aa-7702', 'tenant-airasia-02', 'cmp-aa-flight-ak512', 'aa-pax-7702', 'chloe.tan@airasia-guest.my', '+60162207702', 'Asia/Kuala_Lumpur', '2026-12-28 14:20:00'),
    ('rec-aa-7703', 'tenant-airasia-02', 'cmp-aa-flight-ak512', 'aa-pax-7703', 'david.wong@airasia-guest.my', '+60162207703', 'America/New_York', '2026-12-28 14:20:00'),
    ('rec-aa-7704', 'tenant-airasia-02', 'cmp-aa-flight-ak512', 'aa-pax-7704', 'siti.aminah@airasia-guest.my', '+60162207704', 'America/Los_Angeles', '2026-12-28 14:20:00');

INSERT INTO notification_jobs (
    id, tenant_id, campaign_id, recipient_id, external_recipient_id,
    channel, destination, rendered_message, idempotency_key, partition_key,
    status, retry_count, max_retries, next_retry_at, last_error, rule_reason,
    created_at, updated_at
) VALUES
    (
        'job-aa-ak-7701', 'tenant-airasia-02', 'cmp-aa-flight-ak512', 'rec-aa-7701', 'aa-pax-7701',
        'SMS', '+60162207701',
        'Hi aa-pax-7701, flight AK512 boarding moves to Gate G12. Contact updates sent to +60162207701.',
        'cmp-aa-flight-ak512:aa-pax-7701:SMS', 0, 'SENT', 0, 3, NULL, NULL, NULL,
        '2026-12-28 14:20:00', '2026-12-28 14:20:22'
    ),
    (
        'job-aa-ak-7702', 'tenant-airasia-02', 'cmp-aa-flight-ak512', 'rec-aa-7702', 'aa-pax-7702',
        'SMS', '+60162207702',
        'Hi aa-pax-7702, flight AK512 boarding moves to Gate G12. Contact updates sent to +60162207702.',
        'cmp-aa-flight-ak512:aa-pax-7702:SMS', 1, 'SENT', 0, 3, NULL, NULL, NULL,
        '2026-12-28 14:20:00', '2026-12-28 14:20:39'
    ),
    (
        'job-aa-ak-7703', 'tenant-airasia-02', 'cmp-aa-flight-ak512', 'rec-aa-7703', 'aa-pax-7703',
        'SMS', '+60162207703',
        'Hi aa-pax-7703, flight AK512 boarding moves to Gate G12. Contact updates sent to +60162207703.',
        'cmp-aa-flight-ak512:aa-pax-7703:SMS', 2, 'DELAYED', 0, 3, '2027-01-15 08:00:00', NULL, 'Outside social hours (10pm-8am)',
        '2026-12-28 14:20:00', '2026-12-28 14:20:01'
    ),
    (
        'job-aa-ak-7704', 'tenant-airasia-02', 'cmp-aa-flight-ak512', 'rec-aa-7704', 'aa-pax-7704',
        'SMS', '+60162207704',
        'Hi aa-pax-7704, flight AK512 boarding moves to Gate G12. Contact updates sent to +60162207704.',
        'cmp-aa-flight-ak512:aa-pax-7704:SMS', 3, 'DELAYED', 0, 3, '2027-01-15 08:00:00', NULL, 'Outside social hours (10pm-8am)',
        '2026-12-28 14:20:00', '2026-12-28 14:20:01'
    );

INSERT INTO delivery_attempts (
    id, tenant_id, campaign_id, notification_job_id, attempt_number,
    channel, status, provider_response_code, latency_ms, error_message, attempted_at
) VALUES
    ('att-aa-ak-01', 'tenant-airasia-02', 'cmp-aa-flight-ak512', 'job-aa-ak-7701', 1, 'SMS', 'SENT', 202, 118, NULL, '2026-12-28 14:20:22'),
    ('att-aa-ak-02', 'tenant-airasia-02', 'cmp-aa-flight-ak512', 'job-aa-ak-7702', 1, 'SMS', 'SENT', 202, 134, NULL, '2026-12-28 14:20:39');

INSERT INTO provider_notification_logs (
    id, tenant_id, campaign_id, notification_job_id, channel,
    masked_destination, message_preview, provider_status, latency_ms, logged_at
) VALUES
    ('plog-aa-ak-01', 'tenant-airasia-02', 'cmp-aa-flight-ak512', 'job-aa-ak-7701', 'SMS', '+60****7701', 'Hi aa-pax-7701, flight AK5...[REDACTED]', 'ACCEPTED_BY_PROVIDER', 118, '2026-12-28 14:20:22'),
    ('plog-aa-ak-02', 'tenant-airasia-02', 'cmp-aa-flight-ak512', 'job-aa-ak-7702', 'SMS', '+60****7702', 'Hi aa-pax-7702, flight AK5...[REDACTED]', 'ACCEPTED_BY_PROVIDER', 134, '2026-12-28 14:20:39');

-- 4. Shopee MY Commerce — PUSH — SCHEDULED (3 pending)
INSERT INTO campaigns (
    id, tenant_id, name, channel, message_template, message_hash,
    transactional, status, scheduled_at,
    total_recipients, sent_count, failed_count, skipped_count, delayed_count,
    created_at, updated_at
) VALUES (
    'cmp-shopee-ny-flashsale',
    'tenant-shopee-04',
    'Shopee New Year Flash Sale',
    'PUSH',
    'Hi {{recipientId}}, free shipping vouchers unlock at midnight. Shop early!',
    'hash_shopee_ny_flashsale_20261228',
    FALSE,
    'SCHEDULED',
    '2027-01-01 00:00:00',
    3, 0, 0, 0, 0,
    '2026-12-28 19:00:00',
    '2026-12-28 19:00:00'
);

INSERT INTO recipients (id, tenant_id, campaign_id, external_recipient_id, email, phone, timezone, created_at)
VALUES
    ('rec-shp-3001', 'tenant-shopee-04', 'cmp-shopee-ny-flashsale', 'shp-vip-3001', 'jia.en@shopee-buyer.my', '+60189903001', 'Asia/Kuala_Lumpur', '2026-12-28 19:00:00'),
    ('rec-shp-3002', 'tenant-shopee-04', 'cmp-shopee-ny-flashsale', 'shp-vip-3002', 'harith.ali@shopee-buyer.my', '+60189903002', 'Asia/Kuala_Lumpur', '2026-12-28 19:00:00'),
    ('rec-shp-3003', 'tenant-shopee-04', 'cmp-shopee-ny-flashsale', 'shp-vip-3003', 'kavitha.s@shopee-buyer.my', '+60189903003', 'Asia/Kuala_Lumpur', '2026-12-28 19:00:00');

INSERT INTO notification_jobs (
    id, tenant_id, campaign_id, recipient_id, external_recipient_id,
    channel, destination, rendered_message, idempotency_key, partition_key,
    status, retry_count, max_retries, next_retry_at, last_error, rule_reason,
    created_at, updated_at
) VALUES
    (
        'job-shp-ny-3001', 'tenant-shopee-04', 'cmp-shopee-ny-flashsale', 'rec-shp-3001', 'shp-vip-3001',
        'PUSH', 'shp-vip-3001',
        'Hi shp-vip-3001, free shipping vouchers unlock at midnight. Shop early!',
        'cmp-shopee-ny-flashsale:shp-vip-3001:PUSH', 0, 'PENDING', 0, 3, '2027-01-01 00:00:00', NULL, NULL,
        '2026-12-28 19:00:00', '2026-12-28 19:00:00'
    ),
    (
        'job-shp-ny-3002', 'tenant-shopee-04', 'cmp-shopee-ny-flashsale', 'rec-shp-3002', 'shp-vip-3002',
        'PUSH', 'shp-vip-3002',
        'Hi shp-vip-3002, free shipping vouchers unlock at midnight. Shop early!',
        'cmp-shopee-ny-flashsale:shp-vip-3002:PUSH', 1, 'PENDING', 0, 3, '2027-01-01 00:00:00', NULL, NULL,
        '2026-12-28 19:00:00', '2026-12-28 19:00:00'
    ),
    (
        'job-shp-ny-3003', 'tenant-shopee-04', 'cmp-shopee-ny-flashsale', 'rec-shp-3003', 'shp-vip-3003',
        'PUSH', 'shp-vip-3003',
        'Hi shp-vip-3003, free shipping vouchers unlock at midnight. Shop early!',
        'cmp-shopee-ny-flashsale:shp-vip-3003:PUSH', 2, 'PENDING', 0, 3, '2027-01-01 00:00:00', NULL, NULL,
        '2026-12-28 19:00:00', '2026-12-28 19:00:00'
    );

-- 5. Maybank Digital Ops — SMS — FAILED (1 sent, 3 failed after max retries -> 75% failure alert)
INSERT INTO campaigns (
    id, tenant_id, name, channel, message_template, message_hash,
    transactional, status, scheduled_at,
    total_recipients, sent_count, failed_count, skipped_count, delayed_count,
    created_at, updated_at
) VALUES (
    'cmp-mb-card-security-sms',
    'tenant-maybank-01',
    'Card Security Alert SMS',
    'SMS',
    'Hi {{recipientId}}, unusual card sign-in detected. Verify via MAE or call support ({{phone}}).',
    'hash_mb_card_security_sms_20261229',
    TRUE,
    'FAILED',
    NULL,
    4, 1, 3, 0, 0,
    '2026-12-29 08:45:00',
    '2026-12-29 08:47:15'
);

INSERT INTO recipients (id, tenant_id, campaign_id, external_recipient_id, email, phone, timezone, created_at)
VALUES
    ('rec-mb-5501', 'tenant-maybank-01', 'cmp-mb-card-security-sms', 'mb-card-5501', 'amir.zul@maybank-client.my', '+60138805501', 'Asia/Kuala_Lumpur', '2026-12-29 08:45:00'),
    ('rec-mb-5502', 'tenant-maybank-01', 'cmp-mb-card-security-sms', 'mb-card-5502', 'rachel.ng@maybank-client.my', '+60138805502', 'Asia/Kuala_Lumpur', '2026-12-29 08:45:00'),
    ('rec-mb-5503', 'tenant-maybank-01', 'cmp-mb-card-security-sms', 'mb-card-5503', 'imran.s@maybank-client.my', '+60138805503', 'Asia/Kuala_Lumpur', '2026-12-29 08:45:00'),
    ('rec-mb-5504', 'tenant-maybank-01', 'cmp-mb-card-security-sms', 'mb-card-5504', 'grace.choo@maybank-client.my', '+60138805504', 'Asia/Kuala_Lumpur', '2026-12-29 08:45:00');

INSERT INTO notification_jobs (
    id, tenant_id, campaign_id, recipient_id, external_recipient_id,
    channel, destination, rendered_message, idempotency_key, partition_key,
    status, retry_count, max_retries, next_retry_at, last_error, rule_reason,
    created_at, updated_at
) VALUES
    (
        'job-mb-sec-5501', 'tenant-maybank-01', 'cmp-mb-card-security-sms', 'rec-mb-5501', 'mb-card-5501',
        'SMS', '+60138805501',
        'Hi mb-card-5501, unusual card sign-in detected. Verify via MAE or call support (+60138805501).',
        'cmp-mb-card-security-sms:mb-card-5501:SMS', 0, 'SENT', 0, 3, NULL, NULL, NULL,
        '2026-12-29 08:45:00', '2026-12-29 08:45:12'
    ),
    (
        'job-mb-sec-5502', 'tenant-maybank-01', 'cmp-mb-card-security-sms', 'rec-mb-5502', 'mb-card-5502',
        'SMS', '+60138805502',
        'Hi mb-card-5502, unusual card sign-in detected. Verify via MAE or call support (+60138805502).',
        'cmp-mb-card-security-sms:mb-card-5502:SMS', 1, 'FAILED', 3, 3, NULL, 'Simulated upstream provider timeout (503)', NULL,
        '2026-12-29 08:45:00', '2026-12-29 08:46:40'
    ),
    (
        'job-mb-sec-5503', 'tenant-maybank-01', 'cmp-mb-card-security-sms', 'rec-mb-5503', 'mb-card-5503',
        'SMS', '+60138805503',
        'Hi mb-card-5503, unusual card sign-in detected. Verify via MAE or call support (+60138805503).',
        'cmp-mb-card-security-sms:mb-card-5503:SMS', 2, 'FAILED', 3, 3, NULL, 'Simulated upstream provider timeout (503)', NULL,
        '2026-12-29 08:45:00', '2026-12-29 08:46:55'
    ),
    (
        'job-mb-sec-5504', 'tenant-maybank-01', 'cmp-mb-card-security-sms', 'rec-mb-5504', 'mb-card-5504',
        'SMS', '+60138805504',
        'Hi mb-card-5504, unusual card sign-in detected. Verify via MAE or call support (+60138805504).',
        'cmp-mb-card-security-sms:mb-card-5504:SMS', 3, 'FAILED', 3, 3, NULL, 'Provider temporary throttling (429)', NULL,
        '2026-12-29 08:45:00', '2026-12-29 08:47:15'
    );

INSERT INTO delivery_attempts (
    id, tenant_id, campaign_id, notification_job_id, attempt_number,
    channel, status, provider_response_code, latency_ms, error_message, attempted_at
) VALUES
    ('att-mb-sec-01', 'tenant-maybank-01', 'cmp-mb-card-security-sms', 'job-mb-sec-5501', 1, 'SMS', 'SENT', 202, 92, NULL, '2026-12-29 08:45:12'),
    ('att-mb-sec-02', 'tenant-maybank-01', 'cmp-mb-card-security-sms', 'job-mb-sec-5502', 3, 'SMS', 'FAILED', 503, 198, 'Simulated upstream provider timeout (503)', '2026-12-29 08:46:40'),
    ('att-mb-sec-03', 'tenant-maybank-01', 'cmp-mb-card-security-sms', 'job-mb-sec-5503', 3, 'SMS', 'FAILED', 503, 186, 'Simulated upstream provider timeout (503)', '2026-12-29 08:46:55'),
    ('att-mb-sec-04', 'tenant-maybank-01', 'cmp-mb-card-security-sms', 'job-mb-sec-5504', 3, 'SMS', 'FAILED', 429, 144, 'Provider temporary throttling (429)', '2026-12-29 08:47:15');

INSERT INTO provider_notification_logs (
    id, tenant_id, campaign_id, notification_job_id, channel,
    masked_destination, message_preview, provider_status, latency_ms, logged_at
) VALUES
    ('plog-mb-sec-01', 'tenant-maybank-01', 'cmp-mb-card-security-sms', 'job-mb-sec-5501', 'SMS', '+60****5501', 'Hi mb-card-5501, unusual c...[REDACTED]', 'ACCEPTED_BY_PROVIDER', 92, '2026-12-29 08:45:12');
