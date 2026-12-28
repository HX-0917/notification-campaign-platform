import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Clock3, Send, TrendingUp, Users } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fetchCampaigns } from '../api/campaigns';
import { useDashboardStore } from '../store/useDashboardStore';
import { CampaignDetailPanel } from './CampaignDetailPanel';
import { CampaignListTable } from './CampaignListTable';
import { DataState } from './DataState';
import { CampaignStatusBadge, ChannelBadge } from './StatusBadge';
import type { CampaignSummary } from '../types/campaign';

function activityByCreationDay(campaigns: CampaignSummary[]) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(today);
    day.setDate(day.getDate() - (6 - index));
    const next = new Date(day);
    next.setDate(next.getDate() + 1);
    const matching = campaigns.filter((c) => {
      const created = new Date(c.createdAt).getTime();
      return created >= day.getTime() && created < next.getTime();
    });
    return {
      day: day.toLocaleDateString(undefined, { weekday: 'short' }),
      sent: matching.reduce((sum, c) => sum + c.sentCount, 0),
      failed: matching.reduce((sum, c) => sum + c.failedCount, 0)
    };
  });
}

export function CampaignDashboard() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['campaigns', 'overview'],
    queryFn: () => fetchCampaigns({ page: 0, size: 50 }),
    refetchInterval: 4000
  });
  const { selectedCampaignId, setSelectedCampaignId } = useDashboardStore();
  const campaigns = data?.content ?? [];
  const sent = campaigns.reduce((sum, c) => sum + c.sentCount, 0);
  const recipients = campaigns.reduce((sum, c) => sum + c.totalRecipients, 0);
  const pending = campaigns.reduce((sum, c) => sum + c.pendingCount, 0);
  const metrics = [
    { label: 'Total campaigns', value: data?.totalElements ?? 0, icon: Send, tone: 'violet', note: 'All campaigns' },
    { label: 'Delivery rate', value: recipients ? `${(sent * 100 / recipients).toFixed(1)}%` : '—', icon: TrendingUp, tone: 'emerald', note: 'Latest 50 campaigns' },
    { label: 'Recipients', value: recipients.toLocaleString(), icon: Users, tone: 'blue', note: 'Latest 50 campaigns' },
    { label: 'Pending queue', value: pending.toLocaleString(), icon: Clock3, tone: 'amber', note: 'Latest 50 campaigns' }
  ];
  const inspect = (id: string) => {
    setSelectedCampaignId(id);
    window.setTimeout(() => document.getElementById('campaign-inspector')?.scrollIntoView({ behavior: 'smooth' }), 0);
  };
  return <>
    <div><h1 className="page-title">Campaign Dashboard</h1>
      <p className="page-description">Monitor and manage your notification campaigns.</p></div>
    <DataState loading={isLoading} error={isError && !data} onRetry={refetch} label="campaign overview" />
    {isError && data && <p role="alert" className="text-sm text-amber-700">Overview could not refresh. Showing the last available data.</p>}
    {data && <>
      <section aria-label="Campaign summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        {metrics.map(({ label, value, icon: Icon, tone, note }) => <div key={label} className="surface-card flex items-start gap-4 p-5">
          <span className={`metric-icon metric-${tone}`}><Icon size={22} /></span>
          <div className="min-w-0"><p className="text-sm font-medium text-[#667085]">{label}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{typeof value === 'number' ? value.toLocaleString() : value}</p>
            <p className="mt-1 text-xs text-[#667085]">{note}</p></div>
        </div>)}
      </section>
      <div className="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
        <section className="surface-card min-w-0 p-5">
          <h2 className="section-title">Campaign activity</h2>
          <p className="page-description">Last 7 days by campaign creation date</p>
          <p className="mt-1 text-xs text-[#667085]">Current sent and failed totals for the latest 50 campaigns.</p>
          <div className="mt-3 flex gap-4 text-xs text-[#667085]">
            <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#6c4cf6]" />Sent</span>
            <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-red-500" />Failed</span>
          </div>
          {campaigns.length ? <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={activityByCreationDay(campaigns)} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="#e5e6f0" strokeDasharray="3 3" />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#667085' }} />
                <YAxis allowDecimals={false} width={48} tick={{ fontSize: 11, fill: '#667085' }} />
                <Tooltip />
                <Area type="linear" dataKey="sent" name="Sent" stroke="#6C4CF6" fill="#6C4CF6" fillOpacity={0.12} />
                <Area type="linear" dataKey="failed" name="Failed" stroke="#EF4444" fill="#EF4444" fillOpacity={0.08} />
              </AreaChart>
            </ResponsiveContainer>
          </div> : <p className="empty-panel">Activity will appear after campaigns are created.</p>}
        </section>
        <section className="surface-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="section-title">Recent campaigns</h2>
            <a href="#campaign-directory" className="text-link">View all <ArrowRight size={15} /></a>
          </div>
          {campaigns.length ? <div className="mt-3 divide-y divide-[#e8e8f2]">
            {campaigns.slice(0, 5).map((c) => <button type="button" key={c.id} onClick={() => inspect(c.id)}
              className="flex w-full flex-wrap items-center justify-between gap-2 py-3 text-left hover:text-violet-700">
              <span className="min-w-0"><span className="block break-words text-sm font-semibold">{c.name}</span>
                <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#667085]">
                  {new Date(c.createdAt).toLocaleDateString()} <ChannelBadge channel={c.channel} /></span></span>
              <CampaignStatusBadge status={c.status} pendingCount={c.pendingCount} />
            </button>)}
          </div> : <p className="empty-panel">No campaigns yet. Create one to get started.</p>}
        </section>
      </div>
    </>}
    <section id="campaign-directory" className="scroll-mt-20"><CampaignListTable /></section>
    <section id="campaign-inspector" className="scroll-mt-20">
      <CampaignDetailPanel campaignId={selectedCampaignId} latestCampaignId={campaigns[0]?.id ?? null} />
    </section>
  </>;
}
