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

export async function fetchActiveCampaigns(): Promise<MobileCampaignSummary[]> {
  const { data } = await mobileApi.get<{ content: MobileCampaignSummary[] }>('/campaigns', {
    params: { page: 0, size: 25 }
  });
  return data.content;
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
