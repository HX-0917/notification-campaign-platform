# Getting Started — Campaign Service (Multi-Tenant Notification & Campaign Platform)

## Reference Documentation
* [Official Apache Maven documentation](https://maven.apache.org/guides/index.html)
* [Spring Boot Reference Guide](https://docs.spring.io/spring-boot/3.4.3/reference/index.html)
* [Spring Web](https://docs.spring.io/spring-boot/3.4.3/reference/web/servlet.html)
* [Spring Data JPA](https://docs.spring.io/spring-boot/3.4.3/reference/data/sql.html#data.sql.jpa-and-spring-data)
* [Flyway Database Migrations](https://docs.spring.io/spring-boot/3.4.3/reference/howto/data-initialization.html#howto.data-initialization.migration-tool.flyway)

## Quick Local Commands
* Run Spring Boot API: `.\mvnw.cmd spring-boot:run` (or Run `CampaignServiceApplication` in IntelliJ IDEA)
* Run Tests: `.\mvnw.cmd test`
* React Ops Dashboard: `cd frontend && npm run dev` (`http://localhost:5173`)
* Mobile Monitor (Expo): `cd mobile && npx expo start`

## Database (MySQL Workbench)
* Host: `127.0.0.1` | Port: `3306` | User: `root` | Schema: **`campaign_service`**
* Local password is stored in `src/main/resources/application-local.properties` (gitignored).
* Flyway automatically runs `V1__init.sql`, `V2__seed_data.sql`, and `V3__demo_campaign_seed.sql` on startup.
