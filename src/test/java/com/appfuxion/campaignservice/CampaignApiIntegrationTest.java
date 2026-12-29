package com.appfuxion.campaignservice;

import com.appfuxion.campaignservice.provider.infrastructure.ProviderNotificationLogRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.nio.charset.StandardCharsets;
import java.time.Instant;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CampaignApiIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private ProviderNotificationLogRepository providerLogRepository;

    @Autowired
    private JdbcTemplate jdbc;

    @Test
    void retriesFailedDeliveries() throws Exception {
        MockMultipartFile file = new MockMultipartFile(
                "file", "recipients.csv", "text/csv",
                "recipientId,email,phone\nretry-test-01,retry@example.com,+60123450004\n"
                        .getBytes(StandardCharsets.UTF_8));
        MvcResult result = mockMvc.perform(multipart("/campaigns")
                        .file(file)
                        .param("tenantId", "tenant-maybank-01")
                        .param("name", "Retry fixture")
                        .param("channel", "EMAIL")
                        .param("messageTemplate", "Retry fixture message")
                        .param("scheduledAt", Instant.now().plusSeconds(86400).toString()))
                .andExpect(status().isAccepted())
                .andReturn();
        String id = objectMapper.readTree(result.getResponse().getContentAsString())
                .get("campaignId").asText();
        jdbc.update("UPDATE notification_jobs SET status = 'FAILED' WHERE campaign_id = ?", id);
        jdbc.update("UPDATE campaigns SET status = 'FAILED', failed_count = 1 WHERE id = ?", id);

        mockMvc.perform(post("/campaigns/{id}/retry-failures", id))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.campaignId").value(id))
                .andExpect(jsonPath("$.retriedJobsCount").value(1))
                .andExpect(jsonPath("$.status").value("RUNNING"));
    }

    @Test
    void createsCampaignProcessesAsyncAndEnforcesSuppressionAndQuota() throws Exception {
        String csv = """
                recipientId,email,phone,timezone
                cust-optout-01,optout@example.com,+60123450001,Asia/Kuala_Lumpur
                cust-active-01,alice@example.com,+60123450002,Asia/Kuala_Lumpur
                cust-active-02,bob@example.com,+60123450003,Asia/Kuala_Lumpur
                """;
        MockMultipartFile file = new MockMultipartFile(
                "file", "recipients.csv", "text/csv", csv.getBytes(StandardCharsets.UTF_8));

        MvcResult createResult = mockMvc.perform(multipart("/campaigns")
                        .file(file)
                        .param("tenantId", "tenant-maybank-01")
                        .param("name", "Year End Security Alert")
                        .param("channel", "SMS")
                        .param("messageTemplate", "Hello {{recipientId}}, security check complete.")
                        .param("transactional", "true"))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.totalRecipients").value(3))
                .andExpect(jsonPath("$.skippedByRules").value(1))
                .andReturn();

        JsonNode created = objectMapper.readTree(createResult.getResponse().getContentAsString());
        String campaignId = created.get("campaignId").asText();

        // Wait up to 5 seconds for async virtual thread workers + outbox poller to finish
        String status = "";
        int sentCount = 0;
        for (int i = 0; i < 25; i++) {
            MvcResult detailRes = mockMvc.perform(get("/campaigns/" + campaignId))
                    .andExpect(status().isOk())
                    .andReturn();
            JsonNode detail = objectMapper.readTree(detailRes.getResponse().getContentAsString());
            status = detail.get("campaign").get("status").asText();
            sentCount = detail.get("campaign").get("sentCount").asInt();
            if ("COMPLETED".equals(status)) {
                break;
            }
            Thread.sleep(200);
        }

        assertEquals("COMPLETED", status);
        assertEquals(2, sentCount);
        assertEquals(2, providerLogRepository.findTop50ByCampaignIdOrderByLoggedAtDesc(campaignId).size());

        // Verify list endpoint with search filter
        mockMvc.perform(get("/campaigns").param("search", "Security Alert"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].id").value(campaignId));

        mockMvc.perform(get("/campaigns").param("status", "COMPLETED").param("size", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].status").value("COMPLETED"))
                .andExpect(jsonPath("$.last").exists());

        mockMvc.perform(post("/campaigns/{id}/retry-failures", campaignId))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.campaignId").value(campaignId))
                .andExpect(jsonPath("$.retriedJobsCount").value(0));

        // Verify quota exceeded tenant is rejected with 422
        MockMultipartFile quotaFile = new MockMultipartFile(
                "file", "q.csv", "text/csv",
                "recipientId,email,phone\nc1,c1@test.com,+6011111111\n".getBytes(StandardCharsets.UTF_8));
        mockMvc.perform(multipart("/campaigns")
                        .file(quotaFile)
                        .param("tenantId", "tenant-quota-exceeded")
                        .param("name", "Blocked Campaign")
                        .param("channel", "EMAIL")
                        .param("messageTemplate", "Hello"))
                .andExpect(status().isUnprocessableEntity());
    }
}
