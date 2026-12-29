import axios from 'axios';
import type {
  CampaignDetail,
  CampaignStatus,
  CampaignSummary,
  Channel,
  CreateCampaignResponse,
  PageResponse,
  SuppressionEntry,
  Tenant
} from '../types/campaign';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

export const apiClient = axios.create({
  baseURL: API_BASE_URL
});

export interface CampaignListParams {
  tenantId?: string;
  channel?: Channel | '';
  status?: CampaignStatus | '';
  search?: string;
  page?: number;
  size?: number;
}

export async function fetchTenants(): Promise<Tenant[]> {
  const { data } = await apiClient.get<Tenant[]>('/tenants');
  return data;
}

export async function fetchSuppressionList(): Promise<SuppressionEntry[]> {
  const { data } = await apiClient.get<SuppressionEntry[]>('/suppression-list');
  return data;
}

export interface PolicySettings {
  quietHoursStart: number;
  quietHoursEnd: number;
  dedupWindowMinutes: number;
  defaultTimezone: string;
}

export async function fetchPolicySettings(): Promise<PolicySettings> {
  const { data } = await apiClient.get<PolicySettings>('/policy-settings');
  return data;
}

export async function fetchCampaigns(params: CampaignListParams): Promise<PageResponse<CampaignSummary>> {
  const query: Record<string, string | number> = {
    page: params.page ?? 0,
    size: params.size ?? 8
  };
  if (params.tenantId) query.tenantId = params.tenantId;
  if (params.channel) query.channel = params.channel;
  if (params.status) query.status = params.status;
  if (params.search) query.search = params.search;

  const { data } = await apiClient.get<PageResponse<CampaignSummary>>('/campaigns', { params: query });
  return data;
}

export async function fetchCampaignDetail(id: string): Promise<CampaignDetail> {
  const { data } = await apiClient.get<CampaignDetail>(`/campaigns/${id}`);
  return data;
}

export interface CreateCampaignPayload {
  tenantId: string;
  name: string;
  channel: Channel;
  messageTemplate: string;
  scheduledAt?: string;
  transactional: boolean;
  file: File;
  onProgress?: (pct: number) => void;
}

export async function createCampaign(payload: CreateCampaignPayload): Promise<CreateCampaignResponse> {
  const formData = new FormData();
  formData.append('tenantId', payload.tenantId);
  formData.append('name', payload.name);
  formData.append('channel', payload.channel);
  formData.append('messageTemplate', payload.messageTemplate);
  formData.append('transactional', String(payload.transactional));
  if (payload.scheduledAt) {
    formData.append('scheduledAt', payload.scheduledAt);
  }
  formData.append('file', payload.file);

  const { data } = await apiClient.post<CreateCampaignResponse>('/campaigns', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (evt) => {
      if (evt.total && payload.onProgress) {
        payload.onProgress(Math.round((evt.loaded * 100) / evt.total));
      }
    }
  });
  return data;
}

export async function retryCampaignFailures(id: string): Promise<{ campaignId: string; retriedJobsCount: number; status: string }> {
  const { data } = await apiClient.post(`/campaigns/${id}/retry-failures`);
  return data;
}
