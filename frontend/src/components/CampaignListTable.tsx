import { useQuery } from '@tanstack/react-query';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Inbox,
  RefreshCw,
  Search
} from 'lucide-react';
import { fetchCampaigns, fetchTenants } from '../api/campaigns';
import { useDashboardStore } from '../store/useDashboardStore';
import type { CampaignStatus, Channel } from '../types/campaign';
import { CampaignStatusBadge, ChannelBadge } from './StatusBadge';
import { DeliveryProgress } from './DeliveryProgress';

export function CampaignListTable() {
  const {
    tenantId,
    channel,
    status,
    search,
    page,
    size,
    selectedCampaignId,
    setSelectedCampaignId,
    setFilter,
    resetFilters,
    showToast
  } = useDashboardStore();

  const { data: tenants = [] } = useQuery({
    queryKey: ['tenants'],
    queryFn: fetchTenants
  });

  const { data, isLoading, isError, error, isFetching, refetch } = useQuery({
    queryKey: ['campaigns', { tenantId, channel, status, search, page, size }],
    queryFn: () => fetchCampaigns({ tenantId, channel, status, search, page, size }),
    refetchInterval: (query) => {
      const items = query.state.data?.content ?? [];
      const hasActive = items.some((c) => c.status === 'RUNNING' || c.status === 'SCHEDULED');
      return hasActive ? 2000 : 8000;
    }
  });

  const campaigns = data?.content ?? [];
  const totalPages = data?.totalPages ?? 0;
  const inspect = (id: string) => {
    setSelectedCampaignId(id);
    window.setTimeout(() => document.getElementById('campaign-inspector')?.scrollIntoView({ behavior: 'smooth' }), 0);
  };

  const handleCopyId = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(id);
    showToast({ type: 'info', title: 'Campaign ID copied', description: id });
  };

  return (
    <div className="surface-card overflow-hidden">
      <div className="border-b border-slate-200/80 px-5 py-4 bg-white">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-semibold text-slate-900">Campaign Directory</h2>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 tabular-nums">
                {data?.totalElements ?? 0}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Select any campaign row to inspect real-time delivery telemetry, error rates, and provider DB logs
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                aria-label="Search campaigns"
                value={search}
                onChange={(e) => setFilter({ search: e.target.value })}
                placeholder="Search ID, name, tenant..."
                className="w-56 rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 transition focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
              />
            </div>

            <select
              aria-label="Filter by tenant"
              value={tenantId}
              onChange={(e) => setFilter({ tenantId: e.target.value })}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
            >
              <option value="">All Tenants</option>
              {tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by channel"
              value={channel}
              onChange={(e) => setFilter({ channel: e.target.value as Channel | '' })}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
            >
              <option value="">All Channels</option>
              <option value="EMAIL">EMAIL</option>
              <option value="SMS">SMS</option>
              <option value="PUSH">PUSH</option>
            </select>

            <select
              aria-label="Filter by status"
              value={status}
              onChange={(e) => setFilter({ status: e.target.value as CampaignStatus | '' })}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
            >
              <option value="">All Statuses</option>
              <option value="SCHEDULED">SCHEDULED</option>
              <option value="RUNNING">RUNNING</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="FAILED">FAILED</option>
            </select>

            <button
              type="button"
              onClick={() => refetch()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
              title="Refresh campaigns"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin text-indigo-600' : 'text-slate-500'}`} />
              Sync
            </button>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="p-6 space-y-3">
          {[...Array(4)].map((_, idx) => (
            <div key={idx} className="h-14 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
      ) : isError ? (
        <div className="p-10 text-center">
          <p className="text-sm font-medium text-rose-600">
            Could not reach Campaign API: {(error as Error)?.message || 'Backend unavailable'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Make sure Spring Boot is running on port 8080 and MySQL80 is online.
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-4 rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
          >
            Retry Connection
          </button>
        </div>
      ) : campaigns.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-14 px-6 text-center">
          <div className="rounded-2xl bg-slate-100 p-3.5 text-slate-400 mb-3">
            <Inbox className="h-7 w-7" />
          </div>
          <h3 className="text-sm font-semibold text-slate-900">No campaigns found</h3>
          <p className="mt-1 text-xs text-slate-500 max-w-sm">
            {search || tenantId || channel || status
              ? 'No campaigns match your current search or filter criteria.'
              : 'Launch your first multi-tenant campaign by uploading a recipient CSV.'}
          </p>
          {(search || tenantId || channel || status) && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-3 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
            >
              Clear all filters
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid divide-y divide-[#e5e6f0] sm:grid-cols-2 md:hidden">
            {campaigns.map((c) => (
              <article key={c.id} className={`space-y-3 p-4 ${selectedCampaignId === c.id ? 'bg-indigo-50/60' : ''}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-slate-900">{c.name}</h3>
                    <p className="mt-1 text-xs text-slate-500">{c.tenantId}</p>
                  </div>
                  <CampaignStatusBadge status={c.status} pendingCount={c.pendingCount} />
                </div>
                <p className="break-all font-mono text-xs text-slate-500">{c.id}</p>
                <ChannelBadge channel={c.channel} />
                <DeliveryProgress campaign={c} />
                <p className="text-xs text-slate-600">Created {new Date(c.createdAt).toLocaleString()}</p>
                {c.status === 'SCHEDULED' && c.scheduledAt && <p className="text-xs text-slate-600">Scheduled for {new Date(c.scheduledAt).toLocaleString()}</p>}
                <button type="button" onClick={() => inspect(c.id)}
                  className="rounded-lg border border-indigo-200 bg-white px-3 py-2 text-xs font-semibold text-indigo-700">View delivery details</button>
              </article>
            ))}
          </div>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead className="bg-slate-50/90 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Campaign</th>
                  <th className="px-4 py-3.5 font-semibold">Tenant</th>
                  <th className="px-4 py-3.5 font-semibold">Channel</th>
                  <th className="px-4 py-3.5 font-semibold min-w-[190px]">Completion Progress</th>
                  <th className="px-4 py-3.5 font-semibold">Status</th>
                  <th className="px-5 py-3.5 font-semibold whitespace-nowrap">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {campaigns.map((c) => {
                  const selected = selectedCampaignId === c.id;
                  const createdDate = new Date(c.createdAt);

                  return (
                    <tr
                      key={c.id}
                      onClick={() => inspect(c.id)}
                      className={`group cursor-pointer transition-colors ${
                        selected
                          ? 'bg-indigo-50/75 shadow-[inset_3px_0_0_#4f46e5]'
                          : 'hover:bg-slate-50/90'
                      }`}
                    >
                      <td className="px-5 py-4">
                        <button type="button" onClick={() => inspect(c.id)} aria-pressed={selected}
                          className="text-left font-semibold text-slate-900 text-sm leading-snug hover:text-indigo-700 transition-colors">
                          {c.name}
                        </button>
                        <div className="flex items-center gap-1.5 mt-1">
                          <span className="break-all font-mono text-xs text-slate-500">
                            {c.id}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => handleCopyId(e, c.id)}
                            className="text-slate-400 hover:text-indigo-600 transition"
                            aria-label="Copy campaign ID"
                            title="Copy full Campaign ID"
                          >
                            <Copy className="h-3 w-3" />
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span className="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 whitespace-nowrap">
                          {c.tenantId}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <ChannelBadge channel={c.channel} />
                      </td>
                      <td className="px-4 py-4">
                        <DeliveryProgress campaign={c} />
                      </td>
                      <td className="px-4 py-4">
                        <CampaignStatusBadge status={c.status} pendingCount={c.pendingCount} />
                        {c.status === 'SCHEDULED' && c.scheduledAt && <p className="mt-1 text-xs text-slate-500">{new Date(c.scheduledAt).toLocaleString()}</p>}
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                        <div className="font-medium text-slate-700">
                          {createdDate.toLocaleDateString()}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {createdDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-slate-200/80 bg-slate-50/70 px-5 py-3 text-xs text-slate-600">
            <span>
              Page <strong className="text-slate-900 tabular-nums">{page + 1}</strong> of{' '}
              <strong className="text-slate-900 tabular-nums">{Math.max(1, totalPages)}</strong> •{' '}
              <span className="tabular-nums">{data?.totalElements ?? 0}</span> total campaigns
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setFilter({ page: Math.max(0, page - 1) })}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </button>
              <button
                type="button"
                disabled={page + 1 >= totalPages}
                onClick={() => setFilter({ page: page + 1 })}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
