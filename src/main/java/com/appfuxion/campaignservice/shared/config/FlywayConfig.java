package com.appfuxion.campaignservice.shared.config;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.autoconfigure.flyway.FlywayMigrationStrategy;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class FlywayConfig {

    /**
     * Development-only migration strategy that wipes the schema and re-runs all Flyway migrations
     * from scratch (similar to Laravel's "php artisan migrate:fresh").
     * NEVER enable app.flyway.clean-on-startup=true in production.
     */
    @Bean
    @ConditionalOnProperty(name = "app.flyway.clean-on-startup", havingValue = "true")
    public FlywayMigrationStrategy cleanMigrateStrategy() {
        return flyway -> {
            flyway.clean();
            flyway.migrate();
        };
    }
}
