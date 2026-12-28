INSERT INTO tenants (id, name, plan_tier, monthly_campaign_limit, monthly_message_limit, campaigns_used_this_month, messages_used_this_month)
VALUES
    ('tenant-maybank-01', 'Maybank Digital Ops', 'ENTERPRISE', 500, 10000000, 4, 12500),
    ('tenant-airasia-02', 'AirAsia Flight Alerts', 'ENTERPRISE', 500, 5000000, 2, 4200),
    ('tenant-grab-03', 'Grab Fintech Promo', 'GROWTH', 100, 500000, 1, 800),
    ('tenant-quota-exceeded', 'Demo Over-Quota Tenant', 'STARTER', 5, 100, 5, 100);

INSERT INTO suppression_list (id, tenant_id, external_recipient_id, channel, reason)
VALUES
    ('sup-001', 'tenant-maybank-01', 'cust-optout-01', 'SMS', 'Recipient unsubscribed via STOP reply'),
    ('sup-002', 'tenant-maybank-01', 'cust-optout-02', 'EMAIL', 'Recipient unsubscribed via email footer'),
    ('sup-003', 'tenant-airasia-02', 'cust-optout-01', 'PUSH', 'Push notifications disabled in app settings');
