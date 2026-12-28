# Engineering Notes — Multi-Tenant Notification & Campaign Platform

## 1. Architecture Decisions and Tradeoffs

### 1.1 Domain-Driven Design (DDD) & Bounded Contexts
The backend (`backend/`) is organized into explicit Bounded Contexts rather than a flat CRUD service:
- **`campaign`**: Owns `Tenant`, `Campaign`, `Recipient`, `OutboxEvent`, streaming CSV ingestion, and campaign query projections.
- **`rules`**: Owns compliance & cost enforcement (`RuleEngine`, `SuppressionEntry`, Quiet Hours DND, Tenant Credit Check, and 5-minute Deduplication).
- **`delivery`**: Owns `NotificationJob`, `DeliveryAttempt`, `PartitionedWorkerPool`, `TokenBucketRateLimiter`, `ChannelCircuitBreaker`, `ExponentialBackoffPolicy`, and `OutboxAndRetryScheduler`.
- **`provider`**: Owns simulated channel endpoints (`/provider/{email,sms,push}/send`) and `ProviderNotificationLog` (logging all outputs directly to MySQL).
- **`shared`**: Value Objects (`TenantId`, `EmailAddress`, `PhoneNumber`, `IdempotencyKey`), PII `MaskingUtils`, `MdcContext`, and WebSocket configuration.

**Tradeoff**: Modular monolith with package-level boundaries vs. separate microservices. For an internship / single-repo platform, a modular monolith gives clean DDD isolation without distributed deployment overhead, while keeping clear interfaces to split `delivery` workers into standalone services later.

### 1.2 Event-Driven Architecture & Transactional Outbox
- `POST /campaigns` commits the `Campaign`, `Recipient` batch, `NotificationJob` batch, and an `OutboxEvent` (`CampaignCreated`) inside a **single ACID MySQL transaction**, then immediately returns **`202 Accepted`**.
- `OutboxAndRetryScheduler` polls `PENDING` outbox rows and dispatches job IDs into `PartitionedWorkerPool`.
- **Tradeoff**: Polling outbox every 500ms adds up to ~500ms dispatch latency compared to direct in-memory publishing, but completely eliminates the dual-write bug (where a DB commit succeeds and in-memory publish is lost on crash, or vice versa).

### 1.3 Concurrency, Partitioned Worker Pool & Bounded Back-Pressure
- Uses a **Java 17 Partitioned Worker Thread Pool** (`Executors.newFixedThreadPool` with named daemon threads `notification-partition-<n>`).
- `PartitionedWorkerPool` maintains `N = 4` bounded `ArrayBlockingQueue` partitions (`hash(tenantId + recipientId) % 4`) with a capacity of 5,000 items per partition.
- **Back-pressure**: If a partition queue is saturated, `trySubmit` returns `false` rather than blocking HTTP threads or throwing OOM; unqueued jobs remain safely persisted in MySQL (`PENDING`) and are picked up by the scheduler once backlog drains.

### 1.4 Rate Limiting (100 req/min/channel) & Non-Blocking Throttling
- Implemented an atomic `TokenBucketRateLimiter` with independent per-channel buckets (`EMAIL`, `SMS`, `PUSH`) refilling at **100 tokens/minute**.
- **Tradeoff**: When a bucket is empty, `NotificationDeliveryProcessor` reschedules the job back to `PENDING` (`next_retry_at = now + 1s`) *without* incrementing `retry_count`, rather than blocking the worker thread with `Thread.sleep(60s)`. This prevents head-of-line blocking across channels and tenants.

### 1.5 Idempotency Guarantees (Zero Duplicate Sends)
Three independent layers guarantee no recipient receives the same notification twice:
1. **Deterministic Idempotency Key**: `campaignId:externalRecipientId:channel` backed by `UNIQUE (idempotency_key)` on `notification_jobs`.
2. **Atomic Job Claim**: `UPDATE notification_jobs SET status = 'PROCESSING' WHERE id = :id AND status IN ('PENDING', 'DELAYED')` ensures only one worker claims a job.
3. **Provider Boundary Deduplication**: `provider_notification_logs` has `UNIQUE (notification_job_id)` and is checked before invoking the simulated provider.

---

