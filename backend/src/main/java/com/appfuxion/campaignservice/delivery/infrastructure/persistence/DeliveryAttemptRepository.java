package com.appfuxion.campaignservice.delivery.infrastructure.persistence;

import com.appfuxion.campaignservice.delivery.domain.DeliveryAttempt;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DeliveryAttemptRepository extends JpaRepository<DeliveryAttempt, String> {
    List<DeliveryAttempt> findByCampaignIdOrderByAttemptedAtAsc(String campaignId);
    List<DeliveryAttempt> findTop100ByCampaignIdOrderByAttemptedAtDesc(String campaignId);
}
