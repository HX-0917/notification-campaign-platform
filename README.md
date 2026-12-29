# Multi-Tenant Notification & Campaign Platform

Built for the **Appfuxion Take Home Assessment** (**Full-Stack Engineer Track: Parts 0, 1, 2, 3, 4, 5 + DevOps bonus**).

A production-style SaaS platform that enables banks, airlines, fintech, and e-commerce tenants to send large-scale notifications across **Email**, **SMS**, and **Push (simulated)** with multi-tenant isolation, streaming CSV ingestion, bounded back-pressure, strict per-channel rate limiting (`100 req/min`), idempotency guarantees, compliance rule enforcement, and real-time operational observability.

---

## Repository Structure

```text
notification-campaign-platform/
├── .mvn/ & mvnw / mvnw.cmd   # Maven Wrapper (IntelliJ IDEA root Spring Boot layout)
├── src/                      # Part 3 & 4: Java 17 + Spring Boot 3.4 + Flyway + MySQL 8
├── pom.xml                   # Root Maven build file
├── Dockerfile                # Backend container image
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
- **Java 17+** (tested with Java 17 / Java 21 / Java 23)
- **Maven 3.9+** (or IntelliJ IDEA bundled Maven)
- **MySQL 8.0** (running locally on `localhost:3306`, viewable via **MySQL Workbench**)
- **Node.js 22.13+** (22.x) or **24.3+** (24.x) and **npm** for Expo SDK 58
- **Python 3.10+** (optional, for Part 4 benchmark script)

---

## Quick Start (Local Development with IntelliJ IDEA & MySQL Workbench)

### 1. Configure & Start the Backend (Spring Boot + MySQL 8)
Flyway automatically creates the `campaign_service` schema, all 8 tables, and seed tenants (`tenant-maybank-01`, `tenant-airasia-02`, `tenant-grab-03`, `tenant-quota-exceeded`) on startup — **no manual SQL execution required**.

#### Option A: IntelliJ IDEA
1. Open `notification-campaign-platform` directly in **IntelliJ IDEA** (auto-detected as a Maven Spring Boot project via root `pom.xml`).
2. Create `src/main/resources/application-local.properties` (already gitignored) or set Run Configuration Environment Variable:
   ```text
   spring.datasource.password=your_mysql_root_password
   ```
   *(Or env var `DB_PASSWORD=your_mysql_root_password`; optional custom user/URL: `DB_USERNAME=root`, `DB_URL=jdbc:mysql://127.0.0.1:3306/campaign_service?createDatabaseIfNotExist=true&useSSL=false&serverTimezone=Asia/Kuala_Lumpur&allowPublicKeyRetrieval=true`)*
3. Click **Run** on `CampaignServiceApplication`. Backend starts on `http://localhost:8080`.

#### Option B: Terminal
```powershell
$env:DB_PASSWORD="your_mysql_root_password"
.\mvnw.cmd spring-boot:run
```

#### Inspecting Data in MySQL Workbench
Connect to `127.0.0.1:3306` (`root`) in **MySQL Workbench**, refresh schemas, and double-click `campaign_service`. You can query:
- `tenants` — multi-tenant plans & monthly quotas
- `campaigns` — campaign status (`SCHEDULED` / `RUNNING` / `COMPLETED` / `FAILED`) and live counts
- `recipients` & `notification_jobs` — tenant-scoped jobs with `idempotency_key` & `partition_key`
- `delivery_attempts` — every retry attempt, response code, and latency
- `provider_notification_logs` — simulated Email/SMS/Push delivery records written to DB with masked PII
- `outbox_events` — Transactional Outbox audit trail
- `suppression_list` — Global Suppression List entries

---

### 2. Web Operations Dashboard (Part 1 — React TypeScript)
The production React dashboard is **pre-built and bundled inside `src/main/resources/static/`**.
Simply start Spring Boot in IntelliJ IDEA and open **`http://localhost:8080/`** — no separate `npm run dev` command is needed!

*(Optional — only for live frontend hot-reload while editing `frontend/src/`:)*
```bash
cd frontend
npm install
npm run dev
```
Open **`http://localhost:5173`** (proxied to `http://localhost:8080`).
- Click **Create Campaign**, select a tenant, choose `EMAIL` / `SMS` / `PUSH`, click **Download Sample CSV**, preview rows, and launch!
- Watch live WebSocket/polling updates as campaigns transition from `RUNNING` to `COMPLETED`, and inspect delivery rate graphs, error breakdowns, retry queues, tenant quotas, compliance rules, and masked provider logs.

---

### 3. Start the Mobile Monitoring App (Part 2 — React Native Expo)

The mobile app uses **Expo SDK 58**. Use an Expo Go build that supports SDK 58.

Start the Spring Boot backend first using the instructions above. Open a second
terminal at the repository root. These relative commands work from any checkout
location.

```powershell
cd mobile
npm ci
npx expo start
```

If the terminal is already in `mobile`, skip `cd mobile`. The required Expo
packages are included in the lockfile. If Metro has a stale cache, restart with
`npx expo start -c`.

#### Connect to the backend

- **Physical phone** — Connect the phone and computer to the same Wi-Fi. If Expo
  is running, press `Ctrl+C` first. The example below uses `192.168.0.104`,
  as in the reported Metro address. On Windows, use `ipconfig` to confirm the
  computer's current Wi-Fi IPv4 address and replace it if it has changed.
  The backend must be reachable from the phone on port 8080.

  ```powershell
  $env:EXPO_PUBLIC_API_URL="http://192.168.0.104:8080"
  npx expo start
  ```

- **Android Studio emulator** — The default API URL is `http://10.0.2.2:8080`.
  Start the emulator first, then press `a` in Expo.
- **iOS simulator on macOS** — The default API URL is `http://localhost:8080`.
  Start the simulator, then press `i` in Expo.

Scan the QR code with an SDK-compatible **Expo Go** app on a physical phone.
`localhost` on a phone refers to the phone itself. If Expo reports that no
Android device is connected, use the QR code or start an emulator before pressing
`a`. Restart Expo after changing `EXPO_PUBLIC_API_URL`, then pull down to refresh
the campaign list. Clear the override in PowerShell with
`Remove-Item Env:EXPO_PUBLIC_API_URL` when returning to the emulator default.

Features include biometric access, pull-to-refresh campaign health, local failure
alerts, SQLite offline cache, and a push notification previewer.

---

## Running Automated Tests
```bash
mvn test
```
Runs unit tests (`TokenBucketRateLimiterTest`, `ResiliencyAndMaskingTest`, `StreamingCsvParserTest`, `RuleEngineTest`) and full Spring Boot integration test (`CampaignApiIntegrationTest` verifying Flyway migrations, streaming CSV ingestion, suppression skipping, async worker execution, idempotent DB logging, and quota rejection).

### Optional assessment demo data

Set `DEMO_SEED_ENABLED=true` when starting a local assessment database to create labelled demo tenants and campaigns through the normal processing pipeline. The seeder is off by default and does not reset existing data. See [Demo seeding](docs/DEMO_SEEDING.md) for PowerShell commands and scenarios.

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
