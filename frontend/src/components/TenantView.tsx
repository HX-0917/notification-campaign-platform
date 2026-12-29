import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Building2, Gauge, Send } from 'lucide-react';
import { fetchCampaigns, fetchTenants } from '../api/campaigns';
import { useDashboardStore } from '../store/useDashboardStore';
import type { Tenant } from '../types/campaign';
import { DataState } from './DataState';
import { TenantMark } from './TenantMark';

const percentFormatter = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

function formatQuotaPercent(percent: number) {
  if (percent > 0 && percent < 0.01) return '<0.01%';
  if (percent < 100 && percent >= 99.995) return '<100%';
  return `${percentFormatter.format(percent)}%`;
}

function QuotaBar({ label, used, limit }: { label: string; used: number; limit: number }) {
  const percent = limit > 0 ? used * 100 / limit : 0;
  const full = used >= limit;
  return <div className="space-y-2">
    <div className="flex flex-wrap justify-between gap-1 text-sm">
      <span className="font-medium">{label}</span>
      <span className="tabular-nums text-[#667085]">{used.toLocaleString()} / {limit.toLocaleString()}</span>
    </div>
    <div className="flex items-center gap-2">
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100}
        aria-valuenow={Math.min(100, percent)} aria-valuetext={limit > 0 ? formatQuotaPercent(percent) : 'No quota'} className="h-2 flex-1 overflow-hidden rounded-full bg-[#e8e6f5]">
        <div className={`h-full rounded-full ${full ? 'bg-red-500' : percent >= 80 ? 'bg-amber-500' : 'bg-[#6c4cf6]'}`}
          style={{ width: `${Math.min(100, percent)}%` }} />
      </div>
      <span className="text-xs font-semibold tabular-nums">{limit > 0 ? formatQuotaPercent(percent) : 'No quota'}</span>
    </div>
  </div>;
}

function TenantCard({ tenant: t }: { tenant: Tenant }) {
  const { setFilter, setActiveView } = useDashboardStore();
  const full = t.messagesUsedThisMonth >= t.monthlyMessageLimit || t.campaignsUsedThisMonth >= t.monthlyCampaignLimit;
  const high = t.messagesUsedThisMonth >= t.monthlyMessageLimit * 0.8 || t.campaignsUsedThisMonth >= t.monthlyCampaignLimit * 0.8;
  return <article className="surface-card flex min-w-0 flex-col gap-4 p-5 sm:p-6">
    <div className="flex items-center gap-3">
      <TenantMark tenantId={t.id} />
      <div className="min-w-0 flex-1"><h2 className="break-words text-lg font-bold">{t.name}</h2>
        <p className="break-words text-xs text-[#667085]">{t.id} · {t.planTier}</p></div>
    </div>
    <span className={`status-pill self-start ${full ? 'status-danger' : high ? 'status-warning' : 'status-success'}`}>
      {full ? 'Quota reached' : high ? 'High usage' : 'Quota available'}</span>
    <QuotaBar label="Monthly messages" used={t.messagesUsedThisMonth} limit={t.monthlyMessageLimit} />
    <QuotaBar label="Monthly campaigns" used={t.campaignsUsedThisMonth} limit={t.monthlyCampaignLimit} />
    <button type="button" className="secondary-button mt-auto justify-center" onClick={() => {
      setFilter({ tenantId: t.id, channel: '', status: '', search: '', page: 0 });
      setActiveView('directory');
    }}>View campaigns <ArrowRight size={15} /></button>
  </article>;
}

export function TenantView() {
  const tenants = useQuery({ queryKey: ['tenants'], queryFn: fetchTenants, refetchInterval: 8000 });
  const running = useQuery({ queryKey: ['campaigns', 'running-count'],
    queryFn: () => fetchCampaigns({ status: 'RUNNING', page: 0, size: 1 }), refetchInterval: 8000 });
  const list = tenants.data ?? [];
  const used = list.reduce((sum, t) => sum + t.messagesUsedThisMonth, 0);
  const limit = list.reduce((sum, t) => sum + t.monthlyMessageLimit, 0);
  return <>
    <DataState loading={tenants.isLoading} error={tenants.isError && !tenants.data} onRetry={tenants.refetch} label="tenants" />
    {tenants.isError && tenants.data && <p role="alert" className="text-sm text-amber-700">Showing the last available tenant data.</p>}
    {tenants.data && <>
      <section className="grid gap-4 md:grid-cols-3">
        <div className="surface-card flex gap-4 p-5"><span className="metric-icon metric-violet"><Building2 size={22} /></span>
          <div><p className="text-sm text-[#667085]">Total tenants</p><p className="text-2xl font-bold">{list.length}</p></div></div>
        <div className="surface-card flex gap-4 p-5"><span className="metric-icon metric-emerald"><Gauge size={22} /></span>
          <div className="min-w-0 flex-1"><p className="text-sm text-[#667085]">Monthly message usage</p>
            <p className="text-xl font-bold tabular-nums">{used.toLocaleString()} / {limit.toLocaleString()}</p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#e8e6f5]"><div className="h-full rounded-full bg-[#6c4cf6]"
              style={{ width: `${limit ? Math.min(100, used * 100 / limit) : 0}%` }} /></div></div></div>
        <div className="surface-card flex gap-4 p-5"><span className="metric-icon metric-blue"><Send size={22} /></span>
          <div><p className="text-sm text-[#667085]">Running campaigns</p>
            {running.isLoading ? <p className="text-sm">Loading…</p> : running.isError && !running.data
              ? <button className="text-link" onClick={() => running.refetch()}>Retry count</button>
              : <p className="text-2xl font-bold">{running.data?.totalElements.toLocaleString() ?? '—'}</p>}</div></div>
      </section>
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {list.map((t) => <TenantCard key={t.id} tenant={t} />)}
      </section>
      {!list.length && <p className="empty-panel">No tenants are available.</p>}
    </>}
  </>;
}
