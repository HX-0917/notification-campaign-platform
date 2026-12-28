package com.appfuxion.campaignservice.campaign.application;

import com.appfuxion.campaignservice.campaign.application.StreamingCsvParser.CsvRecipientRow;
import com.appfuxion.campaignservice.campaign.domain.Campaign;
import com.appfuxion.campaignservice.campaign.domain.CampaignStatus;
import com.appfuxion.campaignservice.campaign.domain.OutboxEvent;
import com.appfuxion.campaignservice.campaign.domain.Recipient;
import com.appfuxion.campaignservice.campaign.domain.Tenant;
import com.appfuxion.campaignservice.campaign.infrastructure.persistence.CampaignRepository;
import com.appfuxion.campaignservice.campaign.infrastructure.persistence.OutboxEventRepository;
import com.appfuxion.campaignservice.campaign.infrastructure.persistence.RecipientRepository;
import com.appfuxion.campaignservice.campaign.infrastructure.persistence.TenantRepository;
import com.appfuxion.campaignservice.delivery.domain.JobStatus;
import com.appfuxion.campaignservice.delivery.domain.NotificationJob;
import com.appfuxion.campaignservice.delivery.infrastructure.persistence.NotificationJobRepository;
import com.appfuxion.campaignservice.rules.RuleAction;
import com.appfuxion.campaignservice.rules.RuleDecision;
import com.appfuxion.campaignservice.rules.RuleEngine;
import com.appfuxion.campaignservice.shared.api.ResourceNotFoundException;
import com.appfuxion.campaignservice.shared.domain.Channel;
import com.appfuxion.campaignservice.shared.domain.ValueObjects.TenantId;
import com.appfuxion.campaignservice.shared.logging.MdcContext;
import jakarta.persistence.EntityManager;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.concurrent.atomic.AtomicInteger;

@Service
public class CampaignService {

    private static final Logger log = LoggerFactory.getLogger(CampaignService.class);
    private static final int STREAM_BATCH_SIZE = 500;

    public record CreateCampaignCommand(
            String tenantId,
            String name,
            Channel channel,
            String messageTemplate,
            Instant scheduledAt,
            boolean transactional
    ) {}

    public record CreateCampaignResult(
            String campaignId,
            String tenantId,
            CampaignStatus status,
            int totalRecipients,
            int skippedByRules,
            int delayedByDnd
    ) {}

    public record RetryCampaignResult(
            String campaignId,
            int retriedJobsCount,
            String status
    ) {}

    private final TenantRepository tenantRepository;
    private final CampaignRepository campaignRepository;
    private final RecipientRepository recipientRepository;
    private final NotificationJobRepository jobRepository;
    private final OutboxEventRepository outboxRepository;
    private final StreamingCsvParser csvParser;
    private final RuleEngine ruleEngine;
    private final EntityManager entityManager;
    private final int maxRetries;
    private final int partitions;

    public CampaignService(
            TenantRepository tenantRepository,
            CampaignRepository campaignRepository,
            RecipientRepository recipientRepository,
            NotificationJobRepository jobRepository,
            OutboxEventRepository outboxRepository,
            StreamingCsvParser csvParser,
            RuleEngine ruleEngine,
            EntityManager entityManager,
            @Value("${app.worker.max-retries:3}") int maxRetries,
            @Value("${app.worker.partitions:4}") int partitions) {
        this.tenantRepository = tenantRepository;
        this.campaignRepository = campaignRepository;
        this.recipientRepository = recipientRepository;
        this.jobRepository = jobRepository;
        this.outboxRepository = outboxRepository;
        this.csvParser = csvParser;
        this.ruleEngine = ruleEngine;
        this.entityManager = entityManager;
        this.maxRetries = maxRetries;
        this.partitions = partitions;
    }

