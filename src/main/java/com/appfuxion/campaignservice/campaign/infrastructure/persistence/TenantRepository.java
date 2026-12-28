package com.appfuxion.campaignservice.campaign.infrastructure.persistence;

import com.appfuxion.campaignservice.campaign.domain.Tenant;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TenantRepository extends JpaRepository<Tenant, String> {
}
