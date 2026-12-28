import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Clock3, CopyCheck, ShieldCheck, Users, Wallet } from 'lucide-react';
import { fetchSuppressionList } from '../api/campaigns';
import { ChannelBadge } from './StatusBadge';
import { DataState } from './DataState';

const rules = [
  { id: 'suppression', name: 'Global suppression', icon: ShieldCheck, action: 'Skip',
    description: 'Suppressed recipients are skipped during campaign ingestion.',
    details: 'Suppression is checked using the tenant, recipient ID and channel. Skipped recipients are counted separately from failures.' },
  { id: 'dnd', name: 'DND quiet hours', icon: Clock3, action: 'Delay',
    description: 'Promotional SMS and Push are held during recipient quiet hours.',
    details: 'The quiet window is 22:00–08:00 in the recipient time zone, with Asia/Kuala_Lumpur as the default. Email and transactional campaigns are exempt.' },
  { id: 'dedup', name: 'Message deduplication', icon: CopyCheck, action: 'Discard',
    description: 'Recent duplicate messages for the same tenant and channel are rejected.',
    details: 'The campaign rule checks the message template and channel against recent campaigns within five minutes. Recipient jobs also use idempotency keys for retries.' },
  { id: 'credit', name: 'Tenant credit check', icon: Wallet, action: 'Reject',
    description: 'Campaign creation is rejected when monthly quotas are exceeded.',
    details: 'The backend checks monthly campaign and message limits during ingestion. Review usage in Tenants & Quotas before launching a campaign.' },
  { id: 'tenant', name: 'Tenant isolation', icon: Users, action: 'Scope',
    description: 'Campaigns and quota usage are associated with a tenant.',
    details: 'Each campaign is created for a selected tenant. Campaign and suppression records include tenant IDs, and the campaign directory can be filtered by tenant.' }
] as const;

export function ComplianceView() {
  const [selected, setSelected] = useState<(typeof rules)[number]['id']>('suppression');
  const suppression = useQuery({ queryKey: ['suppression-list'], queryFn: fetchSuppressionList });
  const rule = rules.find((item) => item.id === selected)!;
  return <>
    <div><h1 className="page-title">Compliance & Rules</h1>
      <p className="page-description">Review the policies applied during campaign processing.</p></div>
    <section aria-label="Policy overview" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {rules.slice(0, 4).map(({ id, name, icon: Icon, action, description }) =>
        <button type="button" key={id} aria-pressed={selected === id} onClick={() => setSelected(id)}
          className={`surface-card space-y-3 p-5 text-left transition hover:border-violet-400 ${selected === id ? 'border-[#6c4cf6] ring-1 ring-[#6c4cf6]' : ''}`}>
          <span className="metric-icon metric-violet"><Icon size={22} /></span>
          <span className="block text-base font-bold">{name}</span>
          <span className="status-pill status-success">{action}</span>
          <span className="block text-sm text-[#667085]">{description}</span>
        </button>)}
    </section>
    <section className="surface-card overflow-hidden">
      <div className="border-b border-[#e5e6f0] p-5"><h2 className="section-title">Rule details</h2>
        <p className="page-description">Select a policy to read how it is applied. These policies are informational.</p></div>
      <div className="divide-y divide-[#e5e6f0]">
        {rules.map(({ id, name, icon: Icon, action, description }) => <button type="button" key={id}
          aria-pressed={selected === id} onClick={() => setSelected(id)}
          className={`flex w-full flex-wrap items-center gap-3 px-5 py-4 text-left ${selected === id ? 'bg-violet-50' : 'hover:bg-slate-50'}`}>
          <Icon size={19} className="shrink-0 text-[#6c4cf6]" />
          <span className="min-w-40 font-semibold">{name}</span>
          <span className="flex-1 text-sm text-[#667085]">{description}</span>
          <span className="status-pill status-neutral">{action}</span>
        </button>)}
      </div>
      <div className="border-t border-[#e5e6f0] bg-[#f7f7fc] p-5">
        <h3 className="font-semibold">{rule.name}</h3><p className="mt-1 text-sm text-[#667085]">{rule.details}</p>
      </div>
    </section>
    {selected === 'suppression' && <section className="surface-card overflow-hidden">
      <div className="border-b border-[#e5e6f0] p-5"><h2 className="section-title">Suppression records</h2>
        <p className="page-description">Recipient records returned by the platform.</p></div>
      <DataState loading={suppression.isLoading} error={suppression.isError && !suppression.data}
        onRetry={suppression.refetch} label="suppression records" />
      {suppression.isError && suppression.data && <p role="alert" className="p-4 text-sm text-amber-700">Showing the last available records.</p>}
      {suppression.data?.length === 0 && <p className="empty-panel">No suppression records found.</p>}
      <div className="divide-y divide-[#e5e6f0]">
        {suppression.data?.map((entry) => <article key={entry.id} className="flex flex-wrap items-center gap-3 p-4">
          <div className="min-w-0 flex-1"><p className="break-all font-semibold">{entry.externalRecipientId}</p>
            <p className="break-all text-sm text-[#667085]">{entry.tenantId} · {entry.reason}</p></div>
          <ChannelBadge channel={entry.channel} />
        </article>)}
      </div>
    </section>}
  </>;
}
