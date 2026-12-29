import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Image,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View
} from 'react-native';
import {
  deriveRecipientDisplayName,
  fetchActiveCampaigns,
  fetchCampaignDetail,
  fetchTenants,
  formatTenantHeader,
  renderPushTemplate,
  type MobileCampaignSummary
} from '../api/campaigns';
import { useMobileStore } from '../store/useMobileStore';

const DEVICE_WIDTHS = [
  { label: 'Compact (320dp)', width: 320 },
  { label: 'Standard (375dp)', width: 375 },
  { label: 'Wide (430dp)', width: 430 }
] as const;

const DEFAULT_TITLE = 'Security Alert: New Login Detected';
const DEFAULT_BODY =
  'Hi {{name}} ({{recipientId}}), we noticed a sign-in from Kuala Lumpur on iOS. Tap to review activity or freeze card.';
const TEMPLATE_VARIABLES = ['{{name}}', '{{recipientId}}', '{{email}}', '{{phone}}'] as const;

function getMonogram(label: string): string {
  const words = label
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return (label.trim().slice(0, 2) || 'AF').toUpperCase();
}

export function PushPreviewScreen() {
  const { width: screenWidth } = useWindowDimensions();
  const previewDraft = useMobileStore((s) => s.previewDraft);
  const clearPreviewDraft = useMobileStore((s) => s.clearPreviewDraft);

  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);
  const [tenantLabel, setTenantLabel] = useState('APPFUXION BANK');
  const [title, setTitle] = useState(DEFAULT_TITLE);
  const [body, setBody] = useState(DEFAULT_BODY);
  const [recipientName, setRecipientName] = useState('Aisyah Rahman');
  const [recipientId, setRecipientId] = useState('cust-demo-01');
  const [recipientEmail, setRecipientEmail] = useState('aisyah.demo@example.com');
  const [recipientPhone, setRecipientPhone] = useState('+60123450101');
  const [richMediaEnabled, setRichMediaEnabled] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [deviceIndex, setDeviceIndex] = useState(1);

  const { data: campaigns = [] } = useQuery<MobileCampaignSummary[]>({
    queryKey: ['mobile-campaigns'],
    queryFn: fetchActiveCampaigns,
    staleTime: 10000
  });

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

  const { data: selectedDetail } = useQuery({
    queryKey: ['mobile-campaign-detail', selectedCampaignId],
    queryFn: () => fetchCampaignDetail(selectedCampaignId!),
    enabled: Boolean(selectedCampaignId),
    retry: false,
    staleTime: 10000
  });

  useEffect(() => {
    if (!previewDraft) return;
    setSelectedCampaignId(previewDraft.campaignId ?? null);
    setTenantLabel(previewDraft.tenantLabel || 'APPFUXION');
    setTitle(previewDraft.title);
    setBody(previewDraft.body);
    setRecipientId(previewDraft.recipientId);
    setRecipientName(previewDraft.recipientName);
    setRecipientEmail(previewDraft.email);
    setRecipientPhone(previewDraft.phone);
    clearPreviewDraft();
  }, [previewDraft, clearPreviewDraft]);

  const handleSelectCustom = () => {
    setSelectedCampaignId(null);
    setTenantLabel('APPFUXION BANK');
    setTitle(DEFAULT_TITLE);
    setBody(DEFAULT_BODY);
    setRecipientName('Aisyah Rahman');
    setRecipientId('cust-demo-01');
    setRecipientEmail('aisyah.demo@example.com');
    setRecipientPhone('+60123450101');
  };

  const handleSelectCampaign = (campaign: MobileCampaignSummary) => {
    setSelectedCampaignId(campaign.id);
    setTenantLabel(formatTenantHeader(campaign.tenantId, tenantNameById.get(campaign.tenantId)));
    setTitle(campaign.name);
    setBody(campaign.messageTemplate);
  };

  const renderedBody = renderPushTemplate(body, {
    recipientId,
    name: recipientName,
    email: recipientEmail,
    phone: recipientPhone
  });

  const uniqueRecipients = useMemo(() => {
    const seen = new Set<string>();
    const list: { recipientId: string; maskedDestination: string }[] = [];
    for (const job of selectedDetail?.recentJobs ?? []) {
      if (!seen.has(job.externalRecipientId)) {
        seen.add(job.externalRecipientId);
        list.push({
          recipientId: job.externalRecipientId,
          maskedDestination: job.maskedDestination
        });
      }
      if (list.length >= 8) break;
    }
    return list;
  }, [selectedDetail]);

  const previewWidth = Math.min(DEVICE_WIDTHS[deviceIndex].width, Math.max(0, screenWidth - 32));
  const monogram = getMonogram(tenantLabel);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.sectionTitle}>Load from Campaign</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.horizontalChips}
      >
        <TouchableOpacity
          onPress={handleSelectCustom}
          style={[styles.chip, selectedCampaignId === null && styles.chipActive]}
        >
          <Text style={[styles.chipText, selectedCampaignId === null && styles.chipTextActive]}>
            Custom Template
          </Text>
        </TouchableOpacity>
        {campaigns.map((campaign) => {
          const active = selectedCampaignId === campaign.id;
          return (
            <TouchableOpacity
              key={campaign.id}
              onPress={() => handleSelectCampaign(campaign)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]} numberOfLines={1}>
                {campaign.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <Text style={styles.sectionTitle}>Sample Recipient (AppFuxion CSV)</Text>
      <View style={styles.formCard}>
        <Text style={styles.helperCaption}>
          AppFuxion CSV schema: recipientId,email,phone (add a display name below for personalized previews).
        </Text>

        {uniqueRecipients.length > 0 && (
          <View style={styles.chipBlock}>
            <Text style={styles.label}>Synced Campaign Recipients</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalChips}
            >
              {uniqueRecipients.map((item) => {
                const active = recipientId === item.recipientId;
                return (
                  <TouchableOpacity
                    key={item.recipientId}
                    onPress={() => {
                      setRecipientId(item.recipientId);
                      setRecipientName(deriveRecipientDisplayName(item.recipientId, item.maskedDestination));
                      if (item.maskedDestination.includes('@')) {
                        setRecipientEmail(item.maskedDestination);
                      } else if (item.maskedDestination.startsWith('+')) {
                        setRecipientPhone(item.maskedDestination);
                      }
                    }}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {item.recipientId}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        <View style={styles.twoColRow}>
          <View style={styles.colField}>
            <Text style={styles.label}>Recipient Name</Text>
            <TextInput
              value={recipientName}
              onChangeText={setRecipientName}
              style={styles.input}
              placeholder="e.g. Aisyah Rahman"
            />
          </View>
          <View style={styles.colField}>
            <Text style={styles.label}>Recipient ID</Text>
            <TextInput
              value={recipientId}
              onChangeText={setRecipientId}
              style={styles.input}
              placeholder="e.g. cust-demo-01"
              autoCapitalize="none"
            />
          </View>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Push Template Editor</Text>

      <View style={styles.formCard}>
        <Text style={styles.label}>Notification Title</Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          style={styles.input}
          placeholder="Push title"
        />

        <Text style={styles.label}>Message Body</Text>
        <TextInput
          value={body}
          onChangeText={setBody}
          style={[styles.input, { height: 78, textAlignVertical: 'top' }]}
          multiline
          placeholder="Push body"
        />

        <View style={styles.varRow}>
          <Text style={styles.varHint}>Insert variable:</Text>
          {TEMPLATE_VARIABLES.map((token) => (
            <TouchableOpacity
              key={token}
              onPress={() => setBody((prev) => `${prev}${prev.endsWith(' ') || prev.length === 0 ? '' : ' '}${token}`)}
              style={styles.varChip}
            >
              <Text style={styles.varChipText}>{token}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.switchRow}>
          <Text style={styles.label}>Include Rich Media Banner</Text>
          <Switch value={richMediaEnabled} onValueChange={setRichMediaEnabled} />
        </View>

        <View style={styles.switchRow}>
          <Text style={styles.label}>Collapsed Notification State</Text>
          <Switch value={collapsed} onValueChange={setCollapsed} />
        </View>
      </View>

      <Text style={styles.sectionTitle}>Device Fragmentation Preview</Text>
      <View style={styles.chipRow}>
        {DEVICE_WIDTHS.map((dev, idx) => (
          <TouchableOpacity
            key={dev.label}
            onPress={() => setDeviceIndex(idx)}
            style={[styles.chip, deviceIndex === idx && styles.chipActive]}
          >
            <Text style={[styles.chipText, deviceIndex === idx && styles.chipTextActive]}>
              {dev.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.stage}>
        <View style={[styles.deviceFrame, { width: previewWidth }]}>
          <Text style={styles.lockTime}>09:41</Text>

          <View style={styles.notificationCard}>
            <View style={styles.notifHeader}>
              <View style={styles.appIcon}>
                <Text style={styles.appIconText}>{monogram}</Text>
              </View>
              <Text style={styles.appName} numberOfLines={1}>
                {tenantLabel}
              </Text>
              <Text style={styles.timestamp}>now</Text>
            </View>

            <Text style={styles.notifTitle} numberOfLines={collapsed ? 1 : 2}>
              {title || 'Untitled Notification'}
            </Text>

            <Text style={styles.notifBody} numberOfLines={collapsed ? 1 : 5}>
              {renderedBody}
            </Text>

            {!collapsed && richMediaEnabled && (
              <Image
                source={{
                  uri: 'https://images.unsplash.com/photo-1563013544-824ae1b704d3?w=600&q=80'
                }}
                style={styles.richImage}
              />
            )}
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, gap: 12, paddingBottom: 28 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a', marginTop: 4 },
  formCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 10
  },
  helperCaption: { fontSize: 11, color: '#64748b', lineHeight: 16 },
  chipBlock: { gap: 6 },
  twoColRow: { flexDirection: 'row', gap: 10 },
  colField: { flex: 1, gap: 4 },
  label: { fontSize: 12, fontWeight: '600', color: '#475569' },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    padding: 10,
    fontSize: 13,
    color: '#0f172a',
    backgroundColor: '#f8fafc'
  },
  varRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  varHint: { fontSize: 11, fontWeight: '600', color: '#64748b' },
  varChip: {
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: '#eef2ff',
    borderWidth: 1,
    borderColor: '#c7d2fe'
  },
  varChipText: { fontSize: 11, fontWeight: '600', color: '#4338ca', fontFamily: 'monospace' },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4
  },
  horizontalChips: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#e2e8f0',
    maxWidth: 220
  },
  chipActive: { backgroundColor: '#4f46e5' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  chipTextActive: { color: '#ffffff' },
  stage: { alignItems: 'center', paddingVertical: 12 },
  deviceFrame: {
    backgroundColor: '#0f172a',
    borderRadius: 28,
    padding: 16,
    minHeight: 260,
    borderWidth: 3,
    borderColor: '#334155'
  },
  lockTime: {
    color: '#f8fafc',
    fontSize: 32,
    fontWeight: '300',
    textAlign: 'center',
    marginBottom: 16
  },
  notificationCard: {
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 16,
    padding: 12
  },
  notifHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 6, gap: 6 },
  appIcon: {
    width: 18,
    height: 18,
    borderRadius: 5,
    backgroundColor: '#4f46e5',
    alignItems: 'center',
    justifyContent: 'center'
  },
  appIconText: { color: '#fff', fontSize: 9, fontWeight: '800' },
  appName: { fontSize: 10, fontWeight: '700', color: '#475569', flex: 1 },
  timestamp: { fontSize: 10, color: '#64748b' },
  notifTitle: { fontSize: 13, fontWeight: '700', color: '#0f172a', marginBottom: 2 },
  notifBody: { fontSize: 12, color: '#334155', lineHeight: 17 },
  richImage: { width: '100%', height: 105, borderRadius: 10, marginTop: 10 }
});
