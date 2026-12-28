import { useQuery } from '@tanstack/react-query';
import {
  ChevronLeft,
  ChevronRight,
  Inbox,
  RefreshCw,
  Search
} from 'lucide-react';
import { fetchCampaigns, fetchTenants } from '../api/campaigns';
import { useDashboardStore } from '../store/useDashboardStore';
import type { CampaignStatus, Channel } from '../types/campaign';
import { CampaignStatusBadge, ChannelBadge } from './StatusBadge';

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
    resetFilters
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

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="border-b border-slate-200 px-5 py-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Campaigns</h2>
            <p className="text-xs text-slate-500">
              Click any campaign to inspect live delivery telemetry, errors, and provider DB logs
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setFilter({ search: e.target.value })}
                placeholder="Search ID, name, tenant..."
                className="w-52 rounded-xl border border-slate-300 bg-slate-50 pl-9 pr-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={tenantId}
              onChange={(e) => setFilter({ tenantId: e.target.value })}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All Tenants</option>
              {tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>

            <select
              value={channel}
              onChange={(e) => setFilter({ channel: e.target.value as Channel | '' })}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All Channels</option>
              <option value="EMAIL">EMAIL</option>
              <option value="SMS">SMS</option>
              <option value="PUSH">PUSH</option>
            </select>

            <select
              value={status}
              onChange={(e) => setFilter({ status: e.target.value as CampaignStatus | '' })}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none"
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              title="Refresh campaigns"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin text-indigo-600' : ''}`} />
              Refresh
            </button>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="p-6 space-y-3">
          {[...Array(4)].map((_, idx) => (
            <div key={idx} className="h-12 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
      ) : isError ? (
        <div className="p-8 text-center">
          <p className="text-sm font-medium text-rose-600">
            Could not load campaigns: {(error as Error)?.message || 'Backend unavailable'}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-3 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
          >
            Retry
          </button>
        </div>
      ) : campaigns.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-14 px-6 text-center">
          <div className="rounded-full bg-slate-100 p-3.5 text-slate-400 mb-3">
            <Inbox className="h-7 w-7" />
          </div>
          <h3 className="text-sm font-semibold text-slate-900">No campaigns found</h3>
          <p className="mt-1 text-xs text-slate-500 max-w-sm">
            {search || tenantId || channel || status
              ? 'No campaigns match your active filters.'
              : 'Launch your first multi-tenant campaign by uploading a recipient CSV.'}
          </p>
          {(search || tenantId || channel || status) && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-3 text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              Clear all filters
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3 font-semibold">Campaign ID &amp; Name</th>
                  <th className="px-4 py-3 font-semibold">Tenant</th>
                  <th className="px-4 py-3 font-semibold">Channel</th>
                  <th className="px-4 py-3 font-semibold text-right">Total</th>
                  <th className="px-4 py-3 font-semibold text-right">Sent</th>
                  <th className="px-4 py-3 font-semibold text-right">Failed</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {campaigns.map((c) => {
                  const selected = selectedCampaignId === c.id;
                  return (
                    <tr
                      key={c.id}
                      onClick={() => setSelectedCampaignId(c.id)}
                      className={`cursor-pointer transition ${
                        selected ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900">{c.name}</div>
                        <div className="font-mono text-[11px] text-slate-500">{c.id}</div>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium text-slate-700">{c.tenantId}</td>
                      <td className="px-4 py-3.5">
                        <ChannelBadge channel={c.channel} />
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-800">
                        {c.totalRecipients.toLocaleString()}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold text-emerald-600">
                        {c.sentCount.toLocaleString()}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold text-rose-600">
                        {c.failedCount.toLocaleString()}
                      </td>
                      <td className="px-4 py-3.5">
                        <CampaignStatusBadge status={c.status} />
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                        {new Date(c.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/60 px-5 py-3 text-xs text-slate-600">
            <span>
              Page <strong className="text-slate-900">{page + 1}</strong> of{' '}
              <strong className="text-slate-900">{Math.max(1, totalPages)}</strong> ({data?.totalElements ?? 0} total)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setFilter({ page: Math.max(0, page - 1) })}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </button>
              <button
                type="button"
                disabled={page + 1 >= totalPages}
                onClick={() => setFilter({ page: page + 1 })}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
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
