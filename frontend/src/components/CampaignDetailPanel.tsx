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
import { useDashboardStore } from '../store/useDashboardStore';
import { CampaignStatusBadge, ChannelBadge, JobStatusBadge } from './StatusBadge';

export function CampaignDetailPanel({
  campaignId,
  latestCampaignId
}: {
  campaignId: string | null;
  latestCampaignId?: string | null;
}) {
  const queryClient = useQueryClient();
  const showToast = useDashboardStore((s) => s.showToast);
  const setSelectedCampaignId = useDashboardStore((s) => s.setSelectedCampaignId);
  const [activeTab, setActiveTab] = useState<'jobs' | 'logs'>('jobs');

  const { data, isLoading, isError, refetch } = useQuery({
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
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      queryClient.invalidateQueries({ queryKey: ['campaign', campaignId] });
      showToast({
        type: 'success',
        title: 'Retry queued',
        description: `Re-enqueued ${res.retriedJobsCount} failed job(s) for idempotent delivery.`
      });
    },
    onError: () => {
      showToast({
        type: 'error',
        title: 'Retry failed',
        description: 'Could not re-enqueue failed deliveries. Check backend status.'
      });
    }
  });

  if (!campaignId) {
    return (
      <div className="saas-card flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600 shrink-0">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Campaign Telemetry Inspector</h3>
            <p className="text-xs text-slate-500">
              Select a campaign row above to view delivery rate trends, error breakdowns, retry queue, and masked provider logs.
            </p>
          </div>
        </div>
        {latestCampaignId && (
          <button
            type="button"
            onClick={() => setSelectedCampaignId(latestCampaignId)}
            className="shrink-0 rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
          >
            Inspect Latest Campaign
          </button>
        )}
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="saas-card p-6 space-y-4">
        <div className="h-7 w-64 animate-pulse rounded-lg bg-slate-100" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
        <div className="h-60 animate-pulse rounded-xl bg-slate-100" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        <p>Could not load campaign delivery details.</p>
        <button type="button" onClick={() => refetch()} className="mt-3 rounded-lg border border-rose-300 bg-white px-3 py-2 font-semibold">Retry</button>
      </div>
    );
  }

  const { campaign } = data;
  const totalErrors = data.errorBreakdown.reduce((sum, item) => sum + item.count, 0);

  return (
    <div className="saas-card space-y-5 p-6">
      <div className="flex flex-col gap-4 border-b border-slate-200/80 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-lg font-bold tracking-tight text-slate-900">{campaign.name}</h2>
            <CampaignStatusBadge status={campaign.status} pendingCount={campaign.pendingCount} />
            <ChannelBadge channel={campaign.channel} />
          </div>
          <p className="mt-1 break-all text-xs text-slate-500 font-mono">
            {campaign.id} • Tenant: <span className="text-slate-700 font-medium">{campaign.tenantId}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Circuit Breaker:{' '}
            <span className={`font-semibold ${data.circuitBreakerState === 'OPEN' ? 'text-rose-600' : 'text-emerald-700'}`}>
              {data.circuitBreakerState}
            </span>
          </div>
          {campaign.failedCount > 0 && (
            <button
              type="button"
              disabled={retryMutation.isPending}
              onClick={() => retryMutation.mutate(campaign.id)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-50"
            >
              <RotateCcw className={`h-3.5 w-3.5 ${retryMutation.isPending ? 'animate-spin' : ''}`} />
              Retry {campaign.failedCount} Failed
            </button>
          )}
        </div>
      </div>

      {/* Operational Metrics Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200/80 border-t-2 border-t-emerald-500 bg-slate-50/50 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Delivery Rate</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {data.deliveryRatePct.toFixed(1)}%
          </div>
          <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {campaign.sentCount + campaign.failedCount + campaign.skippedCount}/{campaign.totalRecipients} processed ·{' '}
            {campaign.skippedCount} skipped{campaign.delayedCount > 0 ? ` • ${campaign.delayedCount} DND` : ''}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/80 border-t-2 border-t-indigo-500 bg-slate-50/50 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Throughput</span>
            <Gauge className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {data.throughputPerMinute.toFixed(1)}{' '}
            <span className="text-xs font-medium text-slate-500">msg/min</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Provider cap: {data.rateLimitPerMinute} req/min/ch
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/80 border-t-2 border-t-amber-500 bg-slate-50/50 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Retry Queue Size</span>
            <RotateCcw className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {data.retryQueueSize}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Exponential backoff (5s → 10s → 20s)
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/80 border-t-2 border-t-violet-500 bg-slate-50/50 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Worker Backlog</span>
            <Activity className="h-4 w-4 text-violet-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {data.activeQueueBacklog}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {campaign.pendingCount} pending in this campaign, including delayed jobs
          </div>
        </div>
      </div>

      {/* Chart + Error Breakdown */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl border border-slate-200/90 p-4 bg-white">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-900">Delivery Rate Trend</h3>
            <span className="text-[11px] text-slate-400">Real-time % accepted by provider</span>
          </div>
          {data.deliveryRateSeries.length === 0 ? (
            <div className="flex h-56 items-center justify-center text-xs text-slate-400">
              No delivery attempt series yet for this campaign.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.deliveryRateSeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="deliveryGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#4f46e5" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="timeLabel" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} unit="%" />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #e2e8f0',
                      backgroundColor: '#ffffff',
                      boxShadow: '0 8px 24px rgba(15,23,42,0.10)',
                      fontSize: '12px',
                      color: '#0f172a'
                    }}
                    labelStyle={{ fontWeight: 600, color: '#0f172a', marginBottom: '2px' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="deliveryRatePct"
                    name="Delivery Rate %"
                    stroke="#4f46e5"
                    strokeWidth={2.25}
                    activeDot={{ r: 5, strokeWidth: 2, stroke: '#ffffff', fill: '#4f46e5' }}
                    fillOpacity={1}
                    fill="url(#deliveryGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200/90 p-4 bg-white">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              <h3 className="text-sm font-semibold text-slate-900">Error Breakdown</h3>
            </div>
            <span className="text-[11px] font-medium text-slate-500 tabular-nums">{totalErrors} total</span>
          </div>
          {data.errorBreakdown.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center text-xs text-slate-400 text-center gap-1.5">
              <ShieldCheck className="h-6 w-6 text-emerald-500/80" />
              <span>Zero provider errors recorded.</span>
            </div>
          ) : (
            <div className="space-y-3">
              {data.errorBreakdown.map((item, idx) => {
                const share = totalErrors > 0 ? (item.count * 100) / totalErrors : 0;
                return (
                  <div key={idx} className="rounded-lg bg-slate-50 p-3 border border-slate-200/80 space-y-2">
                    <div className="flex items-start justify-between gap-2 text-xs">
                      <span className="font-medium text-slate-800 line-clamp-2">{item.error}</span>
                      <span className="shrink-0 rounded-full bg-rose-100 px-2 py-0.5 font-mono font-semibold text-rose-700 tabular-nums">
                        {item.count}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                      <div className="h-full rounded-full bg-rose-500" style={{ width: `${share}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Jobs & Provider DB Logs Tabs */}
      <div className="rounded-xl border border-slate-200/90 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/90 px-4 py-2.5">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('jobs')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'jobs' ? 'bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Notification Jobs ({data.recentJobs.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('logs')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'logs' ? 'bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Database className="h-3.5 w-3.5" />
              Provider DB Logs ({data.providerLogs.length})
            </button>
          </div>
          <span className="text-[11px] font-medium text-slate-500">
            GDPR/SOC2: PII masked in all logs
          </span>
        </div>

        {activeTab === 'jobs' ? (
          <div className="overflow-x-auto max-h-72">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 sticky top-0">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Recipient ID</th>
                  <th className="px-4 py-2.5 font-semibold">Masked Target</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Retries</th>
                  <th className="px-4 py-2.5 font-semibold">Rule / Error Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recentJobs.map((job) => (
                  <tr key={job.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2 font-mono text-slate-800">{job.externalRecipientId}</td>
                    <td className="px-4 py-2 font-mono text-slate-600">{job.maskedDestination}</td>
                    <td className="px-4 py-2">
                      <JobStatusBadge status={job.status} />
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-slate-700 tabular-nums">{job.retryCount}</td>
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
                  <th className="px-4 py-2.5 font-semibold">Logged At</th>
                  <th className="px-4 py-2.5 font-semibold">Masked Destination</th>
                  <th className="px-4 py-2.5 font-semibold">Message Preview</th>
                  <th className="px-4 py-2.5 font-semibold">Provider Status</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Latency</th>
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
                    <tr key={plog.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2 text-slate-500 whitespace-nowrap tabular-nums">
                        {new Date(plog.loggedAt).toLocaleTimeString()}
                      </td>
                      <td className="px-4 py-2 font-mono text-slate-800">{plog.maskedDestination}</td>
                      <td className="px-4 py-2 text-slate-600">{plog.messagePreview}</td>
                      <td className="px-4 py-2">
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold ${plog.providerStatus === 'SENT' || plog.providerStatus === 'SUCCESS' ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-700'}`}>
                          {plog.providerStatus}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-slate-600 tabular-nums">{plog.latencyMs} ms</td>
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
