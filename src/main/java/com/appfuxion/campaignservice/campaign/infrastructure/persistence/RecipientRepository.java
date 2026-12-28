package com.appfuxion.campaignservice.campaign.infrastructure.persistence;

import com.appfuxion.campaignservice.campaign.domain.Recipient;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RecipientRepository extends JpaRepository<Recipient, String> {
}
