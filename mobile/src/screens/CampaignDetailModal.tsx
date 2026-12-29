import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  computeHealthStatus,
  fetchCampaignDetail,
  formatTenantHeader,
  renderPushTemplate,
  retryCampaignFailures,
  type MobileCampaignSummary,
  type MobileJobItem
} from '../api/campaigns';
import { TenantLogo } from '../components/TenantLogo';
import { useMobileStore } from '../store/useMobileStore';

interface CampaignDetailModalProps {
  campaign: MobileCampaignSummary | null;
  tenantName?: string;
  onClose: () => void;
}

function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString();
}

function jobStatusColors(status: string): { bg: string; text: string } {
  switch (status.toUpperCase()) {
    case 'SENT':
      return { bg: '#dcfce7', text: '#166534' };
    case 'FAILED':
      return { bg: '#ffe4e6', text: '#9f1239' };
    case 'SKIPPED':
      return { bg: '#fef3c7', text: '#92400e' };
    case 'DELAYED':
      return { bg: '#f3e8ff', text: '#6b21a8' };
    case 'PROCESSING':
      return { bg: '#e0e7ff', text: '#3730a3' };
    default:
      return { bg: '#f1f5f9', text: '#334155' };
  }
}

export function CampaignDetailModal({
  campaign,
  tenantName,
  onClose
}: CampaignDetailModalProps) {
  const queryClient = useQueryClient();
  const openPushPreview = useMobileStore((s) => s.openPushPreview);
  const isOfflineFallback = useMobileStore((s) => s.isOfflineFallback);
  const [retryFeedback, setRetryFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    setRetryFeedback(null);
  }, [campaign?.id]);

  const { data: detail, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ['mobile-campaign-detail', campaign?.id],
    queryFn: () => fetchCampaignDetail(campaign!.id),
    enabled: Boolean(campaign) && !isOfflineFallback,
    retry: false,
    refetchInterval: (query) => (query.state.status === 'error' ? false : 4000)
  });

  const retryMutation = useMutation({
    mutationFn: retryCampaignFailures,
    onSuccess: (res) => {
      setRetryFeedback({
        kind: 'success',
        text: `Re-enqueued ${res.retriedJobsCount} failed job(s). Status: ${res.status}.`
      });
      queryClient.invalidateQueries({ queryKey: ['mobile-campaigns'] });
      if (campaign) {
        queryClient.invalidateQueries({ queryKey: ['mobile-campaign-detail', campaign.id] });
      }
    },
    onError: () => {
      setRetryFeedback({
        kind: 'error',
        text: 'Could not retry failed jobs. Please check API connectivity.'
      });
    }
  });

  if (!campaign) return null;

  const current = detail?.campaign ?? campaign;
  const { label: healthLabel, failureRatePct } = computeHealthStatus(current);
  const isHealthy = healthLabel === 'HEALTHY';
  const tenantLabel = formatTenantHeader(current.tenantId, tenantName);

  const firstJob = detail?.recentJobs?.[0];
  const sampleRecipientId = firstJob?.externalRecipientId || 'mb-acc-1041';
  const sampleRecipient = {
    recipientId: sampleRecipientId,
    email: firstJob?.maskedDestination && firstJob.maskedDestination.includes('@')
      ? firstJob.maskedDestination
      : 'nadia.azman@maybank-client.my',
    phone: firstJob?.maskedDestination && firstJob.maskedDestination.startsWith('+')
      ? firstJob.maskedDestination
      : '+60123451041'
  };

  const handleOpenPreview = (job?: MobileJobItem) => {
    const recipientId = job?.externalRecipientId || sampleRecipient.recipientId;
    const isEmail = job?.maskedDestination?.includes('@');
    const isPhone = job?.maskedDestination?.startsWith('+');
    openPushPreview({
      campaignId: current.id,
      tenantId: current.tenantId,
      tenantLabel,
      title: current.name,
      body: current.messageTemplate,
      recipientId,
      email: isEmail ? job!.maskedDestination : sampleRecipient.email,
      phone: isPhone ? job!.maskedDestination : sampleRecipient.phone
    });
    onClose();
  };

  const renderedMessage = renderPushTemplate(current.messageTemplate, sampleRecipient);
  const recentJobs = detail?.recentJobs?.slice(0, 10) ?? [];

  return (
    <Modal
      visible={Boolean(campaign)}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.safe} edges={['top', 'right', 'bottom', 'left']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.backBtn} activeOpacity={0.7}>
            <Text style={styles.backText}>{'‹ Back'}</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>
            Campaign Details
          </Text>
          <View style={[styles.healthPill, isHealthy ? styles.healthyBg : styles.failureBg]}>
            <Text style={[styles.healthPillText, isHealthy ? styles.healthyText : styles.failureText]}>
              {healthLabel === 'HEALTHY' ? 'OK' : 'ALERT'} {failureRatePct}%
            </Text>
          </View>
        </View>

        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          {(isError || isOfflineFallback) && (
            <View style={styles.offlineBanner}>
              <Text style={styles.offlineText}>
                Live telemetry unavailable (offline/cached view)
              </Text>
              <TouchableOpacity
                style={styles.bannerRetryBtn}
                disabled={isFetching}
                onPress={() => { void refetch(); }}
                activeOpacity={0.7}
              >
                <Text style={styles.bannerRetryText}>{isFetching ? 'Retrying…' : 'Retry'}</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Identity Card */}
          <View style={styles.card}>
            <View style={styles.identityHeader}>
              <TenantLogo tenantId={current.tenantId} label={tenantName} size="md" />
              <View style={{ flex: 1 }}>
                <Text style={styles.campaignName}>{current.name}</Text>
                <Text style={styles.tenantMeta}>
                  {tenantName ? `${tenantName} (${current.tenantId})` : current.tenantId}
                </Text>
              </View>
            </View>
            <Text style={styles.campaignId} selectable>
              ID: {current.id}
            </Text>

            <View style={styles.pillRow}>
              <View style={[styles.metaPill, styles.channelPill]}>
                <Text style={styles.channelPillText}>{current.channel}</Text>
              </View>
              <View style={[styles.metaPill, styles.statusPill]}>
                <Text style={styles.statusPillText}>{current.status}</Text>
              </View>
              {detail?.circuitBreakerState && (
                <View
                  style={[
                    styles.metaPill,
                    detail.circuitBreakerState === 'OPEN' ? styles.failureBg : styles.healthyBg
                  ]}
                >
                  <Text
                    style={[
                      styles.metaPillText,
                      detail.circuitBreakerState === 'OPEN' ? styles.failureText : styles.healthyText
                    ]}
                  >
                    CB: {detail.circuitBreakerState}
                  </Text>
                </View>
              )}
            </View>

            <Text style={styles.createdAt}>Created: {formatDateTime(current.createdAt)}</Text>
          </View>

          {/* Delivery Breakdown */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Delivery Breakdown</Text>
            <View style={styles.grid3}>
              {[
                { label: 'Total', value: current.totalRecipients, color: '#0f172a' },
                { label: 'Sent', value: current.sentCount, color: '#059669' },
                { label: 'Failed', value: current.failedCount, color: '#e11d48' },
                { label: 'Pending', value: current.pendingCount, color: '#4f46e5' },
                { label: 'Skipped', value: current.skippedCount ?? 0, color: '#b45309' },
                { label: 'Delayed', value: current.delayedCount ?? 0, color: '#7e22ce' }
              ].map((item) => (
                <View key={item.label} style={styles.statTile}>
                  <Text style={styles.statLabel}>{item.label}</Text>
                  <Text style={[styles.statValue, { color: item.color }]}>
                    {item.value.toLocaleString()}
                  </Text>
                </View>
              ))}
            </View>

            {current.failedCount > 0 && (
              <View style={styles.retrySection}>
                <TouchableOpacity
                  style={[styles.retryButton, retryMutation.isPending && styles.buttonDisabled]}
                  disabled={retryMutation.isPending}
                  onPress={() => retryMutation.mutate(current.id)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.retryButtonText}>
                    {retryMutation.isPending
                      ? 'Queueing Retry...'
                      : `Retry ${current.failedCount} Failed Job${current.failedCount === 1 ? '' : 's'}`}
                  </Text>
                </TouchableOpacity>
                {retryFeedback && (
                  <Text
                    style={[
                      styles.feedbackText,
                      retryFeedback.kind === 'success' ? styles.healthyText : styles.failureText
                    ]}
                  >
                    {retryFeedback.text}
                  </Text>
                )}
              </View>
            )}
          </View>

          {/* Operational Metrics */}
          {isLoading && !detail ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator size="small" color="#4f46e5" />
              <Text style={styles.loadingText}>Loading live telemetry...</Text>
            </View>
          ) : detail ? (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Operational Metrics</Text>
              <View style={styles.grid2}>
                <View style={styles.metricBox}>
                  <Text style={styles.statLabel}>Delivery Rate</Text>
                  <Text style={styles.metricValue}>{detail.deliveryRatePct.toFixed(1)}%</Text>
                </View>
                <View style={styles.metricBox}>
                  <Text style={styles.statLabel}>Throughput</Text>
                  <Text style={styles.metricValue}>
                    {detail.throughputPerMinute.toFixed(1)}
                    <Text style={styles.metricUnit}> msg/min</Text>
                  </Text>
                </View>
                <View style={styles.metricBox}>
                  <Text style={styles.statLabel}>Retry Queue</Text>
                  <Text style={styles.metricValue}>{detail.retryQueueSize}</Text>
                </View>
                <View style={styles.metricBox}>
                  <Text style={styles.statLabel}>Worker Backlog</Text>
                  <Text style={styles.metricValue}>{detail.activeQueueBacklog}</Text>
                </View>
              </View>
            </View>
          ) : null}

          {/* Message Template & Preview */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Message Template & Live Preview</Text>
            <View style={styles.previewBox}>
              <Text style={styles.previewCaption}>
                Rendered for recipientId: {sampleRecipient.recipientId}
              </Text>
              <Text style={styles.previewBody}>{renderedMessage}</Text>
            </View>
            <Text style={styles.rawTemplate} selectable>
              Template: {current.messageTemplate}
            </Text>
            <TouchableOpacity
              style={styles.previewCta}
              onPress={() => handleOpenPreview()}
              activeOpacity={0.8}
            >
              <Text style={styles.previewCtaText}>Preview in Push Previewer</Text>
            </TouchableOpacity>
          </View>

          {/* Error Breakdown */}
          {detail && detail.errorBreakdown.length > 0 && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Error Breakdown</Text>
              <View style={styles.stack}>
                {detail.errorBreakdown.map((err, idx) => (
                  <View key={`${err.error}-${idx}`} style={styles.errorRow}>
                    <Text style={styles.errorMessage}>{err.error}</Text>
                    <View style={styles.errorCountPill}>
                      <Text style={styles.errorCountText}>{err.count}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Recent Recipients / Jobs */}
          {detail && (
            <View style={styles.card}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>Recent Recipients / Jobs</Text>
                <Text style={styles.sectionHint}>Tap a row to preview</Text>
              </View>
              {recentJobs.length === 0 ? (
                <Text style={styles.emptyJobs}>No recipient jobs recorded yet.</Text>
              ) : (
                <View style={styles.stack}>
                  {recentJobs.map((job) => {
                    const colors = jobStatusColors(job.status);
                    return (
                      <TouchableOpacity
                        key={job.id}
                        style={styles.jobRow}
                        onPress={() => handleOpenPreview(job)}
                        activeOpacity={0.7}
                      >
                        <View style={styles.jobTopRow}>
                          <View style={{ flex: 1, paddingRight: 8 }}>
                            <Text style={styles.jobRecipientId} numberOfLines={1}>
                              {job.externalRecipientId}
                            </Text>
                            <Text style={styles.jobDestination} numberOfLines={1}>
                              {job.maskedDestination}
                            </Text>
                          </View>
                          <View style={[styles.jobStatusPill, { backgroundColor: colors.bg }]}>
                            <Text style={[styles.jobStatusText, { color: colors.text }]}>
                              {job.status}
                            </Text>
                          </View>
                        </View>
                        <View style={styles.jobMetaRow}>
                          <Text style={styles.jobMeta}>Retries: {job.retryCount}</Text>
                          {(job.ruleReason || job.lastError) && (
                            <Text style={styles.jobNote} numberOfLines={2}>
                              {job.ruleReason || job.lastError}
                            </Text>
                          )}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f7f7fc' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e1e2ef',
    gap: 8
  },
  backBtn: { paddingVertical: 4, paddingRight: 8 },
  backText: { fontSize: 16, fontWeight: '600', color: '#6c4cf6' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 15, fontWeight: '700', color: '#18213d' },
  healthPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  healthyBg: { backgroundColor: '#dcfce7' },
  failureBg: { backgroundColor: '#ffe4e6' },
  healthPillText: { fontSize: 11, fontWeight: '700' },
  healthyText: { color: '#15803d' },
  failureText: { color: '#be123c' },
  scroll: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 28 },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#fef3c7',
    borderWidth: 1,
    borderColor: '#fde68a',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12
  },
  offlineText: { flex: 1, color: '#92400e', fontSize: 12, fontWeight: '600' },
  bannerRetryBtn: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#f59e0b',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4
  },
  bannerRetryText: { color: '#b45309', fontSize: 11, fontWeight: '700' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e1e2ef',
    gap: 10
  },
  identityHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  campaignName: { fontSize: 17, fontWeight: '700', color: '#18213d' },
  campaignId: { fontSize: 11, color: '#667085', fontFamily: 'monospace' },
  tenantMeta: { fontSize: 12, fontWeight: '500', color: '#667085', marginTop: 2 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  metaPill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  metaPillText: { fontSize: 11, fontWeight: '700' },
  channelPill: { backgroundColor: '#e0f2fe' },
  channelPillText: { fontSize: 11, fontWeight: '700', color: '#0369a1' },
  statusPill: { backgroundColor: '#f0eff9' },
  statusPillText: { fontSize: 11, fontWeight: '700', color: '#5738d8' },
  createdAt: { fontSize: 12, color: '#667085' },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#18213d' },
  sectionHint: { fontSize: 11, fontWeight: '600', color: '#6c4cf6' },
  grid3: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statTile: {
    width: '31%',
    flexGrow: 1,
    backgroundColor: '#f7f7fc',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ececf6'
  },
  statLabel: { fontSize: 11, fontWeight: '500', color: '#667085' },
  statValue: { fontSize: 16, fontWeight: '700', marginTop: 2 },
  retrySection: { gap: 8, marginTop: 4 },
  retryButton: {
    backgroundColor: '#e11d48',
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center'
  },
  buttonDisabled: { opacity: 0.6 },
  retryButtonText: { color: '#ffffff', fontSize: 13, fontWeight: '700' },
  feedbackText: { fontSize: 12, fontWeight: '600', textAlign: 'center' },
  loadingCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#e1e2ef',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10
  },
  loadingText: { fontSize: 13, color: '#475569', fontWeight: '500' },
  grid2: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metricBox: {
    width: '47%',
    flexGrow: 1,
    backgroundColor: '#f7f7fc',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#ececf6'
  },
  metricValue: { fontSize: 18, fontWeight: '700', color: '#18213d', marginTop: 3 },
  metricUnit: { fontSize: 12, fontWeight: '500', color: '#667085' },
  previewBox: {
    backgroundColor: '#f0eff9',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#d9daeb',
    gap: 4
  },
  previewCaption: { fontSize: 11, fontWeight: '700', color: '#5738d8' },
  previewBody: { fontSize: 13, color: '#18213d', lineHeight: 19 },
  rawTemplate: { fontSize: 11, color: '#667085', fontFamily: 'monospace' },
  previewCta: {
    backgroundColor: '#6c4cf6',
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 2
  },
  previewCtaText: { color: '#ffffff', fontSize: 13, fontWeight: '700' },
  stack: { gap: 8 },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#fff1f2',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#ffe4e6'
  },
  errorMessage: { flex: 1, fontSize: 12, color: '#881337', fontWeight: '500' },
  errorCountPill: {
    backgroundColor: '#e11d48',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2
  },
  errorCountText: { fontSize: 11, fontWeight: '700', color: '#ffffff' },
  emptyJobs: { fontSize: 13, color: '#667085', paddingVertical: 6 },
  jobRow: {
    backgroundColor: '#f7f7fc',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e1e2ef',
    gap: 6
  },
  jobTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  jobRecipientId: { fontSize: 13, fontWeight: '700', color: '#18213d' },
  jobDestination: { fontSize: 11, color: '#667085', marginTop: 1 },
  jobStatusPill: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  jobStatusText: { fontSize: 10, fontWeight: '700' },
  jobMetaRow: { gap: 2 },
  jobMeta: { fontSize: 11, color: '#475569', fontWeight: '600' },
  jobNote: { fontSize: 11, color: '#667085' }
});
