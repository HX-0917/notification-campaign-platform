export type Channel = 'EMAIL' | 'SMS' | 'PUSH';

export type CampaignStatus = 'SCHEDULED' | 'RUNNING' | 'COMPLETED' | 'FAILED';

export type JobStatus = 'PENDING' | 'PROCESSING' | 'SENT' | 'FAILED' | 'SKIPPED' | 'DELAYED';

export interface Tenant {
  id: string;
  name: string;
  planTier: string;
  monthlyCampaignLimit: number;
  monthlyMessageLimit: number;
  campaignsUsedThisMonth: number;
  messagesUsedThisMonth: number;
}

export interface CampaignSummary {
  id: string;
  tenantId: string;
  name: string;
  channel: Channel;
  messageTemplate: string;
  status: CampaignStatus;
  totalRecipients: number;
  sentCount: number;
  failedCount: number;
  skippedCount: number;
  delayedCount: number;
  pendingCount: number;
  scheduledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export interface DeliveryRatePoint {
  timeLabel: string;
  bucketEpochSeconds?: number;
  sent: number;
  failed: number;
  deliveryRatePct: number;
}

export interface ErrorBreakdownItem {
  error: string;
  count: number;
}

export interface ProviderNotificationLog {
  id: string;
  tenantId: string;
  campaignId: string;
  notificationJobId: string;
  channel: Channel;
  maskedDestination: string;
  messagePreview: string;
  providerStatus: string;
  latencyMs: number;
  loggedAt: string;
}

export interface JobItem {
  id: string;
  externalRecipientId: string;
  maskedDestination: string;
  status: JobStatus;
  retryCount: number;
  lastError: string | null;
  ruleReason: string | null;
  updatedAt: string;
}

export interface CampaignDetail {
  campaign: CampaignSummary;
  deliveryRatePct: number;
  throughputPerMinute: number;
  retryQueueSize: number;
  activeQueueBacklog: number;
  circuitBreakerState: string;
  rateLimitPerMinute: number;
  deliveryRateSeries: DeliveryRatePoint[];
  errorBreakdown: ErrorBreakdownItem[];
  providerLogs: ProviderNotificationLog[];
  recentJobs: JobItem[];
}

export interface CreateCampaignResponse {
  campaignId: string;
  tenantId: string;
  status: CampaignStatus;
  totalRecipients: number;
  skippedByRules: number;
  delayedByDnd: number;
}

export interface SuppressionEntry {
  id: string;
  tenantId: string;
  externalRecipientId: string;
  channel: Channel;
  reason: string;
  createdAt: string;
}
