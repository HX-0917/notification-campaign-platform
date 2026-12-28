package com.appfuxion.campaignservice.provider.infrastructure;

import com.appfuxion.campaignservice.provider.domain.ProviderNotificationLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ProviderNotificationLogRepository extends JpaRepository<ProviderNotificationLog, String> {
    boolean existsByNotificationJobId(String notificationJobId);
    List<ProviderNotificationLog> findTop50ByCampaignIdOrderByLoggedAtDesc(String campaignId);
}
