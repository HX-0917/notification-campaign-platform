package com.appfuxion.campaignservice.delivery.infrastructure.persistence;

import com.appfuxion.campaignservice.delivery.domain.JobStatus;
import com.appfuxion.campaignservice.delivery.domain.NotificationJob;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

public interface NotificationJobRepository extends JpaRepository<NotificationJob, String> {

    List<NotificationJob> findByCampaignIdAndStatus(String campaignId, JobStatus status);

    @Query("""
            SELECT j FROM NotificationJob j, Campaign c
            WHERE c.id = j.campaignId
              AND c.status = com.appfuxion.campaignservice.campaign.domain.CampaignStatus.RUNNING
              AND (:campaignId IS NULL OR j.campaignId = :campaignId)
              AND j.status IN (
                com.appfuxion.campaignservice.delivery.domain.JobStatus.PENDING,
                com.appfuxion.campaignservice.delivery.domain.JobStatus.DELAYED
              )
              AND (j.nextRetryAt IS NULL OR j.nextRetryAt <= :now)
            ORDER BY j.createdAt ASC, j.id ASC
            """)
    List<NotificationJob> findDispatchable(
            @Param("campaignId") String campaignId,
            @Param("now") Instant now,
            Pageable pageable);

    @Modifying
    @Transactional
    @Query("""
            UPDATE NotificationJob j
            SET j.status = com.appfuxion.campaignservice.delivery.domain.JobStatus.PROCESSING,
                j.updatedAt = :now
            WHERE j.id = :jobId
              AND j.status IN (
                com.appfuxion.campaignservice.delivery.domain.JobStatus.PENDING,
                com.appfuxion.campaignservice.delivery.domain.JobStatus.DELAYED
              )
            """)
    int claimForProcessing(@Param("jobId") String jobId, @Param("now") Instant now);

    @Modifying
    @Transactional
    @Query("""
            UPDATE NotificationJob j
            SET j.status = com.appfuxion.campaignservice.delivery.domain.JobStatus.PENDING,
                j.nextRetryAt = :nextRetryAt,
                j.lastError = :reason,
                j.updatedAt = :now
            WHERE j.id = :jobId
            """)
    void deferWithoutRetryIncrement(
            @Param("jobId") String jobId,
            @Param("nextRetryAt") Instant nextRetryAt,
            @Param("reason") String reason,
            @Param("now") Instant now);

    @Modifying
    @Transactional
    @Query("""
            UPDATE NotificationJob j
            SET j.status = com.appfuxion.campaignservice.delivery.domain.JobStatus.PENDING,
                j.retryCount = 0,
                j.nextRetryAt = :now,
                j.lastError = NULL,
                j.updatedAt = :now
            WHERE j.campaignId = :campaignId
              AND j.status = com.appfuxion.campaignservice.delivery.domain.JobStatus.FAILED
            """)
    int resetFailedJobsForCampaign(@Param("campaignId") String campaignId, @Param("now") Instant now);

    long countByCampaignIdAndStatus(String campaignId, JobStatus status);

    long countByCampaignIdAndStatusIn(String campaignId, Collection<JobStatus> statuses);

    long countByCampaignIdAndStatusAndRetryCountGreaterThan(String campaignId, JobStatus status, int retryCount);

    List<NotificationJob> findTop50ByCampaignIdOrderByUpdatedAtDesc(String campaignId);
}
