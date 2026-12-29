# AppFuxion assessment review

## Scope

This review uses the repository README, engineering notes, design documents, UI reference pack and the supplied Appfuxion Take Home Assessment v1 PDF. The PDF defines tracks and requirements, but does not provide a scoring rubric. Full-stack requires Parts 0, 1, 3, 4 and 5, with Part 2 recommended. Part 6 is additional value for this track.

## Repository mapping

| Part | Repository evidence | Verification and remaining work |
| --- | --- | --- |
| 0 | `ENGINEERING_NOTES.md` describes architecture, tradeoffs, scaling and failure scenarios. | Documentation exists. Compare it with the original brief and distinguish implemented behavior from proposed production changes. |
| 1 | `frontend/` provides the React dashboard, campaign directory, tenant quotas, policy views and campaign creation. | TypeScript and production build passed. The reference layout was adapted to real API data. Browser testing across screen sizes remains useful. |
| 2 | `mobile/` contains the Expo monitoring application. | Mobile TypeScript check passed. Device behavior, offline recovery and notification display were not verified on a device. |
| 3 | `src/` contains the Spring Boot service, persistence migrations, campaign processing and delivery components. | Campaign API integration test and selected CSV, rule and rate-limiter tests passed. Integration uses the test database. MySQL deployment behavior was not verified here. |
| 4 | `scripts/load_test_2m.py` and `docs/PART4_SCALING_BENCHMARK.md` describe the large-input benchmark. | The benchmark was not rerun at two million rows. Documented estimates should not be presented as measured results without a recorded run. |
| 5 | `docs/SYSTEM_DESIGN.md` and `docs/System_Design_Document.docx` contain the system design. | Design artifacts exist. Proposed distributed infrastructure is design scope and is not verified as deployed. |
| 6 | `Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml` and the CI workflow provide the delivery setup. The repository is public. The README, engineering notes and Word system design document are present. | CI now includes a compose build and HTTP smoke check. Docker was unavailable locally, so a successful CI run is needed to verify the container deployment. |

## Checks run

- `frontend`: `npm run lint` and `npm run build`
- `mobile`: `npm run typecheck`
- Maven tests for `StreamingCsvParserTest`, `RuleEngineTest` and `TokenBucketRateLimiterTest`
- Maven test for `CampaignApiIntegrationTest`

## UI data and limits

- Dashboard summary values other than the total campaign count use the latest 50 campaigns and are labeled accordingly.
- The activity chart groups current sent and failed counts by campaign creation date. It does not represent delivery events occurring on each date.
- Tenant quota values, campaign status, suppression records and delivery details come from the existing endpoints.
- Policy descriptions are informational. No policy editing controls were added.
- Large CSV previews check a bounded sample. The server validates the complete upload.

## Open verification

- Obtain the original assessment brief and compare each requirement with the implementation.
- Exercise the web workflows against the running service, including scheduled campaigns, rejected uploads and live updates.
- Run the mobile application on a device and verify offline and refresh behavior.
- Record a representative benchmark and validate the container deployment if required by the rubric.