## 2. How the System Scales
- **Constant-Memory CSV Ingestion**: `StreamingCsvParser` reads `InputStream` line-by-line via `BufferedReader` in 500-row batches and flushes/clears the JPA `EntityManager` (`entityManager.flush(); entityManager.clear();`) on every batch, keeping heap usage $O(500)$ even for 2,000,000-row uploads.
- **Partitioned Workers**: Sharding in-flight jobs by `hash(tenantId:externalRecipientId) % partitions` balances CPU/IO across dedicated partition worker threads and preserves per-recipient ordering.
- **Path to 2M+ Campaigns & 10M/day**: See [SYSTEM_DESIGN.md](docs/SYSTEM_DESIGN.md) and [PART4_SCALING_BENCHMARK.md](docs/PART4_SCALING_BENCHMARK.md).

---

## 3. Failure Scenarios Considered
| Scenario | System Behavior |
|---|---|
| **Provider returns 429 / 503** | Recorded in `delivery_attempts`; job scheduled for exponential backoff (`5s -> 10s -> 20s`, max 3 retries) and counted toward per-channel Circuit Breaker. |
| **Provider full outage** | `ChannelCircuitBreaker` trips `OPEN` after 5 consecutive failures, halting requests for 15s and gracefully deferring jobs without exhausting worker threads or failing jobs prematurely. |
| **Worker crashes mid-processing** | Job never receives `SENT` in `notification_jobs`. On recovery/requeue, atomic claim + `provider_notification_logs` unique constraint prevents duplicate provider execution. |
| **Huge CSV upload (OOM risk)** | Row-by-row streaming + bounded 500-row JPA batch flush/clear prevents heap exhaustion. |
| **Tenant over quota / duplicate campaign** | `RuleEngine` enforces Credit Check (`REJECT` -> HTTP 422) and 5-minute Deduplication (`DISCARD` -> HTTP 422) before processing. |
| **Opted-out or Quiet-Hours recipient** | Global Suppression marks job `SKIPPED`; DND (10pm–8am local time unless `transactional=true`) marks job `DELAYED` until 08:00 local time. |

---

## 4. Known Limitations
1. **Single-Node Rate Limiter & Partition Queues**: `TokenBucketRateLimiter` and `PartitionedWorkerPool` live in JVM memory. Running multiple backend replicas requires replacing them with Redis (Lua Token Bucket) + Kafka/RabbitMQ.
2. **Polling Latency**: Outbox and retry/DND schedulers poll MySQL every 500ms / 2000ms, adding minor sub-second to 2-second latency.
3. **Automated Tests Use H2 (MySQL Mode)**: Because Docker is not installed in the local assessment environment, Maven integration tests run against H2 `MODE=MySQL` with Flyway migrations, while local runtime connects directly to MySQL 8 (`MySQL80`).
4. **No User Login / RBAC**: Tenant selection is passed explicitly via `tenantId` for operational testing rather than extracted from a JWT token.

---

## 5. What Would Change in Production
1. **Distributed Broker & Outbox CDC**: Replace `OutboxAndRetryScheduler` + in-memory `ArrayBlockingQueue` with **Debezium CDC -> Apache Kafka** partitioned by `tenantId`, eliminating DB polling overhead.
2. **Distributed Rate Limiting**: Move `TokenBucketRateLimiter` to **Redis** (Bucket4j-Redis or atomic Lua script) so 100 req/min/channel is strictly enforced across all Kubernetes pods.
3. **Database Scaling & Archival**: Partition `notification_jobs` and `delivery_attempts` by month/tenant, add MySQL read replicas for `GET /campaigns` analytics, and archive records older than 90 days to object storage (S3/Parquet).
4. **Authentication & Tenant Authorization**: Enforce OAuth2/JWT at the API Gateway so `tenantId` is derived from signed claims, preventing cross-tenant spoofing.
5. **Observability**: Export Micrometer/Prometheus metrics (`campaign.delivery.latency`, `provider.circuit.state`, `queue.backlog`) to Grafana + OpenTelemetry distributed tracing.

---

## 6. AI Assistance Disclosure
In accordance with the assessment guidelines:
- **AI-assisted parts**: AI tooling (Antigravity coding assistant) was used to accelerate scaffolding of the Spring Boot project structure, React TypeScript Tailwind UI components, React Native Expo mobile views, Flyway SQL DDL, unit/integration test cases, and documentation drafts.
- **Human review & verification**: All architectural decisions (DDD package layout, atomic claim + provider-log idempotency, non-blocking token-bucket deferral, streaming CSV batch flush/clear, MySQL Workbench setup, and test/build verification) were reviewed, validated, and run locally by the candidate.
