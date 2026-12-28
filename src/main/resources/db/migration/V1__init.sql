CREATE TABLE tenants (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    plan_tier VARCHAR(32) NOT NULL,
    monthly_campaign_limit INT NOT NULL,
    monthly_message_limit INT NOT NULL,
    campaigns_used_this_month INT NOT NULL DEFAULT 0,
    messages_used_this_month INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE campaigns (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    name VARCHAR(255) NOT NULL,
    channel VARCHAR(16) NOT NULL,
    message_template TEXT NOT NULL,
    message_hash VARCHAR(64) NOT NULL,
    transactional BOOLEAN NOT NULL DEFAULT FALSE,
    status VARCHAR(32) NOT NULL,
    scheduled_at TIMESTAMP NULL,
    total_recipients INT NOT NULL DEFAULT 0,
    sent_count INT NOT NULL DEFAULT 0,
    failed_count INT NOT NULL DEFAULT 0,
    skipped_count INT NOT NULL DEFAULT 0,
    delayed_count INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_campaigns_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id)
);

CREATE INDEX idx_campaigns_tenant_status ON campaigns (tenant_id, status);
CREATE INDEX idx_campaigns_tenant_created ON campaigns (tenant_id, created_at);
CREATE INDEX idx_campaigns_dedup ON campaigns (tenant_id, channel, message_hash, created_at);

CREATE TABLE recipients (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    campaign_id VARCHAR(64) NOT NULL,
    external_recipient_id VARCHAR(128) NOT NULL,
    email VARCHAR(255),
    phone VARCHAR(64),
    timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Kuala_Lumpur',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_recipients_campaign FOREIGN KEY (campaign_id) REFERENCES campaigns(id)
);

CREATE INDEX idx_recipients_tenant_campaign ON recipients (tenant_id, campaign_id);

CREATE TABLE notification_jobs (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    campaign_id VARCHAR(64) NOT NULL,
    recipient_id VARCHAR(64) NOT NULL,
    external_recipient_id VARCHAR(128) NOT NULL,
    channel VARCHAR(16) NOT NULL,
    destination VARCHAR(255) NOT NULL,
    rendered_message TEXT NOT NULL,
    idempotency_key VARCHAR(128) NOT NULL,
    partition_key INT NOT NULL DEFAULT 0,
    status VARCHAR(32) NOT NULL,
    retry_count INT NOT NULL DEFAULT 0,
    max_retries INT NOT NULL DEFAULT 3,
    next_retry_at TIMESTAMP NULL,
    last_error VARCHAR(512),
    rule_reason VARCHAR(255),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_notification_idempotency UNIQUE (idempotency_key),
    CONSTRAINT fk_jobs_campaign FOREIGN KEY (campaign_id) REFERENCES campaigns(id),
    CONSTRAINT fk_jobs_recipient FOREIGN KEY (recipient_id) REFERENCES recipients(id)
);

CREATE INDEX idx_jobs_tenant_campaign_status ON notification_jobs (tenant_id, campaign_id, status);
CREATE INDEX idx_jobs_status_retry ON notification_jobs (status, next_retry_at);
CREATE INDEX idx_jobs_partition_status ON notification_jobs (partition_key, status);

CREATE TABLE delivery_attempts (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    campaign_id VARCHAR(64) NOT NULL,
    notification_job_id VARCHAR(64) NOT NULL,
    attempt_number INT NOT NULL,
    channel VARCHAR(16) NOT NULL,
    status VARCHAR(32) NOT NULL,
    provider_response_code INT NOT NULL,
    latency_ms BIGINT NOT NULL,
    error_message VARCHAR(512),
    attempted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_attempts_job FOREIGN KEY (notification_job_id) REFERENCES notification_jobs(id)
);

CREATE INDEX idx_attempts_tenant_campaign ON delivery_attempts (tenant_id, campaign_id, attempted_at);
CREATE INDEX idx_attempts_job ON delivery_attempts (notification_job_id);

CREATE TABLE outbox_events (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    aggregate_type VARCHAR(64) NOT NULL,
    aggregate_id VARCHAR(64) NOT NULL,
    event_type VARCHAR(64) NOT NULL,
    payload TEXT NOT NULL,
    status VARCHAR(24) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    published_at TIMESTAMP NULL
);

CREATE INDEX idx_outbox_status_created ON outbox_events (status, created_at);

CREATE TABLE suppression_list (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    external_recipient_id VARCHAR(128) NOT NULL,
    channel VARCHAR(16) NOT NULL,
    reason VARCHAR(255) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_suppression_tenant_recipient_channel UNIQUE (tenant_id, external_recipient_id, channel)
);

CREATE TABLE provider_notification_logs (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    campaign_id VARCHAR(64) NOT NULL,
    notification_job_id VARCHAR(64) NOT NULL,
    channel VARCHAR(16) NOT NULL,
    masked_destination VARCHAR(255) NOT NULL,
    message_preview VARCHAR(255) NOT NULL,
    provider_status VARCHAR(32) NOT NULL,
    latency_ms BIGINT NOT NULL,
    logged_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_provider_log_job UNIQUE (notification_job_id)
);

CREATE INDEX idx_provider_logs_tenant_campaign ON provider_notification_logs (tenant_id, campaign_id);
