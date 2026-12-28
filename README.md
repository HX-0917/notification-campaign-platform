# Multi-Tenant Notification & Campaign Platform

Built for the **Appfuxion Take Home Assessment** (**Full-Stack Engineer Track: Parts 0, 1, 2, 3, 4, 5 + DevOps bonus**).

A production-style SaaS platform that enables banks, airlines, fintech, and e-commerce tenants to send large-scale notifications across **Email**, **SMS**, and **Push (simulated)** with multi-tenant isolation, streaming CSV ingestion, bounded back-pressure, strict per-channel rate limiting (`100 req/min`), idempotency guarantees, compliance rule enforcement, and real-time operational observability.

---

## Repository Structure

```text
notification-campaign-platform/
├── backend/                  # Part 3 & 4: Java 21 + Spring Boot 3.4 + Flyway + MySQL 8
├── frontend/                 # Part 1: React 18 + TypeScript + Tailwind CSS + React Query + Zustand
├── mobile/                   # Part 2: React Native (Expo TypeScript) + SQLite + Biometric Lock
├── scripts/                  # Part 4: 2M-row streaming CSV generator & benchmark script
├── docs/                     # Part 4 & 5: Scaling benchmark + System Design (.md & .docx)
├── .github/workflows/ci.yml  # CI pipeline (backend tests, frontend build, mobile typecheck)
├── docker-compose.yml        # Full-stack containerized run option
├── ENGINEERING_NOTES.md      # Part 0: Architecture tradeoffs, scaling, failure scenarios & AI notes
└── README.md
```

---

## Prerequisites
- **Java 21+** (tested with Java 21 / Java 23)
- **Maven 3.9+** (or IntelliJ IDEA bundled Maven)
- **MySQL 8.0** (running locally on `localhost:3306`, viewable via **MySQL Workbench**)
- **Node.js 20+** & **npm**
- **Python 3.10+** (optional, for Part 4 benchmark script)

---

## Quick Start (Local Development with IntelliJ IDEA & MySQL Workbench)

### 1. Configure & Start the Backend (Spring Boot + MySQL 8)
Flyway automatically creates the `campaign_service` schema, all 8 tables, and seed tenants (`tenant-maybank-01`, `tenant-airasia-02`, `tenant-grab-03`, `tenant-quota-exceeded`) on startup — **no manual SQL execution required**.

#### Option A: IntelliJ IDEA
1. Open `notification-campaign-platform/backend` in **IntelliJ IDEA** (as a Maven project).
2. Edit Run Configuration for `CampaignServiceApplication` and add Environment Variable:
   ```text
   DB_PASSWORD=your_mysql_root_password
   ```
   *(Optional if you use a custom user/port: `DB_USERNAME=root`, `DB_URL=jdbc:mysql://localhost:3306/campaign_service?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC`)*
3. Click **Run**. Backend starts on `http://localhost:8080`.

#### Option B: Terminal
```powershell
cd backend
$env:DB_PASSWORD="your_mysql_root_password"
mvn spring-boot:run
```

#### Inspecting Data in MySQL Workbench
Connect to `localhost:3306` (`root`) in **MySQL Workbench**, refresh schemas, and double-click `campaign_service`. You can query:
- `tenants` — multi-tenant plans & monthly quotas
- `campaigns` — campaign status (`SCHEDULED` / `RUNNING` / `COMPLETED` / `FAILED`) and live counts
- `recipients` & `notification_jobs` — tenant-scoped jobs with `idempotency_key` & `partition_key`
- `delivery_attempts` — every retry attempt, response code, and latency
- `provider_notification_logs` — simulated Email/SMS/Push delivery records written to DB with masked PII
- `outbox_events` — Transactional Outbox audit trail
- `suppression_list` — Global Suppression List entries

---

### 2. Start the Web Operations Dashboard (Part 1 — React TypeScript)
```bash
cd frontend
npm install
npm run dev
```
Open **`http://localhost:5173`**.
- Click **Create Campaign**, select a tenant, choose `EMAIL` / `SMS` / `PUSH`, click **Download Sample CSV**, preview rows, and launch!
- Watch live WebSocket/polling updates as campaigns transition from `RUNNING` to `COMPLETED`, and inspect delivery rate graphs, error breakdowns, retry queues, and masked provider logs.

---

### 3. Start the Mobile Monitoring App (Part 2 — React Native Expo)
```bash
cd mobile
npm install
npx expo start
```
- Scan the QR code with **Expo Go** (or press `w` for web preview).
- Features: FaceID/TouchID Biometric Gate, Pull-to-Refresh Campaign Health (Green `HEALTHY` / Red `HIGH_FAILURE`), Local Failure Alert (`> 20%`), SQLite Offline Cache, and Push Notification Previewer across screen widths and collapsed/expanded states.

---

## Running Automated Tests
```bash
cd backend
mvn test
```
Runs unit tests (`TokenBucketRateLimiterTest`, `ResiliencyAndMaskingTest`, `StreamingCsvParserTest`, `RuleEngineTest`) and full Spring Boot integration test (`CampaignApiIntegrationTest` verifying Flyway migrations, streaming CSV ingestion, suppression skipping, async worker execution, idempotent DB logging, and quota rejection).

---

## Running the Part 4 Benchmark (2M Recipient Scaling)
```bash
# Generate a 2,000,000-row streaming CSV locally
python scripts/load_test_2m.py --rows 2000000 --generate-only

# End-to-end streaming upload + live worker drain test (5,000 rows)
python scripts/load_test_2m.py --rows 5000 --channel EMAIL
```

---

## Key API Endpoints
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/campaigns` | Multipart CSV upload + streaming ingestion; returns `202 Accepted` |
| `GET` | `/campaigns` | Paginated campaign list with search, tenant, channel, status filters |
| `GET` | `/campaigns/{id}` | Campaign detail metrics, delivery rate series, error breakdown, retry queue |
| `POST` | `/campaigns/{id}/retry-failures` | Re-enqueues failed jobs for idempotent retry (`202 Accepted`) |
| `GET` | `/tenants` | Lists seeded tenants and monthly credit quotas |
| `POST` | `/provider/email/send` | Simulated Email provider (50–200ms latency, ~20% failure, DB logging) |
| `POST` | `/provider/sms/send` | Simulated SMS provider |
| `POST` | `/provider/push/send` | Simulated Push provider |

---

## Documentation
- **[ENGINEERING_NOTES.md](ENGINEERING_NOTES.md)** — Architecture decisions, scaling, failure scenarios, limitations, production roadmap & AI disclosure (Part 0)
- **[docs/PART4_SCALING_BENCHMARK.md](docs/PART4_SCALING_BENCHMARK.md)** — 2M-recipient strategy & bottleneck math (Part 4)
- **[docs/SYSTEM_DESIGN.md](docs/SYSTEM_DESIGN.md)** & **[docs/System_Design_Document.docx](docs/System_Design_Document.docx)** — Full 10M/day System Design & Architecture Diagram (Part 5)
