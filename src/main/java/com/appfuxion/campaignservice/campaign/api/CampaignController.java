package com.appfuxion.campaignservice.campaign.api;

import com.appfuxion.campaignservice.campaign.application.CampaignQueryService;
import com.appfuxion.campaignservice.campaign.application.CampaignQueryService.CampaignDetailDto;
import com.appfuxion.campaignservice.campaign.application.CampaignQueryService.CampaignSummaryDto;
import com.appfuxion.campaignservice.campaign.application.CampaignService;
import com.appfuxion.campaignservice.campaign.application.CampaignService.CreateCampaignCommand;
import com.appfuxion.campaignservice.campaign.application.CampaignService.CreateCampaignResult;
import com.appfuxion.campaignservice.campaign.application.CampaignService.RetryCampaignResult;
import com.appfuxion.campaignservice.campaign.domain.CampaignStatus;
import com.appfuxion.campaignservice.campaign.domain.Tenant;
import com.appfuxion.campaignservice.rules.SuppressionEntry;
import com.appfuxion.campaignservice.rules.RuleEngine;
import com.appfuxion.campaignservice.shared.domain.Channel;
import org.springframework.data.domain.Page;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.Instant;
import java.util.List;

@RestController
public class CampaignController {

    private final CampaignService campaignService;
    private final CampaignQueryService queryService;
    private final RuleEngine ruleEngine;

    public CampaignController(CampaignService campaignService, CampaignQueryService queryService, RuleEngine ruleEngine) {
        this.campaignService = campaignService;
        this.queryService = queryService;
        this.ruleEngine = ruleEngine;
    }

    @PostMapping(value = "/campaigns", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<CreateCampaignResult> createCampaign(
            @RequestParam("tenantId") String tenantId,
            @RequestParam("name") String name,
            @RequestParam("channel") Channel channel,
            @RequestParam("messageTemplate") String messageTemplate,
            @RequestParam(value = "scheduledAt", required = false) String scheduledAt,
            @RequestParam(value = "transactional", defaultValue = "false") boolean transactional,
            @RequestPart("file") MultipartFile file) throws IOException {
        Instant scheduledInstant = (scheduledAt != null && !scheduledAt.isBlank())
                ? Instant.parse(scheduledAt.trim())
                : null;
        CreateCampaignResult result = campaignService.createCampaign(
                new CreateCampaignCommand(tenantId, name, channel, messageTemplate, scheduledInstant, transactional),
                file
        );
        return ResponseEntity.accepted().body(result);
    }

    @GetMapping("/campaigns")
    public ResponseEntity<Page<CampaignSummaryDto>> listCampaigns(
            @RequestParam(value = "tenantId", required = false) String tenantId,
            @RequestParam(value = "channel", required = false) Channel channel,
            @RequestParam(value = "status", required = false) CampaignStatus status,
            @RequestParam(value = "search", required = false) String search,
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "10") int size) {
        return ResponseEntity.ok(queryService.listCampaigns(tenantId, channel, status, search, page, size));
    }

    @GetMapping("/campaigns/{id}")
    public ResponseEntity<CampaignDetailDto> getCampaign(@PathVariable("id") String id) {
        return ResponseEntity.ok(queryService.getCampaignDetail(id));
    }

    @PostMapping("/campaigns/{id}/retry-failures")
    public ResponseEntity<RetryCampaignResult> retryFailures(@PathVariable("id") String id) {
        return ResponseEntity.accepted().body(campaignService.retryFailures(id));
    }

    @GetMapping("/tenants")
    public ResponseEntity<List<Tenant>> listTenants() {
        return ResponseEntity.ok(queryService.listTenants());
    }

    @GetMapping("/suppression-list")
    public ResponseEntity<List<SuppressionEntry>> listSuppressionEntries() {
        return ResponseEntity.ok(queryService.listSuppressionEntries());
    }

    @GetMapping("/policy-settings")
    public ResponseEntity<RuleEngine.PolicySettings> policySettings() {
        return ResponseEntity.ok(ruleEngine.policySettings());
    }
}
