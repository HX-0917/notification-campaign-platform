import axios from 'axios';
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
  pendingCount: number;
  createdAt: string;
}

const DEFAULT_BASE_URL =
  Platform.OS === 'android' ? 'http://10.0.2.2:8080' : 'http://localhost:8080';

export const mobileApi = axios.create({
  baseURL: process.env.EXPO_PUBLIC_API_URL || DEFAULT_BASE_URL,
  timeout: 6000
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
