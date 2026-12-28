# Part 5 — System Design Document
**Multi-Tenant Notification & Campaign Platform**

---

## 1. High-Level Architecture

```mermaid
flowchart LR
    Web["React Operations Dashboard\n(Web / WebSocket)"] --> GW["API Gateway\n(Auth, TLS, Tenant Quota)"]
    Mobile["React Native Ops App\n(SQLite Cache + Alerts)"] --> GW
    GW --> API["Campaign Service API\n(Spring Boot + Partitioned Workers)"]
    API -->|Stream CSV batches| DB[("MySQL 8 Primary\n+ Read Replicas")]
    API -->|ACID Tx| Outbox["Outbox Table"]
    Outbox -->|Relay / CDC| Broker["Partitioned Queue / Kafka\n(By tenantId & channel)"]
    Broker --> Rules["Rule Engine\n(Suppression, DND, Dedup)"]
    Rules --> Workers["Delivery Workers\n(Idempotency + Circuit Breaker)"]
    Workers --> RL["Token Bucket Rate Limiter\n(100 req/min/channel)"]
    RL --> Email["Simulated / External Email"]
    RL --> SMS["Simulated / External SMS"]
    RL --> Push["Simulated / External Push"]
    Workers --> ProviderLogs[("Provider Notification Logs\n& Delivery Attempts")]
```

---

## 2. Scaling Strategy (10 Million Notifications / Day)
- **Traffic Profile**:
  - 10,000,000 notifications/day $\approx$ **116 msg/sec average**, with burst peaks of **1,500–3,000 msg/sec** during morning marketing blasts or airline disruption alerts.
- **Multi-Tenant Noisy Neighbor Prevention**:
  - **Fair-Share Partitioning**: Queue topics/partitions are keyed by `hash(tenantId + recipientId)` with per-tenant concurrency caps, preventing one tenant's 2M campaign from starving another tenant's critical OTPs.
  - **Priority Lanes**: Separate `transactional-high` (OTP/security) and `campaign-bulk` (marketing) queues so bulk backlogs never delay time-sensitive alerts.
- **Horizontal Scaling**:
  - Stateless Spring Boot API & Worker pods scale horizontally behind Kubernetes HPA based on **queue backlog lag** and **CPU/worker-pool saturation**.
  - Large CSV uploads (>10 MB) shift to **pre-signed S3 upload + chunked async ingestion**.

---

## 3. Reliability & Resilience
- **Providers Down**:
  - Per-channel `ChannelCircuitBreaker` (`CLOSED -> OPEN -> HALF_OPEN`) halts requests after consecutive failures, avoiding wasted threads and cascading timeouts.
  - Production multi-vendor routing fails over to secondary providers (e.g., SendGrid $\rightarrow$ AWS SES, Twilio $\rightarrow$ Vonage).
- **Retry Storms**:
  - Failed deliveries use **exponential backoff with jitter** (`5s -> 10s -> 20s`) up to `max_retries = 3`, preventing synchronized thundering herds when a provider recovers.
  - Exhausted jobs move to `FAILED` (Dead Letter Queue) for manual inspection and operator replay via `POST /campaigns/{id}/retry-failures`.
- **Partial Outages**:
  - Independent worker pools, token buckets, and circuit breakers per channel (`EMAIL`, `SMS`, `PUSH`) guarantee an SMS gateway outage never degrades Email or Push delivery.
- **Idempotency**:
  - Deterministic key (`campaignId:externalRecipientId:channel`) enforced via unique DB index on `notification_jobs` and `provider_notification_logs`, plus atomic status claim (`PENDING -> PROCESSING`).

---

## 4. Data Strategy
- **Database Scaling**:
  - **Write Path**: Primary MySQL 8 cluster with `rewriteBatchedStatements=true` and HikariCP connection pooling.
  - **Read Path**: Read replicas serve `GET /campaigns` and `GET /campaigns/{id}` dashboard analytics (CQRS separation).
- **Partitioning**:
  - Range/composite partitioning on `notification_jobs` and `delivery_attempts` by `(created_at_month, tenant_id)` keeps B-tree indexes compact under 10M+ daily inserts.
- **Retention Strategy**:
  - **Hot tier (0–30 days)**: MySQL SSD storage for real-time retries and dashboard drill-down.
  - **Warm tier (31–90 days)**: Compressed partitions / read-only archive DB for compliance audits.
  - **Cold tier (90+ days)**: Exported nightly to S3 in Parquet format for long-term regulatory retention (e.g., 7 years for banking/fintech), then `DROP PARTITION` in MySQL for instant space reclamation.

---

## 5. Observability
- **Golden Signals & Business Metrics**:
  - `throughput` (messages/minute per channel & tenant)
  - `failure_rate` (triggering mobile/Slack critical alert at $> 20\%$)
  - `retry_rate` (detecting provider degradation early)
  - `queue_backlog` (partition queue depth + `PENDING` DB count)
  - `processing_latency` (end-to-end p50/p95/p99 from ingestion to provider acceptance)
- **Structured Logging & Distributed Tracing**:
  - Every log line includes `tenantId`, `campaignId`, `notificationId`, `correlationId`, `retryCount`, and `status` via SLF4J MDC, with PII masked (`+60****5678`, `a***@example.com`).

---

## 6. Security & Multi-Tenancy
- **Tenant Isolation**:
  - Every table carries `tenant_id` with composite indexes (`(tenant_id, campaign_id, status)`).
  - Repository queries scope by `tenantId`; in production, JWT claims issued by an IdP enforce row-level access control.
- **API & Data Protection**:
  - API Gateway rate limiting, payload size caps, strict CSV schema validation, TLS 1.3 in transit, AES-256 encryption at rest.
  - Compliance Rule Engine enforces **Global Suppression List**, **Regional Quiet Hours (22:00–08:00)**, **Tenant Credit Quotas**, and **GDPR/SOC2 PII Log Masking**.
