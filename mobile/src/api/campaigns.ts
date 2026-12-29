import axios from 'axios';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

export interface MobileCampaignSummary {
  id: string;
  tenantId: string;
  name: string;
  channel: 'EMAIL' | 'SMS' | 'PUSH';
  messageTemplate: string;
  status: 'SCHEDULED' | 'RUNNING' | 'COMPLETED' | 'FAILED';
  totalRecipients: number;
  sentCount: number;
  failedCount: number;
  skippedCount?: number;
  delayedCount?: number;
  pendingCount: number;
  createdAt: string;
}

export interface MobileTenant {
  id: string;
  name: string;
  planTier: string;
}

export interface MobileErrorBreakdownItem {
  error: string;
  count: number;
}

export interface MobileJobItem {
  id: string;
  externalRecipientId: string;
  maskedDestination: string;
  status: string;
  retryCount: number;
  lastError?: string | null;
  ruleReason?: string | null;
  updatedAt: string;
}

export interface MobileCampaignDetail {
  campaign: MobileCampaignSummary;
  deliveryRatePct: number;
  throughputPerMinute: number;
  retryQueueSize: number;
  activeQueueBacklog: number;
  circuitBreakerState: string;
  rateLimitPerMinute: number;
  errorBreakdown: MobileErrorBreakdownItem[];
  recentJobs: MobileJobItem[];
}

export interface SampleRecipient {
  recipientId: string;
  name: string;
  email: string;
  phone: string;
}

const KNOWN_RECIPIENT_NAMES: Record<string, string> = {
  'cust-demo-01': 'Aisyah Rahman',
  'cust-demo-02': 'Daniel Tan',
  'cust-optout-02': 'Opt-Out Demo Recipient'
};

export function deriveRecipientDisplayName(recipientId: string, _maskedDestination?: string): string {
  const normalized = recipientId.trim().toLowerCase();
  if (KNOWN_RECIPIENT_NAMES[normalized]) {
    return KNOWN_RECIPIENT_NAMES[normalized];
  }
  const cleaned = recipientId.trim();
  if (!cleaned) return 'Customer';
  if (/^[a-z]+-[a-z0-9-]+$/i.test(cleaned)) {
    return `Customer ${cleaned}`;
  }
  return cleaned
    .split(/[._\s-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ');
}

export function formatTenantHeader(tenantId: string, tenantName?: string): string {
  const source = (tenantName?.trim() || tenantId.trim()).replace(/^\[demo\]\s*/i, '');
  if (!source) return 'APPFUXION';
  if (source === tenantId.trim()) {
    return source
      .replace(/^tenant-/i, '')
      .replace(/-\d+$/, '')
      .replace(/[-_]+/g, ' ')
      .toUpperCase();
  }
  return source.toUpperCase();
}

export function renderPushTemplate(template: string, recipient: SampleRecipient): string {
  const name = recipient.name.trim() || deriveRecipientDisplayName(recipient.recipientId);
  const recipientId = recipient.recipientId.trim() || 'cust-demo-01';
  const email = recipient.email.trim() || 'aisyah.demo@example.com';
  const phone = recipient.phone.trim() || '+60123450101';

  return template
    .replace(/\{\{?\s*name\s*\}\}?/gi, name)
    .replace(/\{\{?\s*(?:recipientId|receivedId|recipient_id)\s*\}\}?/gi, recipientId)
    .replace(/\{\{?\s*email\s*\}\}?/gi, email)
    .replace(/\{\{?\s*phone\s*\}\}?/gi, phone);
}

function resolveDefaultBaseUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }
  if (Platform.OS === 'web') {
    return 'http://localhost:8080';
  }
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const host = hostUri.split(':')[0];
    if (host && host !== 'localhost' && host !== '127.0.0.1') {
      return `http://${host}:8080`;
    }
  }
  return Platform.OS === 'android' ? 'http://10.0.2.2:8080' : 'http://localhost:8080';
}

export const mobileApi = axios.create({
  baseURL: resolveDefaultBaseUrl(),
  timeout: 3500
});

type CampaignPage = { content: MobileCampaignSummary[]; last: boolean };

async function fetchCampaignPage(page: number, size: number, status?: string) {
  const { data } = await mobileApi.get<CampaignPage>('/campaigns', {
    params: { page, size, ...(status ? { status } : {}) }
  });
  return data;
}

async function fetchByStatus(status: string): Promise<MobileCampaignSummary[]> {
  const campaigns: MobileCampaignSummary[] = [];
  for (let page = 0; ; page++) {
    const result = await fetchCampaignPage(page, 100, status);
    campaigns.push(...result.content);
    if (result.last || result.content.length === 0) return campaigns;
  }
}

export async function fetchActiveCampaigns(): Promise<MobileCampaignSummary[]> {
  // Include active campaigns even when newer completed campaigns fill the first page.
  const [running, scheduled, recent] = await Promise.all([
    fetchByStatus('RUNNING'),
    fetchByStatus('SCHEDULED'),
    fetchCampaignPage(0, 25)
  ]);
  const byId = new Map<string, MobileCampaignSummary>();
  for (const campaign of [...recent.content, ...scheduled, ...running]) {
    byId.set(campaign.id, campaign);
  }
  return [...byId.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function fetchTenants(): Promise<MobileTenant[]> {
  const { data } = await mobileApi.get<MobileTenant[]>('/tenants');
  return data;
}

export async function fetchCampaignDetail(campaignId: string): Promise<MobileCampaignDetail> {
  const { data } = await mobileApi.get<MobileCampaignDetail>(`/campaigns/${campaignId}`);
  return data;
}

export async function retryCampaignFailures(campaignId: string): Promise<{
  campaignId: string;
  retriedJobsCount: number;
  status: string;
}> {
  const { data } = await mobileApi.post<{
    campaignId: string;
    retriedJobsCount: number;
    status: string;
  }>(`/campaigns/${campaignId}/retry-failures`);
  return data;
}

export function computeHealthStatus(c: MobileCampaignSummary): {
  label: 'HEALTHY' | 'HIGH_FAILURE';
  failureRatePct: number;
} {
  const denominator = Math.max(1, c.sentCount + c.failedCount);
  const failureRatePct = (c.failedCount * 100) / denominator;
  return {
    label: failureRatePct > 20 ? 'HIGH_FAILURE' : 'HEALTHY',
    failureRatePct: Math.round(failureRatePct * 10) / 10
  };
}
