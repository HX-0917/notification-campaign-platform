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
  fetchActiveCampaigns,
  fetchCampaignDetail,
  fetchTenants,
  formatTenantHeader,
  renderPushTemplate,
  type MobileCampaignSummary
} from '../api/campaigns';
import { TenantLogo } from '../components/TenantLogo';
import { useMobileStore } from '../store/useMobileStore';

const DEVICE_WIDTHS = [
  { label: 'Compact (320dp)', width: 320 },
  { label: 'Standard (375dp)', width: 375 },
  { label: 'Wide (430dp)', width: 430 }
] as const;

const DEFAULT_TENANT_ID = 'tenant-maybank-01';
const DEFAULT_TENANT_LABEL = 'MAYBANK DIGITAL OPS';
const DEFAULT_TITLE = 'Security Alert: New Login Detected';
const DEFAULT_BODY =
  'Hi {{recipientId}}, we noticed a sign-in from Kuala Lumpur on iOS. Tap to review activity or freeze card.';
const TEMPLATE_VARIABLES = ['{{recipientId}}', '{{email}}', '{{phone}}'] as const;

export function PushPreviewScreen() {
  const { width: screenWidth } = useWindowDimensions();
  const previewDraft = useMobileStore((s) => s.previewDraft);
  const clearPreviewDraft = useMobileStore((s) => s.clearPreviewDraft);

  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);
  const [selectedTenantId, setSelectedTenantId] = useState(DEFAULT_TENANT_ID);
  const [tenantLabel, setTenantLabel] = useState(DEFAULT_TENANT_LABEL);
  const [title, setTitle] = useState(DEFAULT_TITLE);
  const [body, setBody] = useState(DEFAULT_BODY);
  const [recipientId, setRecipientId] = useState('mb-acc-1041');
  const [recipientEmail, setRecipientEmail] = useState('nadia.azman@maybank-client.my');
  const [recipientPhone, setRecipientPhone] = useState('+60123451041');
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
    setSelectedTenantId(previewDraft.tenantId || DEFAULT_TENANT_ID);
    setTenantLabel(previewDraft.tenantLabel || DEFAULT_TENANT_LABEL);
    setTitle(previewDraft.title);
    setBody(previewDraft.body);
    setRecipientId(previewDraft.recipientId);
    setRecipientEmail(previewDraft.email);
    setRecipientPhone(previewDraft.phone);
    clearPreviewDraft();
  }, [previewDraft, clearPreviewDraft]);

  const handleSelectCustom = () => {
    setSelectedCampaignId(null);
    setSelectedTenantId(DEFAULT_TENANT_ID);
    setTenantLabel(DEFAULT_TENANT_LABEL);
    setTitle(DEFAULT_TITLE);
    setBody(DEFAULT_BODY);
    setRecipientId('mb-acc-1041');
    setRecipientEmail('nadia.azman@maybank-client.my');
    setRecipientPhone('+60123451041');
  };

  const handleSelectCampaign = (campaign: MobileCampaignSummary) => {
    setSelectedCampaignId(campaign.id);
    setSelectedTenantId(campaign.tenantId);
    setTenantLabel(formatTenantHeader(campaign.tenantId, tenantNameById.get(campaign.tenantId)));
    setTitle(campaign.name);
    setBody(campaign.messageTemplate);
  };

  const renderedBody = renderPushTemplate(body, {
    recipientId,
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

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.sectionTitle}>Load from Campaign</Text>
      <Text style={styles.helperCaption}>
        Read-only preview tool for testing how message templates appear on phones (create campaigns on the Web Dashboard).
      </Text>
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
          Matches AppFuxion CSV schema: recipientId,email,phone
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

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Recipient ID</Text>
          <TextInput
            value={recipientId}
            onChangeText={setRecipientId}
            style={styles.input}
            placeholder="e.g. mb-acc-1041"
            autoCapitalize="none"
          />
        </View>

        <View style={styles.twoColRow}>
          <View style={styles.colField}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              value={recipientEmail}
              onChangeText={setRecipientEmail}
              style={styles.input}
              placeholder="name@example.com"
              autoCapitalize="none"
              keyboardType="email-address"
            />
          </View>
          <View style={styles.colField}>
            <Text style={styles.label}>Phone</Text>
            <TextInput
              value={recipientPhone}
              onChangeText={setRecipientPhone}
              style={styles.input}
              placeholder="+60123451041"
              keyboardType="phone-pad"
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
          <Switch
            value={richMediaEnabled}
            onValueChange={setRichMediaEnabled}
            trackColor={{ false: '#cbd5e1', true: '#a89cf3' }}
            thumbColor={richMediaEnabled ? '#6c4cf6' : '#f8fafc'}
          />
        </View>

        <View style={styles.switchRow}>
          <Text style={styles.label}>Collapsed Notification State</Text>
          <Switch
            value={collapsed}
            onValueChange={setCollapsed}
            trackColor={{ false: '#cbd5e1', true: '#a89cf3' }}
            thumbColor={collapsed ? '#6c4cf6' : '#f8fafc'}
          />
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
              <TenantLogo tenantId={selectedTenantId} label={tenantLabel} size="icon" />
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
  container: { flex: 1, backgroundColor: '#f7f7fc' },
  content: { padding: 16, gap: 12, paddingBottom: 28 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#18213d', marginTop: 4 },
  formCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e1e2ef',
    gap: 10
  },
  helperCaption: { fontSize: 11, color: '#667085', lineHeight: 16 },
  chipBlock: { gap: 6 },
  fieldGroup: { gap: 4 },
  twoColRow: { flexDirection: 'row', gap: 10 },
  colField: { flex: 1, gap: 4 },
  label: { fontSize: 12, fontWeight: '600', color: '#344054' },
  input: {
    borderWidth: 1,
    borderColor: '#d9daeb',
    borderRadius: 10,
    padding: 10,
    fontSize: 13,
    color: '#18213d',
    backgroundColor: '#f7f7fc'
  },
  varRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  varHint: { fontSize: 11, fontWeight: '600', color: '#667085' },
  varChip: {
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: '#f0eff9',
    borderWidth: 1,
    borderColor: '#d9daeb'
  },
  varChipText: { fontSize: 11, fontWeight: '600', color: '#5738d8', fontFamily: 'monospace' },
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
    backgroundColor: '#e8e6f5',
    maxWidth: 220
  },
  chipActive: { backgroundColor: '#6c4cf6' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#43358f' },
  chipTextActive: { color: '#ffffff' },
  stage: { alignItems: 'center', paddingVertical: 12 },
  deviceFrame: {
    backgroundColor: '#111a3a',
    borderRadius: 28,
    padding: 16,
    minHeight: 260,
    borderWidth: 3,
    borderColor: '#253159'
  },
  lockTime: {
    color: '#f8fafc',
    fontSize: 32,
    fontWeight: '300',
    textAlign: 'center',
    marginBottom: 16
  },
  notificationCard: {
    backgroundColor: 'rgba(255,255,255,0.97)',
    borderRadius: 16,
    padding: 12
  },
  notifHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 6, gap: 8 },
  appName: { fontSize: 10, fontWeight: '700', color: '#344054', flex: 1 },
  timestamp: { fontSize: 10, color: '#667085' },
  notifTitle: { fontSize: 13, fontWeight: '700', color: '#18213d', marginBottom: 2 },
  notifBody: { fontSize: 12, color: '#344054', lineHeight: 17 },
  richImage: { width: '100%', height: 105, borderRadius: 10, marginTop: 10 }
});
