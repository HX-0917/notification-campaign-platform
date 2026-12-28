import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  Database,
  Gauge,
  RotateCcw,
  ShieldCheck,
  TrendingUp
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { fetchCampaignDetail, retryCampaignFailures } from '../api/campaigns';
import { CampaignStatusBadge, ChannelBadge, JobStatusBadge } from './StatusBadge';

export function CampaignDetailPanel({ campaignId }: { campaignId: string | null }) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'jobs' | 'logs'>('jobs');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['campaign', campaignId],
    queryFn: () => fetchCampaignDetail(campaignId!),
    enabled: Boolean(campaignId),
    refetchInterval: (query) => {
      const status = query.state.data?.campaign.status;
      return status === 'RUNNING' || status === 'SCHEDULED' ? 2000 : 8000;
    }
  });

  const retryMutation = useMutation({
    mutationFn: retryCampaignFailures,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      queryClient.invalidateQueries({ queryKey: ['campaign', campaignId] });
    }
  });

  if (!campaignId) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/70 p-10 text-center">
        <Activity className="h-8 w-8 text-slate-400 mb-2" />
        <h3 className="text-sm font-semibold text-slate-900">Select a Campaign</h3>
        <p className="mt-1 text-xs text-slate-500 max-w-md">
          Choose any campaign from the table above to inspect delivery rate charts, throughput (messages/minute),
          error breakdowns, retry queue size, and masked provider logs.
        </p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="h-7 w-64 animate-pulse rounded bg-slate-100" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-xl bg-slate-100" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        Failed to load campaign operational metrics.
      </div>
    );
  }

  const { campaign } = data;

  return (
    <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-lg font-bold text-slate-900">{campaign.name}</h2>
            <CampaignStatusBadge status={campaign.status} />
            <ChannelBadge channel={campaign.channel} />
          </div>
          <p className="mt-1 text-xs text-slate-500 font-mono">
            ID: {campaign.id} • Tenant: {campaign.tenantId}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Circuit Breaker: <span className="font-semibold">{data.circuitBreakerState}</span>
          </div>
          {campaign.failedCount > 0 && (
            <button
              type="button"
              disabled={retryMutation.isPending}
              onClick={() => retryMutation.mutate(campaign.id)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-rose-700 disabled:opacity-50"
            >
              <RotateCcw className={`h-3.5 w-3.5 ${retryMutation.isPending ? 'animate-spin' : ''}`} />
              Retry {campaign.failedCount} Failed
            </button>
          )}
        </div>
      </div>

      {/* Operational Metrics Grid */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Delivery Rate</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{data.deliveryRatePct.toFixed(1)}%</div>
          <div className="mt-1 text-[11px] text-slate-500">
            {campaign.sentCount} sent / {campaign.skippedCount} skipped / {campaign.delayedCount} DND delayed
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Throughput</span>
            <Gauge className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {data.throughputPerMinute.toFixed(1)} <span className="text-sm font-medium text-slate-500">msg/min</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Provider limit: {data.rateLimitPerMinute} req/min/channel
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Retry Queue Size</span>
            <RotateCcw className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{data.retryQueueSize}</div>
          <div className="mt-1 text-[11px] text-slate-500">
            Pending exponential backoff retries
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Worker Backlog</span>
            <Activity className="h-4 w-4 text-violet-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{data.activeQueueBacklog}</div>
          <div className="mt-1 text-[11px] text-slate-500">
            {campaign.pendingCount} pending in this campaign
          </div>
        </div>
      </div>

      {/* Chart + Error Breakdown */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl border border-slate-200 p-4">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Delivery Rate Over Time</h3>
          {data.deliveryRateSeries.length === 0 ? (
            <div className="flex h-56 items-center justify-center text-xs text-slate-400">
              Waiting for delivery attempts to populate chart...
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.deliveryRateSeries}>
                  <defs>
                    <linearGradient id="deliveryGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="timeLabel" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} unit="%" />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="deliveryRatePct"
                    name="Delivery Rate %"
                    stroke="#4f46e5"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#deliveryGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 p-4">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="h-4 w-4 text-amber-500" />
            <h3 className="text-sm font-semibold text-slate-900">Error Breakdown</h3>
          </div>
          {data.errorBreakdown.length === 0 ? (
            <div className="flex h-48 items-center justify-center text-xs text-slate-400 text-center">
              No provider errors recorded for this campaign.
            </div>
          ) : (
            <div className="space-y-3">
              {data.errorBreakdown.map((item, idx) => (
                <div key={idx} className="rounded-lg bg-slate-50 p-3 border border-slate-200/80">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800 line-clamp-2">{item.error}</span>
                    <span className="ml-2 shrink-0 rounded-full bg-rose-100 px-2 py-0.5 font-mono font-semibold text-rose-700">
                      {item.count}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Jobs & Provider DB Logs Tabs */}
      <div className="rounded-xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('jobs')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'jobs' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Notification Jobs ({data.recentJobs.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('logs')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'logs' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Database className="h-3.5 w-3.5" />
              Simulated Provider DB Logs ({data.providerLogs.length})
            </button>
          </div>
          <span className="text-[11px] text-slate-500">PII masked per GDPR/SOC2 rule</span>
        </div>

        {activeTab === 'jobs' ? (
          <div className="overflow-x-auto max-h-72">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 sticky top-0">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Recipient ID</th>
                  <th className="px-4 py-2.5 font-medium">Masked Target</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Retries</th>
                  <th className="px-4 py-2.5 font-medium">Rule / Error Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recentJobs.map((job) => (
                  <tr key={job.id}>
                    <td className="px-4 py-2 font-mono text-slate-800">{job.externalRecipientId}</td>
                    <td className="px-4 py-2 font-mono text-slate-600">{job.maskedDestination}</td>
                    <td className="px-4 py-2">
                      <JobStatusBadge status={job.status} />
                    </td>
                    <td className="px-4 py-2 font-mono text-slate-700">{job.retryCount}</td>
                    <td className="px-4 py-2 text-slate-600">{job.ruleReason || job.lastError || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-72">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 sticky top-0">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Logged At</th>
                  <th className="px-4 py-2.5 font-medium">Masked Destination</th>
                  <th className="px-4 py-2.5 font-medium">Preview</th>
                  <th className="px-4 py-2.5 font-medium">Provider Status</th>
                  <th className="px-4 py-2.5 font-medium text-right">Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.providerLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                      No provider DB logs recorded yet.
                    </td>
                  </tr>
                ) : (
                  data.providerLogs.map((plog) => (
                    <tr key={plog.id}>
                      <td className="px-4 py-2 text-slate-500 whitespace-nowrap">
                        {new Date(plog.loggedAt).toLocaleTimeString()}
                      </td>
                      <td className="px-4 py-2 font-mono text-slate-800">{plog.maskedDestination}</td>
                      <td className="px-4 py-2 text-slate-600">{plog.messagePreview}</td>
                      <td className="px-4 py-2">
                        <span className="rounded bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-700">
                          {plog.providerStatus}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-slate-600">{plog.latencyMs} ms</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