    @Transactional
    public CreateCampaignResult createCampaign(CreateCampaignCommand command, MultipartFile csvFile) throws IOException {
        if (csvFile == null || csvFile.isEmpty()) {
            throw new IllegalArgumentException("Recipient CSV file is required");
        }
        TenantId tenantId = new TenantId(command.tenantId());
        Tenant tenant = tenantRepository.findById(tenantId.value())
                .orElseThrow(() -> new ResourceNotFoundException("Unknown tenantId: " + tenantId.value()));

        Campaign campaign = Campaign.create(
                tenantId,
                command.name(),
                command.channel(),
                command.messageTemplate(),
                command.transactional(),
                command.scheduledAt()
        );

        RuleDecision campaignDecision = ruleEngine.evaluateCampaignRules(
                tenant, campaign.getChannel(), campaign.getMessageHash(), 1);
        if (campaignDecision.action() == RuleAction.REJECT || campaignDecision.action() == RuleAction.DISCARD) {
            throw new IllegalStateException(campaignDecision.ruleName() + ": " + campaignDecision.reason());
        }

        campaignRepository.save(campaign);
        Set<String> suppressedIds = ruleEngine.loadSuppressedRecipientIds(tenant.getId(), campaign.getChannel());

        AtomicInteger skippedCounter = new AtomicInteger();
        AtomicInteger delayedCounter = new AtomicInteger();

        int totalRecipients;
        try (MdcContext ignored = MdcContext.open(
                tenant.getId(), campaign.getId(), null, null, 0, campaign.getStatus().name());
             InputStream is = csvFile.getInputStream()) {

            totalRecipients = csvParser.parseInBatches(is, campaign.getChannel(), STREAM_BATCH_SIZE, rows -> {
                List<Recipient> recipientBatch = new ArrayList<>(rows.size());
                List<NotificationJob> jobBatch = new ArrayList<>(rows.size());

                for (CsvRecipientRow row : rows) {
                    Recipient recipient = new Recipient(
                            tenant.getId(),
                            campaign.getId(),
                            row.recipientId(),
                            row.email(),
                            row.phone(),
                            row.timezone()
                    );
                    recipientBatch.add(recipient);

                    RuleDecision decision = ruleEngine.evaluateRecipientRules(
                            suppressedIds,
                            row.recipientId(),
                            campaign.getChannel(),
                            campaign.isTransactional(),
                            row.timezone(),
                            campaign.getScheduledAt()
                    );

                    JobStatus initialStatus = JobStatus.PENDING;
                    Instant nextRetryAt = campaign.getScheduledAt();
                    String ruleReason = null;

                    if (decision.action() == RuleAction.SKIP) {
                        initialStatus = JobStatus.SKIPPED;
                        ruleReason = decision.reason();
                        skippedCounter.incrementAndGet();
                    } else if (decision.action() == RuleAction.DELAY) {
                        initialStatus = JobStatus.DELAYED;
                        nextRetryAt = decision.delayUntil();
                        ruleReason = decision.reason();
                        delayedCounter.incrementAndGet();
                    }

                    String destination = resolveDestination(campaign.getChannel(), row);
                    String rendered = renderTemplate(campaign.getMessageTemplate(), row);

                    jobBatch.add(NotificationJob.create(
                            tenant.getId(),
                            campaign.getId(),
                            recipient.getId(),
                            row.recipientId(),
                            campaign.getChannel(),
                            destination,
                            rendered,
                            maxRetries,
                            partitions,
                            initialStatus,
                            nextRetryAt,
                            ruleReason
                    ));
                }

                recipientRepository.saveAll(recipientBatch);
                jobRepository.saveAll(jobBatch);
                entityManager.flush();
                entityManager.clear();
            });

            if (!tenant.canLaunchCampaign(totalRecipients)) {
                throw new IllegalStateException("Credit Check: Tenant has exceeded monthly billing limit");
            }
            tenant.recordUsage(totalRecipients);
            tenantRepository.save(tenant);

            Campaign persistedCampaign = campaignRepository.findById(campaign.getId()).orElseThrow();
            persistedCampaign.attachInitialCounts(totalRecipients, skippedCounter.get(), delayedCounter.get());
            campaignRepository.save(persistedCampaign);

            outboxRepository.save(OutboxEvent.pending(
                    tenant.getId(),
                    "Campaign",
                    campaign.getId(),
                    "CampaignCreated",
                    "{\"campaignId\":\"" + campaign.getId() + "\",\"totalRecipients\":" + totalRecipients + "}"
            ));

            log.info("Campaign ingested via streaming CSV totalRecipients={} skipped={} delayed={}",
                    totalRecipients, skippedCounter.get(), delayedCounter.get());

            return new CreateCampaignResult(
                    persistedCampaign.getId(),
                    persistedCampaign.getTenantId(),
                    persistedCampaign.getStatus(),
                    totalRecipients,
                    skippedCounter.get(),
                    delayedCounter.get()
            );
        }
    }

    @Transactional
    public RetryCampaignResult retryFailures(String campaignId) {
        Campaign campaign = campaignRepository.findById(campaignId)
                .orElseThrow(() -> new ResourceNotFoundException("Campaign not found: " + campaignId));
        Instant now = Instant.now();
        int resetCount = jobRepository.resetFailedJobsForCampaign(campaignId, now);
        if (resetCount > 0) {
            campaignRepository.reopenFailedJobs(campaignId, resetCount, CampaignStatus.RUNNING, now);
            outboxRepository.save(OutboxEvent.pending(
                    campaign.getTenantId(),
                    "Campaign",
                    campaignId,
                    "CampaignRetryRequested",
                    "{\"campaignId\":\"" + campaignId + "\",\"retriedJobs\":" + resetCount + "}"
            ));
        }
        return new RetryCampaignResult(campaignId, resetCount, resetCount > 0 ? "RUNNING" : campaign.getStatus().name());
    }

    private String resolveDestination(Channel channel, CsvRecipientRow row) {
        return switch (channel) {
            case EMAIL -> row.email();
            case SMS -> row.phone();
            case PUSH -> row.recipientId();
        };
    }

    private String renderTemplate(String template, CsvRecipientRow row) {
        return template
                .replace("{{recipientId}}", row.recipientId())
                .replace("{{email}}", row.email() != null ? row.email() : "")
                .replace("{{phone}}", row.phone() != null ? row.phone() : "");
    }
}
