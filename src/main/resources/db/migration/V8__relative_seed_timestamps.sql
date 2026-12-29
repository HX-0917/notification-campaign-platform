-- Convert seeded campaign timestamps to relative offsets from CURRENT_TIMESTAMP
-- so sorting, 7-day charts, and future schedules stay accurate regardless of server clock or timezone.

UPDATE campaigns
SET created_at = TIMESTAMPADD(HOUR, -72, CURRENT_TIMESTAMP),
    updated_at = TIMESTAMPADD(MINUTE, -4318, CURRENT_TIMESTAMP)
WHERE id = 'cmp-mb-q4-statement';

UPDATE campaigns
SET created_at = TIMESTAMPADD(HOUR, -52, CURRENT_TIMESTAMP),
    updated_at = TIMESTAMPADD(MINUTE, -3118, CURRENT_TIMESTAMP)
WHERE id = 'cmp-grab-weekend-cashback';

UPDATE campaigns
SET created_at = TIMESTAMPADD(HOUR, -46, CURRENT_TIMESTAMP),
    updated_at = TIMESTAMPADD(MINUTE, -2758, CURRENT_TIMESTAMP)
WHERE id = 'cmp-shopee-order-receipt';

UPDATE campaigns
SET created_at = TIMESTAMPADD(HOUR, -28, CURRENT_TIMESTAMP),
    updated_at = TIMESTAMPADD(MINUTE, -1678, CURRENT_TIMESTAMP)
WHERE id = 'cmp-cimb-octo-payroll';

UPDATE campaigns
SET created_at = TIMESTAMPADD(HOUR, -24, CURRENT_TIMESTAMP),
    updated_at = TIMESTAMPADD(MINUTE, -1438, CURRENT_TIMESTAMP)
WHERE id = 'cmp-aa-flight-ak512';

UPDATE campaigns
SET created_at = TIMESTAMPADD(HOUR, -18, CURRENT_TIMESTAMP),
    updated_at = TIMESTAMPADD(HOUR, -18, CURRENT_TIMESTAMP),
    scheduled_at = TIMESTAMPADD(DAY, 3, CURRENT_TIMESTAMP)
WHERE id = 'cmp-shopee-ny-flashsale';

UPDATE campaigns
SET created_at = TIMESTAMPADD(HOUR, -6, CURRENT_TIMESTAMP),
    updated_at = TIMESTAMPADD(MINUTE, -358, CURRENT_TIMESTAMP)
WHERE id = 'cmp-mb-card-security-sms';

UPDATE campaigns
SET created_at = TIMESTAMPADD(HOUR, -2, CURRENT_TIMESTAMP),
    updated_at = TIMESTAMPADD(MINUTE, -118, CURRENT_TIMESTAMP)
WHERE id = 'cmp-grab-wallet-otp';

-- Keep scheduled and DND-delayed jobs cleanly in the future
UPDATE notification_jobs
SET next_retry_at = TIMESTAMPADD(DAY, 3, CURRENT_TIMESTAMP),
    created_at = TIMESTAMPADD(HOUR, -18, CURRENT_TIMESTAMP),
    updated_at = TIMESTAMPADD(HOUR, -18, CURRENT_TIMESTAMP)
WHERE campaign_id = 'cmp-shopee-ny-flashsale' AND status = 'PENDING';

UPDATE notification_jobs
SET next_retry_at = TIMESTAMPADD(HOUR, 12, CURRENT_TIMESTAMP),
    created_at = TIMESTAMPADD(HOUR, -24, CURRENT_TIMESTAMP),
    updated_at = TIMESTAMPADD(HOUR, -24, CURRENT_TIMESTAMP)
WHERE campaign_id = 'cmp-aa-flight-ak512' AND status = 'DELAYED';

-- Align delivery_attempts timestamps with their parent seeded campaigns
UPDATE delivery_attempts SET attempted_at = TIMESTAMPADD(MINUTE, -4319, CURRENT_TIMESTAMP) WHERE campaign_id = 'cmp-mb-q4-statement';
UPDATE delivery_attempts SET attempted_at = TIMESTAMPADD(MINUTE, -3119, CURRENT_TIMESTAMP) WHERE campaign_id = 'cmp-grab-weekend-cashback';
UPDATE delivery_attempts SET attempted_at = TIMESTAMPADD(MINUTE, -2759, CURRENT_TIMESTAMP) WHERE campaign_id = 'cmp-shopee-order-receipt';
UPDATE delivery_attempts SET attempted_at = TIMESTAMPADD(MINUTE, -1679, CURRENT_TIMESTAMP) WHERE campaign_id = 'cmp-cimb-octo-payroll';
UPDATE delivery_attempts SET attempted_at = TIMESTAMPADD(MINUTE, -1439, CURRENT_TIMESTAMP) WHERE campaign_id = 'cmp-aa-flight-ak512';
UPDATE delivery_attempts SET attempted_at = TIMESTAMPADD(MINUTE, -359, CURRENT_TIMESTAMP) WHERE campaign_id = 'cmp-mb-card-security-sms';
UPDATE delivery_attempts SET attempted_at = TIMESTAMPADD(MINUTE, -119, CURRENT_TIMESTAMP) WHERE campaign_id = 'cmp-grab-wallet-otp';

-- Align provider_notification_logs timestamps with their parent seeded campaigns
UPDATE provider_notification_logs SET logged_at = TIMESTAMPADD(MINUTE, -4319, CURRENT_TIMESTAMP) WHERE campaign_id = 'cmp-mb-q4-statement';
UPDATE provider_notification_logs SET logged_at = TIMESTAMPADD(MINUTE, -3119, CURRENT_TIMESTAMP) WHERE campaign_id = 'cmp-grab-weekend-cashback';
UPDATE provider_notification_logs SET logged_at = TIMESTAMPADD(MINUTE, -2759, CURRENT_TIMESTAMP) WHERE campaign_id = 'cmp-shopee-order-receipt';
UPDATE provider_notification_logs SET logged_at = TIMESTAMPADD(MINUTE, -1679, CURRENT_TIMESTAMP) WHERE campaign_id = 'cmp-cimb-octo-payroll';
UPDATE provider_notification_logs SET logged_at = TIMESTAMPADD(MINUTE, -1439, CURRENT_TIMESTAMP) WHERE campaign_id = 'cmp-aa-flight-ak512';
UPDATE provider_notification_logs SET logged_at = TIMESTAMPADD(MINUTE, -359, CURRENT_TIMESTAMP) WHERE campaign_id = 'cmp-mb-card-security-sms';
UPDATE provider_notification_logs SET logged_at = TIMESTAMPADD(MINUTE, -119, CURRENT_TIMESTAMP) WHERE campaign_id = 'cmp-grab-wallet-otp';
