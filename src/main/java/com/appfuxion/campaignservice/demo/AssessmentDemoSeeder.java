package com.appfuxion.campaignservice.demo;

import com.appfuxion.campaignservice.campaign.application.CampaignService;
import com.appfuxion.campaignservice.campaign.domain.Tenant;
import com.appfuxion.campaignservice.campaign.infrastructure.persistence.CampaignRepository;
import com.appfuxion.campaignservice.campaign.infrastructure.persistence.TenantRepository;
import com.appfuxion.campaignservice.shared.domain.Channel;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;

/**
 * Opt-in assessment data. Campaigns go through the normal ingestion and worker
 * pipeline so their counters, jobs and outcomes reflect actual processing.
 */
@Component
@ConditionalOnProperty(name = "app.demo-seed.enabled", havingValue = "true")
public class AssessmentDemoSeeder implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(AssessmentDemoSeeder.class);
    private static final String BANK = "assessment-demo-bank";
    private static final String AIR = "assessment-demo-airline";
    private static final String SHOP = "assessment-demo-commerce";
    private static final String QUOTA = "assessment-demo-quota";
    public static final String FAILURE = "assessment-demo-provider-failure";

    private final TenantRepository tenants;
    private final CampaignRepository campaigns;
    private final CampaignService service;
    private final JdbcTemplate jdbc;

    public AssessmentDemoSeeder(TenantRepository tenants, CampaignRepository campaigns,
                                CampaignService service, JdbcTemplate jdbc) {
        this.tenants = tenants;
        this.campaigns = campaigns;
        this.service = service;
        this.jdbc = jdbc;
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        ensureTenant(BANK, "[Demo] Banking Operations", "ENTERPRISE", 100, 10000);
        ensureTenant(AIR, "[Demo] Airline Operations", "GROWTH", 50, 5000);
        ensureTenant(SHOP, "[Demo] Commerce Operations", "GROWTH", 50, 5000);
        ensureTenant(QUOTA, "[Demo] Quota Exhausted", "STARTER", 1, 2);
        ensureTenant(FAILURE, "[Demo] Provider Failure", "STARTER", 10, 100);
        ensureSuppression(BANK, "demo-bank-optout", Channel.EMAIL);
        ensureSuppression(AIR, "demo-air-optout", Channel.SMS);

        // Use a valid fixed offset that is currently within quiet hours.
        int utcHour = ZonedDateTime.now(ZoneOffset.UTC).getHour();
        int offset = 1 - utcHour;
        if (offset < -12) offset += 24;
        String quietZone = ZoneOffset.ofHours(offset).getId();

        createOnce(BANK, "Bank welcome", Channel.EMAIL,
                "Welcome {{recipientId}} to digital banking.", true, null,
                csv("demo-bank", 8, "demo-bank-optout", "Asia/Kuala_Lumpur"));
        createOnce(AIR, "Flight promotion quiet hours", Channel.SMS,
                "Flight offers are ready for {{recipientId}}.", false, null,
                csv("demo-air", 5, "demo-air-optout", quietZone));
        createOnce(AIR, "Transactional flight update", Channel.SMS,
                "Your flight update is ready, {{recipientId}}.", true, null,
                csv("demo-flight", 4, "", "Asia/Kuala_Lumpur"));
        createOnce(SHOP, "Scheduled order reminder", Channel.PUSH,
                "Order reminder for {{recipientId}}.", true, Instant.now().plus(2, ChronoUnit.DAYS),
                csv("demo-order", 5, "", "Asia/Kuala_Lumpur"));
        createOnce(SHOP, "Commerce push delivery", Channel.PUSH,
                "Your offers are ready, {{recipientId}}.", true, null,
                csv("demo-shop", 12, "", "Asia/Kuala_Lumpur"));
        createOnce(QUOTA, "Final quota allocation", Channel.EMAIL,
                "Your demo allocation is complete, {{recipientId}}.", true, null,
                csv("demo-quota", 2, "", "Asia/Kuala_Lumpur"));
        createOnce(FAILURE, "Provider timeout and retry exhaustion", Channel.EMAIL,
                "Demo provider failure for {{recipientId}}.", true, null,
                csv("demo-failure", 2, "", "Asia/Kuala_Lumpur"));
        log.info("Assessment demo seed complete. Campaign outcomes are produced by the normal workers.");
    }

    private void ensureTenant(String id, String name, String tier, int campaignLimit, int messageLimit) {
        Tenant existing = tenants.findById(id).orElse(null);
        if (existing == null) {
            tenants.save(new Tenant(id, name, tier, campaignLimit, messageLimit));
        } else if (!name.equals(existing.getName())) {
            throw new IllegalStateException("Demo tenant ID already belongs to another tenant: " + id);
        }
    }

    private void ensureSuppression(String tenant, String recipient, Channel channel) {
        Integer count = jdbc.queryForObject(
                "SELECT COUNT(*) FROM suppression_list WHERE tenant_id = ? AND external_recipient_id = ? AND channel = ?",
                Integer.class, tenant, recipient, channel.name());
        if (count != null && count == 0) {
            jdbc.update("INSERT INTO suppression_list (id, tenant_id, external_recipient_id, channel, reason) VALUES (?, ?, ?, ?, ?)",
                    tenant + "-optout", tenant, recipient, channel.name(), "Demo recipient opted out");
        }
    }

    private void createOnce(String tenant, String scenario, Channel channel, String message,
                            boolean transactional, Instant scheduledAt, String csv) throws IOException {
        String name = "[Demo] " + scenario;
        if (campaigns.existsByTenantIdAndName(tenant, name)) return;
        service.createCampaign(new CampaignService.CreateCampaignCommand(
                tenant, name, channel, message, scheduledAt, transactional), new CsvFile(csv));
    }

    private static String csv(String prefix, int rows, String optedOutId, String timezone) {
        StringBuilder csv = new StringBuilder("recipientId,email,phone,timezone\n");
        for (int i = 1; i <= rows; i++) {
            String id = i == 1 && !optedOutId.isEmpty() ? optedOutId : prefix + "-" + i;
            csv.append(id).append(",recipient").append(i).append("@example.com,+6012345")
                    .append(String.format("%04d", i)).append(",").append(timezone).append("\n");
        }
        return csv.toString();
    }

    private static final class CsvFile implements MultipartFile {
        private final byte[] bytes;

        private CsvFile(String csv) {
            bytes = csv.getBytes(StandardCharsets.UTF_8);
        }

        @Override public String getName() { return "file"; }
        @Override public String getOriginalFilename() { return "assessment-demo.csv"; }
        @Override public String getContentType() { return "text/csv"; }
        @Override public boolean isEmpty() { return bytes.length == 0; }
        @Override public long getSize() { return bytes.length; }
        @Override public byte[] getBytes() { return bytes.clone(); }
        @Override public InputStream getInputStream() { return new ByteArrayInputStream(bytes); }
        @Override public void transferTo(File destination) throws IOException {
            Files.write(destination.toPath(), bytes);
        }
    }
}
