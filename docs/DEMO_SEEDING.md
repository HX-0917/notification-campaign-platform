# Assessment demo seeding

The optional seeder creates four clearly labelled demo tenants and six campaigns through the normal campaign ingestion service. It is disabled by default. Existing tenant records and campaigns are left in place.

## Run locally

Use a dedicated local assessment database. Set the database connection variables as described in the README, then start the backend from PowerShell.

```powershell
$env:DEMO_SEED_ENABLED = "true"
.\mvnw.cmd spring-boot:run
```

After startup, open `http://localhost:8080`. Search for `[Demo]` in Campaigns or open Tenants & Quotas. To disable seeding on later starts, remove the environment variable.

```powershell
Remove-Item Env:DEMO_SEED_ENABLED
```

## Scenarios

| Scenario | What to inspect |
| --- | --- |
| Bank welcome | Email delivery, one opted-out recipient marked skipped, and delivery attempts |
| Flight promotion | SMS quiet-hour delays and an opted-out recipient |
| Transactional flight update | SMS delivery with quiet-hour bypass |
| Scheduled order reminder | Future scheduled push campaign |
| Commerce push delivery | Push jobs, live progress, and provider results |
| Final quota allocation | A tenant at its campaign and message limits |

The provider simulator determines delivery outcomes and retries. A particular failure or retry is not guaranteed on every run. The quiet-hour example uses a valid fixed offset that is in quiet hours at seeding time. Scheduled campaigns become due after two days.

Re-running the seeder skips campaigns with the same demo tenant and name. It does not reset quotas, overwrite existing campaigns or delete data. Run it on one application instance at a time. To explore fresh results, use a new local database.

The seed demonstrates data-driven workflows. Architecture, scaling, mobile behavior and delivery practices still require their own tests and documentation.
