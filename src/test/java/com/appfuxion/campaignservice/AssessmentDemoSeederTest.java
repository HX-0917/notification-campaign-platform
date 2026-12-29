package com.appfuxion.campaignservice;

import com.appfuxion.campaignservice.campaign.application.CampaignService;
import com.appfuxion.campaignservice.demo.AssessmentDemoSeeder;
import com.appfuxion.campaignservice.shared.domain.Channel;
import com.appfuxion.campaignservice.provider.application.SimulatedProviderService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;

import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {
        "app.demo-seed.enabled=true",
        "spring.datasource.url=jdbc:h2:mem:assessment_seed_test;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1"
})
@ActiveProfiles("test")
class AssessmentDemoSeederTest {
    @Autowired private AssessmentDemoSeeder seeder;
    @Autowired private CampaignService service;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private SimulatedProviderService provider;

    @Test
    void seedsRepresentativeScenariosWithoutDuplicatingThem() throws Exception {
        assertEquals(7, count("SELECT COUNT(*) FROM campaigns WHERE tenant_id LIKE 'assessment-demo-%'"));
        assertEquals(5, count("SELECT COUNT(*) FROM tenants WHERE id LIKE 'assessment-demo-%'"));
        var failure = provider.send(Channel.EMAIL, new SimulatedProviderService.ProviderSendRequest(
                AssessmentDemoSeeder.FAILURE, "demo", null, "demo@example.com", "Demo"));
        assertFalse(failure.success());
        assertEquals(503, failure.statusCode());
        assertEquals(1, count("SELECT COUNT(*) FROM campaigns WHERE tenant_id = 'assessment-demo-commerce' AND status = 'SCHEDULED'"));
        assertTrue(count("SELECT COUNT(*) FROM notification_jobs WHERE tenant_id LIKE 'assessment-demo-%' AND status = 'SKIPPED'") >= 2);
        assertTrue(count("SELECT COUNT(*) FROM notification_jobs WHERE tenant_id = 'assessment-demo-airline' AND status = 'DELAYED'") >= 1);
        assertEquals(3, count("SELECT COUNT(DISTINCT channel) FROM campaigns WHERE tenant_id LIKE 'assessment-demo-%'"));

        seeder.run(null);
        assertEquals(7, count("SELECT COUNT(*) FROM campaigns WHERE tenant_id LIKE 'assessment-demo-%'"));
        assertEquals(2, count("SELECT COUNT(*) FROM suppression_list WHERE tenant_id LIKE 'assessment-demo-%'"));

        MockMultipartFile csv = new MockMultipartFile("file", "recipients.csv", "text/csv",
                "recipientId,email,phone\nextra,extra@example.com,+60123456789\n".getBytes(StandardCharsets.UTF_8));
        IllegalStateException error = assertThrows(IllegalStateException.class, () ->
                service.createCampaign(new CampaignService.CreateCampaignCommand(
                        "assessment-demo-quota", "Quota rejection example", Channel.EMAIL,
                        "Another allocation", null, true), csv));
        assertTrue(error.getMessage().contains("Credit Check"));
    }

    private int count(String sql) {
        Integer result = jdbc.queryForObject(sql, Integer.class);
        return result == null ? 0 : result;
    }
}
