package com.appfuxion.campaignservice.rules;

import com.appfuxion.campaignservice.shared.domain.Channel;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SuppressionRepository extends JpaRepository<SuppressionEntry, String> {
    Optional<SuppressionEntry> findByTenantIdAndExternalRecipientIdAndChannel(
            String tenantId, String externalRecipientId, Channel channel);

    List<SuppressionEntry> findByTenantIdAndChannel(String tenantId, Channel channel);
}
