import React, { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import {
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  View
} from 'react-native';
import {
  computeHealthStatus,
  fetchActiveCampaigns,
  type MobileCampaignSummary
} from '../api/campaigns';
import {
  loadCampaignsFromOfflineCache,
  saveCampaignsToOfflineCache
} from '../storage/campaignCache';
import { useMobileStore } from '../store/useMobileStore';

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

  useEffect(() => {
    if (Platform.OS !== 'web') {
      Notifications.requestPermissionsAsync().catch(() => {});
    }
  }, []);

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
                ['Pending', totals.pending, '#4f46e5']
              ] as const).map(([label, value, color]) => (
                <View key={label} style={styles.statBox}>
                  <Text style={styles.statLabel}>{label}</Text>
                  <Text style={[styles.statValue, { color }]}>{value.toLocaleString()}</Text>
                </View>
              ))}
            </View>
            <Text style={styles.listTitle}>Active and recent campaigns</Text>
            <Text style={styles.subtitle}>Pull down to refresh. Select Push Previewer below to preview a notification.</Text>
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

          return (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={styles.campaignName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.tenantMeta}>
                    {item.tenantId} • {item.channel} • {item.status}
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
                  <Text style={[styles.statValue, { color: '#4f46e5' }]}>
                    {item.pendingCount}
                  </Text>
                </View>
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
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
  sectionTitle: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
  listTitle: { fontSize: 17, fontWeight: '700', color: '#0f172a', marginTop: 8 },
  subtitle: { fontSize: 13, color: '#64748b', lineHeight: 19 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0'
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12
  },
  campaignName: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  tenantMeta: { fontSize: 12, color: '#64748b', marginTop: 2 },
  healthBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  healthyBadge: { backgroundColor: '#dcfce7' },
  failureBadge: { backgroundColor: '#ffe4e6' },
  healthText: { fontSize: 11, fontWeight: '700' },
  healthyText: { color: '#15803d' },
  failureText: { color: '#be123c' },
  statsRow: { flexDirection: 'row', gap: 8 },
  statBox: {
    flex: 1,
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center'
  },
  statLabel: { fontSize: 11, color: '#64748b', fontWeight: '500' },
  statValue: { fontSize: 16, fontWeight: '700', marginTop: 2 },
  emptyBox: { padding: 36, alignItems: 'center' },
  emptyTitle: { fontSize: 15, fontWeight: '600', color: '#0f172a' },
  emptySubtitle: { fontSize: 12, color: '#64748b', textAlign: 'center', marginTop: 6 }
});
