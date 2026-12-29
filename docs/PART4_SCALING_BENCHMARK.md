# Part 4 — High Throughput & 2 Million Recipient Scaling Strategy

## Verification scope

The CSV generator produced 2,000,000 rows (149.62 MiB) in 1.52 seconds on the
local development machine. This measures file generation only. End-to-end
ingestion and delivery at 2M recipients remain unmeasured. The benchmark client
buffers the multipart upload in memory, so use a suitable environment for large uploads.

## Scenario
A tenant launches a single campaign targeting **2,000,000 recipients**.

## 1. Implemented Strategy (Partitioned Processing + Bounded Back-Pressure)
1. **Streaming CSV Ingestion (`StreamingCsvParser` + JPA Batch Flush)**:
   - Reads the multipart `InputStream` line-by-line via `BufferedReader` in batches of 500 rows.
   - Calls `entityManager.flush(); entityManager.clear();` after every 500-row batch so Hibernate's first-level cache does not grow linearly with 2M objects (constant $O(500)$ heap memory).
2. **Partitioned Worker Thread Pool (`PartitionedWorkerPool`)**:
   - Routes jobs by `hash(tenantId + externalRecipientId) % partitions` across `N` independent `ArrayBlockingQueue` partitions (capacity `5,000` per partition) processed by dedicated Java 17 worker threads (`notification-partition-<n>`).
3. **Explicit Back-Pressure Handling**:
   - Bounded queues reject excess offers (`trySubmit(...) == false`) instead of exhausting JVM heap.
   - Unqueued jobs remain durably persisted in MySQL (`status = 'PENDING'`) and are paged in batches (`PageRequest.of(0, 200)`) by `OutboxAndRetryScheduler` as workers drain.
4. **Per-Channel Token Bucket Rate Limiting (`TokenBucketRateLimiter`)**:
   - Strictly caps outgoing calls at **100 requests/minute per channel** without blocking worker threads (`deferWithoutRetryIncrement` reschedules +1s).

---

## 2. Bottleneck Analysis (2,000,000 Recipients)

| Stage | Bottleneck | Math & Mitigation |
|---|---|---|
| **1. CSV Upload & Parsing** | Network I/O & single HTTP request timeout for a roughly 150 MiB generated CSV | The server parses in batches. In production, consider direct object storage uploads and asynchronous chunk ingestion. Server ingestion speed has not been measured at 2M rows. |
| **2. MySQL Batch Inserts** | 2,000,000 rows $\times$ 2 tables (`recipients`, `notification_jobs`) = 4M rows (~8,000 batches of 500) | Evaluate JDBC batch rewriting or bulk loading against measured database throughput before selecting an approach. |
| **3. Provider Rate Limit (Primary Bottleneck)** | **100 requests/min per channel** | At 100 req/min on one provider credential, 2,000,000 sends takes **20,000 minutes (~13.9 days)**! Scaling requires **multi-provider / multi-sender-pool sharding** (e.g., 50 SES/Twilio accounts = 5,000 req/min) and **priority lanes** (separate Kafka topic for OTP/transactional vs. bulk marketing). |
| **4. Retry Storms** | At a 20% failure rate, approximately 400,000 first attempts could fail | Exponential backoff (`5s -> 10s -> 20s`) delays retries; `ChannelCircuitBreaker` pauses traffic when a provider is down. Jitter is a proposed improvement. |

---

## 3. Running the Benchmark Script
Generate a full 2,000,000-row CSV locally (test streaming generator speed):
```bash
python scripts/load_test_2m.py --rows 2000000 --generate-only
```
Run end-to-end ingestion + worker drain test against the running Spring Boot server:
```bash
python scripts/load_test_2m.py --rows 5000 --channel EMAIL
```
