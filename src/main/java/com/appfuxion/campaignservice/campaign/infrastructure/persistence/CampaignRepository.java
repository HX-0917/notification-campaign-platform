package com.appfuxion.campaignservice.campaign.infrastructure.persistence;

import com.appfuxion.campaignservice.campaign.domain.Campaign;
import com.appfuxion.campaignservice.campaign.domain.CampaignStatus;
import com.appfuxion.campaignservice.shared.domain.Channel;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface CampaignRepository extends JpaRepository<Campaign, String> {

    @Query("""
            SELECT c FROM Campaign c
            WHERE (:tenantId IS NULL OR :tenantId = '' OR c.tenantId = :tenantId)
              AND (:channel IS NULL OR c.channel = :channel)
              AND (:status IS NULL OR c.status = :status)
              AND (:search IS NULL OR :search = ''
                   OR LOWER(c.name) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(c.id) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(c.tenantId) LIKE LOWER(CONCAT('%', :search, '%')))
            """)
    Page<Campaign> searchCampaigns(
            @Param("tenantId") String tenantId,
            @Param("channel") Channel channel,
            @Param("status") CampaignStatus status,
            @Param("search") String search,
            Pageable pageable);

    Optional<Campaign> findByIdAndTenantId(String id, String tenantId);

    boolean existsByTenantIdAndName(String tenantId, String name);

    boolean existsByTenantIdAndChannelAndMessageHashAndCreatedAtAfter(
            String tenantId, Channel channel, String messageHash, Instant after);

    List<Campaign> findByStatusAndScheduledAtLessThanEqual(CampaignStatus status, Instant now);

    @Modifying
    @Transactional
    @Query("UPDATE Campaign c SET c.sentCount = c.sentCount + 1, c.updatedAt = :now WHERE c.id = :campaignId")
    void incrementSentCount(@Param("campaignId") String campaignId, @Param("now") Instant now);

    @Modifying
    @Transactional
    @Query("UPDATE Campaign c SET c.failedCount = c.failedCount + 1, c.updatedAt = :now WHERE c.id = :campaignId")
    void incrementFailedCount(@Param("campaignId") String campaignId, @Param("now") Instant now);

    @Modifying
    @Transactional
    @Query("UPDATE Campaign c SET c.failedCount = CASE WHEN c.failedCount > :delta THEN c.failedCount - :delta ELSE 0 END, c.status = :status, c.updatedAt = :now WHERE c.id = :campaignId")
    void reopenFailedJobs(@Param("campaignId") String campaignId, @Param("delta") int delta, @Param("status") CampaignStatus status, @Param("now") Instant now);

    @Modifying
    @Transactional
    @Query("UPDATE Campaign c SET c.status = :status, c.updatedAt = :now WHERE c.id = :campaignId")
    void updateStatus(@Param("campaignId") String campaignId, @Param("status") CampaignStatus status, @Param("now") Instant now);
}
