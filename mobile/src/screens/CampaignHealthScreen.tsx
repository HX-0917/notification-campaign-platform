import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import {
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import {
  computeHealthStatus,
  fetchActiveCampaigns,
  fetchTenants,
  type MobileCampaignSummary
} from '../api/campaigns';
import {
  loadCampaignsFromOfflineCache,
  saveCampaignsToOfflineCache
} from '../storage/campaignCache';
import { TenantLogo } from '../components/TenantLogo';
import { useMobileStore } from '../store/useMobileStore';
import { CampaignDetailModal } from './CampaignDetailModal';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true
  })
});

export function CampaignHealthScreen() {
  const { isOfflineFallback, setOfflineFallback, alertedCampaignIds, markAlerted } =
    useMobileStore();
  const [selectedCampaign, setSelectedCampaign] = useState<MobileCampaignSummary | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web') {
      Notifications.requestPermissionsAsync().catch(() => {});
    }
  }, []);

  const { data: tenants = [] } = useQuery({
    queryKey: ['mobile-tenants'],
    queryFn: async () => {
      try {
        return await fetchTenants();
      } catch {
        return [];
      }
    },
    staleTime: 60000
  });

  const tenantNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const tenant of tenants) {
      map.set(tenant.id, tenant.name);
    }
    return map;
  }, [tenants]);

  const { data: campaigns = [], isLoading, isRefetching, refetch } = useQuery<MobileCampaignSummary[]>({
    queryKey: ['mobile-campaigns'],
    queryFn: async () => {
      try {
        const live = await fetchActiveCampaigns();
        setOfflineFallback(false);
        // A cache write failure should not hide a successful live response.
        await saveCampaignsToOfflineCache(live).catch(() => {});
        return live;
      } catch {
        setOfflineFallback(true);
        return loadCampaignsFromOfflineCache();
      }
    },
    refetchInterval: 5000
  });

  const totals = campaigns.reduce((sum, campaign) => ({
    sent: sum.sent + campaign.sentCount,
    failed: sum.failed + campaign.failedCount,
    pending: sum.pending + campaign.pendingCount
  }), { sent: 0, failed: 0, pending: 0 });

  useEffect(() => {
    campaigns.forEach((campaign) => {
      const { label, failureRatePct } = computeHealthStatus(campaign);
      if (label === 'HIGH_FAILURE' && !alertedCampaignIds.includes(campaign.id)) {
        markAlerted(campaign.id);
        if (Platform.OS !== 'web') {
          Notifications.scheduleNotificationAsync({
            content: {
              title: `High Failure Alert: ${campaign.name}`,
              body: `Tenant ${campaign.tenantId} failure rate reached ${failureRatePct}% (> 20% threshold).`
            },
            trigger: null
          }).catch(() => {});
        }
      }
    });
  }, [campaigns, alertedCampaignIds, markAlerted]);

  return (
    <View style={styles.container}>
      {isOfflineFallback && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineText}>
            Offline Mode — Showing cached campaigns from local SQLite store
          </Text>
        </View>
      )}

      <FlatList
        data={campaigns}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <Text style={styles.sectionTitle}>Campaign Health</Text>
            <Text style={styles.subtitle}>Delivery overview for {campaigns.length} active and recent campaigns</Text>
            <View style={styles.statsRow}>
              {([
                ['Sent', totals.sent, '#059669'],
                ['Failed', totals.failed, '#e11d48'],
                ['Pending', totals.pending, '#6c4cf6']
              ] as const).map(([label, value, color]) => (
                <View key={label} style={styles.statBox}>
                  <Text style={styles.statLabel}>{label}</Text>
                  <Text style={[styles.statValue, { color }]}>{value.toLocaleString()}</Text>
                </View>
              ))}
            </View>
            <Text style={styles.listTitle}>Active and recent campaigns</Text>
            <Text style={styles.subtitle}>
              Pull down to refresh or tap any campaign for detailed telemetry and recipient logs.
            </Text>
          </View>
        }
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={() => { void refetch(); }} />
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>{isLoading ? 'Loading campaigns…' : 'No campaigns synced yet'}</Text>
            <Text style={styles.emptySubtitle}>
              Pull down to refresh once the Spring Boot API is running on port 8080.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const { label, failureRatePct } = computeHealthStatus(item);
          const isHealthy = label === 'HEALTHY';
          const tenantName = tenantNameById.get(item.tenantId);
          const createdLabel = new Date(item.createdAt).toLocaleString();

          return (
            <TouchableOpacity
              style={styles.card}
              activeOpacity={0.75}
              onPress={() => setSelectedCampaign(item)}
            >
              <View style={styles.cardHeader}>
                <TenantLogo tenantId={item.tenantId} label={tenantName} size="sm" />
                <View style={{ flex: 1, paddingHorizontal: 10 }}>
                  <Text style={styles.campaignName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.tenantMeta} numberOfLines={1}>
                    {tenantName ? `${tenantName}` : item.tenantId} • {item.channel} • {item.status}
                  </Text>
                </View>

                <View
                  style={[
                    styles.healthBadge,
                    isHealthy ? styles.healthyBadge : styles.failureBadge
                  ]}
                >
                  <Text
                    style={[
                      styles.healthText,
                      isHealthy ? styles.healthyText : styles.failureText
                    ]}
                  >
                    {label} ({failureRatePct}%)
                  </Text>
                </View>
              </View>

              <View style={styles.statsRow}>
                <View style={styles.statBox}>
                  <Text style={styles.statLabel}>Sent</Text>
                  <Text style={[styles.statValue, { color: '#059669' }]}>
                    {item.sentCount}
                  </Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statLabel}>Failed</Text>
                  <Text style={[styles.statValue, { color: '#e11d48' }]}>
                    {item.failedCount}
                  </Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statLabel}>Pending</Text>
                  <Text style={[styles.statValue, { color: '#6c4cf6' }]}>
                    {item.pendingCount}
                  </Text>
                </View>
              </View>

              <View style={styles.cardFooter}>
                <Text style={styles.createdMeta} numberOfLines={1}>
                  Created: {createdLabel}
                </Text>
                <Text style={styles.detailsLink}>{'View details ›'}</Text>
              </View>
            </TouchableOpacity>
          );
        }}
      />

      <CampaignDetailModal
        campaign={selectedCampaign}
        tenantName={selectedCampaign ? tenantNameById.get(selectedCampaign.tenantId) : undefined}
        onClose={() => setSelectedCampaign(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f7f7fc' },
  offlineBanner: {
    backgroundColor: '#fef3c7',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#fde68a'
  },
  offlineText: { color: '#92400e', fontSize: 12, fontWeight: '600', textAlign: 'center' },
  listContent: { padding: 16, gap: 12 },
  listHeader: { gap: 8, marginBottom: 4 },
  sectionTitle: { fontSize: 22, fontWeight: '700', color: '#18213d' },
  listTitle: { fontSize: 17, fontWeight: '700', color: '#18213d', marginTop: 8 },
  subtitle: { fontSize: 13, color: '#667085', lineHeight: 19 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e1e2ef'
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12
  },
  campaignName: { fontSize: 15, fontWeight: '700', color: '#18213d' },
  tenantMeta: { fontSize: 12, color: '#667085', marginTop: 2 },
  healthBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  healthyBadge: { backgroundColor: '#dcfce7' },
  failureBadge: { backgroundColor: '#ffe4e6' },
  healthText: { fontSize: 11, fontWeight: '700' },
  healthyText: { color: '#15803d' },
  failureText: { color: '#be123c' },
  statsRow: { flexDirection: 'row', gap: 8 },
  statBox: {
    flex: 1,
    backgroundColor: '#f7f7fc',
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center'
  },
  statLabel: { fontSize: 11, color: '#667085', fontWeight: '500' },
  statValue: { fontSize: 16, fontWeight: '700', marginTop: 2 },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#ececf6',
    gap: 8
  },
  createdMeta: { flex: 1, fontSize: 11, color: '#667085' },
  detailsLink: { fontSize: 12, fontWeight: '700', color: '#6c4cf6' },
  emptyBox: { padding: 36, alignItems: 'center' },
  emptyTitle: { fontSize: 15, fontWeight: '600', color: '#18213d' },
  emptySubtitle: { fontSize: 12, color: '#667085', textAlign: 'center', marginTop: 6 }
});
