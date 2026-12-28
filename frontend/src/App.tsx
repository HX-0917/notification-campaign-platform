import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  Building2,
  CheckCircle2,
  Cpu,
  Database,
  Gauge,
  LayoutDashboard,
  Lock,
  Menu,
  Plus,
  Radio,
  Send,
  ShieldCheck,
  X,
  Zap
} from 'lucide-react';
import { fetchCampaigns, fetchSuppressionList, fetchTenants } from './api/campaigns';
import { CampaignDetailPanel } from './components/CampaignDetailPanel';
import { CampaignListTable } from './components/CampaignListTable';
import { CreateCampaignModal } from './components/CreateCampaignModal';
import { DataState } from './components/DataState';
import { ChannelBadge } from './components/StatusBadge';
import { useCampaignWebSocket } from './hooks/useCampaignWebSocket';
import { useDashboardStore, type ActiveView } from './store/useDashboardStore';

type RuleId = 'suppression' | 'dnd' | 'credit' | 'dedup';

const COMPLIANCE_RULES: {
  id: RuleId;
  name: string;
  level: string;
  action: string;
  ctaLabel: string;
  badge: string;
  reason: string;
  policyDetails: string[];
}[] = [
  {
    id: 'suppression',
    name: 'Global Suppression',
    level: 'Recipient',
    action: 'SKIP',
    ctaLabel: 'Inspect suppression',
    badge: 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/25',
    reason: 'Opted-out recipients in suppression_list are skipped without failing the campaign.',
    policyDetails: [
      'Checked before enqueuing every NotificationJob against tenant + externalRecipientId + channel.',
      'Matched recipients are marked SKIPPED (not FAILED) so delivery health alerts are not skewed.',
      'Data is loaded once per campaign ingestion batch for O(1) lookup speed.'
    ]
  },
  {
    id: 'dnd',
    name: 'DND Quiet Hours',
    level: 'Channel',
    action: 'DELAY',
    ctaLabel: 'Inspect quiet hours',
    badge: 'bg-purple-50 text-purple-800 ring-1 ring-inset ring-purple-600/25',
    reason: 'SMS & Push held between 10:00 PM and 8:00 AM recipient local time (unless Transactional OTP).',
    policyDetails: [
      'Active window: 22:00 – 08:00 in each recipient timezone (default Asia/Kuala_Lumpur).',
      'Applies to promotional SMS and PUSH campaigns; EMAIL is exempt.',
      'Transactional flag (OTP / security alert) bypasses DND immediately.'
    ]
  },
  {
    id: 'credit',
    name: 'Tenant Credit Check',
    level: 'Tenant',
    action: 'REJECT',
    ctaLabel: 'Inspect quota policy',
    badge: 'bg-rose-50 text-rose-800 ring-1 ring-inset ring-rose-600/25',
    reason: 'Rejects campaign creation (HTTP 422) when monthly campaign or message quota is exceeded.',
    policyDetails: [
      'Validates both monthly_campaign_limit and monthly_message_limit inside the ingestion transaction.',
      'Test with tenant-quota-exceeded in Create Campaign to observe HTTP 422 enforcement.',
      'Usage increments atomically only after streaming CSV validation succeeds.'
    ]
  },
  {
    id: 'dedup',
    name: 'Message Deduplication',
    level: 'Campaign',
    action: 'DISCARD',
    ctaLabel: 'Inspect deduplication',
    badge: 'bg-slate-100 text-slate-800 ring-1 ring-inset ring-slate-300/80',
    reason: 'Exact message hash sent for the same tenant & channel within the last 5 minutes is blocked.',
    policyDetails: [
      'Computes SHA-256 over channel + trimmed messageTemplate on campaign creation.',
      'Queries indexed (tenant_id, channel, message_hash, created_at) for recent 5-minute duplicates.',
      'Separate per-recipient idempotencyKey (campaignId:recipientId:channel) prevents retry duplicates.'
    ]
  }
];

export function App() {
  useCampaignWebSocket();

  const {
    activeView,
    selectedCampaignId,
    isCreateModalOpen,
    isMobileMenuOpen,
    wsConnected,
    toast,
    setActiveView,
    setCreateModalOpen,
    setMobileMenuOpen,
    setFilter,
    clearToast
  } = useDashboardStore();

  const [selectedRuleId, setSelectedRuleId] = useState<RuleId>('suppression');
  const ruleInspector = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(clearToast, 4500);
    return () => clearTimeout(timer);
  }, [toast, clearToast]);

  const { data: overview, isLoading: overviewLoading, isError: overviewError, refetch: refetchOverview } = useQuery({
    queryKey: ['campaigns', 'overview'],
    queryFn: () => fetchCampaigns({ page: 0, size: 50 }),
    refetchInterval: 4000
  });

  const { data: tenants = [], isLoading: tenantsLoading, isError: tenantsError, refetch: refetchTenants } = useQuery({
    queryKey: ['tenants'],
    queryFn: fetchTenants,
    refetchInterval: 8000
  });

  const { data: suppressionList = [], isLoading: suppressionLoading, isError: suppressionError, refetch: refetchSuppression } = useQuery({
    queryKey: ['suppression-list'],
    queryFn: fetchSuppressionList,
    enabled: activeView === 'compliance'
  });

  const allCampaigns = overview?.content ?? [];
  const runningCount = allCampaigns.filter((c) => c.status === 'RUNNING').length;
  const totalSent = allCampaigns.reduce((acc, c) => acc + c.sentCount, 0);
  const totalRecipients = allCampaigns.reduce((acc, c) => acc + c.totalRecipients, 0);
  const globalRate = totalRecipients === 0 ? 0 : (totalSent * 100) / totalRecipients;

  // Tenant aggregate metrics
  const totalMessagesUsed = tenants.reduce((sum, t) => sum + t.messagesUsedThisMonth, 0);
  const totalMessageLimit = tenants.reduce((sum, t) => sum + t.monthlyMessageLimit, 0);
  const remainingQuota = Math.max(0, totalMessageLimit - totalMessagesUsed);
  const utilizationPct = totalMessageLimit === 0 ? 0 : (totalMessagesUsed * 100) / totalMessageLimit;

  const activeRule = COMPLIANCE_RULES.find((r) => r.id === selectedRuleId) ?? COMPLIANCE_RULES[0];

  const navItems: { id: ActiveView; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'campaigns', label: 'Campaign Dashboard', icon: LayoutDashboard },
    { id: 'tenants', label: 'Tenants & Quotas', icon: Building2 },
    { id: 'compliance', label: 'Compliance & Rules', icon: ShieldCheck }
  ];

  const pageMeta: Record<ActiveView, { title: string; subtitle: string }> = {
    campaigns: {
      title: 'Campaign Dashboard',
      subtitle: 'Monitor delivery and manage campaigns across channels.'
    },
    tenants: {
      title: 'Tenants & Quotas',
      subtitle: 'Review monthly usage and available capacity for each tenant.'
    },
    compliance: {
      title: 'Compliance & Rules',
      subtitle: 'Explore campaign policies and recipient suppression records.'
    }
  };

  const handleViewTenantCampaigns = (tenantId: string) => {
    setFilter({ tenantId, channel: '', status: '', search: '', page: 0 });
    setActiveView('campaigns');
  };

  const SidebarContent = (
    <div className="sidebar-surface flex h-full flex-col text-slate-100 border-r border-slate-800/70">
      <div className="flex items-center justify-between px-5 py-5 border-b border-white/[0.06]">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 text-white shadow-lg shadow-indigo-950/60 ring-1 ring-white/15">
            <Bell className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-white">NotifyOps</div>
            <div className="text-[10px] font-medium uppercase tracking-wider text-indigo-300/90">
              Operations Console
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="p-4">
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            setCreateModalOpen(true);
          }}
          className="btn-primary w-full gap-2 rounded-xl px-4 py-2.5 text-sm"
        >
          <Plus className="h-4 w-4" />
          Launch Campaign
        </button>
      </div>

      <nav className="flex-1 space-y-1 px-3">
        <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-400/80">
          Workspace
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => setActiveView(item.id)}
              className={`relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150 ${
                active
                  ? 'bg-indigo-500/15 text-white ring-1 ring-inset ring-indigo-400/30'
                  : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100'
              }`}
            >
              {active && (
                <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-indigo-400" />
              )}
              <Icon className={`h-4 w-4 ${active ? 'text-indigo-300' : 'text-slate-500'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="m-3 rounded-xl border border-white/[0.08] bg-white/[0.04] p-3.5 space-y-2.5 backdrop-blur-sm">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-200">Stream Status</span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${
              wsConnected
                ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/30'
                : 'bg-amber-500/15 text-amber-300 ring-amber-400/30'
            }`}
          >
            <Radio className={`h-2.5 w-2.5 ${wsConnected ? 'animate-pulse' : ''}`} />
            {wsConnected ? 'Live WS' : 'Polling'}
          </span>
        </div>
        <div className="text-[11px] text-slate-400 leading-relaxed">
          DB: <span className="font-mono text-slate-200">MySQL 8 / Flyway</span>
          <br />
          Limit: <span className="font-mono text-slate-200">100 req/min/ch</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f6f8fb] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col z-40">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-64 max-w-full flex flex-col">{SidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation"
                aria-expanded={isMobileMenuOpen}
                className="lg:hidden rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <span className="text-sm font-semibold text-slate-700">Operations workspace</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <div
                className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border ${
                  wsConnected
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                <Radio className={`h-3.5 w-3.5 ${wsConnected ? 'animate-pulse text-emerald-600' : ''}`} />
                {wsConnected ? 'Live WebSocket' : 'Polling Sync'}
              </div>

              <button
                type="button"
                onClick={() => setCreateModalOpen(true)}
                className="btn-primary gap-1.5 px-3.5 py-2 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                Create Campaign
              </button>
            </div>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-4 py-6 sm:px-6 lg:px-8">
          <div className="pb-1">
            <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-indigo-600">Workspace</p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">{pageMeta[activeView].title}</h1>
            <p className="mt-1 text-sm text-slate-600">{pageMeta[activeView].subtitle}</p>
          </div>
          {activeView === 'campaigns' && (
            <>
              <DataState loading={overviewLoading} error={overviewError} onRetry={refetchOverview} label="campaign overview" />
              {/* KPI Strip */}
              {!overviewLoading && !overviewError && <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                <div className="saas-card saas-card-hover p-5">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span>Total Campaigns</span>
                    <span className="rounded-lg bg-indigo-50 p-1.5 text-indigo-600 ring-1 ring-inset ring-indigo-600/10">
                      <Send className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                    {overview?.totalElements ?? 0}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{runningCount} running in latest 50</p>
                </div>

                <div className="saas-card saas-card-hover p-5">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span>Messages Delivered</span>
                    <span className="rounded-lg bg-emerald-50 p-1.5 text-emerald-600 ring-1 ring-inset ring-emerald-600/10">
                      <Zap className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                    {totalSent.toLocaleString()}
                  </div>
                  <p className="mt-1 text-xs text-slate-500 tabular-nums">
                    of {totalRecipients.toLocaleString()} recipients in latest 50
                  </p>
                </div>

                <div className="saas-card saas-card-hover p-5">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span>Delivery Rate</span>
                    <span className="rounded-lg bg-sky-50 p-1.5 text-sky-600 ring-1 ring-inset ring-sky-600/10">
                      <Radio className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                    {globalRate.toFixed(1)}%
                  </div>
                  <p className="mt-1 text-xs text-slate-500">Sent / recipients in latest 50</p>
                </div>

                <div className="saas-card saas-card-hover p-5">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span>Active Guardrails</span>
                    <span className="rounded-lg bg-violet-50 p-1.5 text-violet-600 ring-1 ring-inset ring-violet-600/10">
                      <ShieldCheck className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">100 req/min</div>
                  <p className="mt-1 text-xs text-slate-500">Token Bucket + Suppression + DND</p>
                </div>
              </section>}

              <CampaignListTable />

              <CampaignDetailPanel
                campaignId={selectedCampaignId}
                latestCampaignId={allCampaigns[0]?.id ?? null}
              />

              {/* System Health Overview */}
              <section className="saas-card p-5">
                <div className="flex items-center justify-between mb-3.5">
                  <h2 className="text-sm font-semibold text-slate-900">Platform Configuration</h2>
                  <span className="text-xs text-slate-500">Configuration reference</span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                  <div className="flex items-start gap-3 rounded-xl bg-[#f6f8fb] border border-slate-200/70 p-3.5">
                    <Database className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-slate-900">MySQL 8 + Flyway</div>
                      <div className="text-slate-500 mt-0.5">Persistence and migrations</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 rounded-xl bg-[#f6f8fb] border border-slate-200/70 p-3.5">
                    <Cpu className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-slate-900">Partitioned Workers</div>
                      <div className="text-slate-500 mt-0.5">4 threads • 20,000 queue cap</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 rounded-xl bg-[#f6f8fb] border border-slate-200/70 p-3.5">
                    <Gauge className="h-4 w-4 text-sky-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-slate-900">Token Bucket Limiter</div>
                      <div className="text-slate-500 mt-0.5">100 req/min per channel</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 rounded-xl bg-[#f6f8fb] border border-slate-200/70 p-3.5">
                    <ShieldCheck className="h-4 w-4 text-violet-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-slate-900">Transactional Outbox</div>
                      <div className="text-slate-500 mt-0.5">500ms relay • Idempotency ON</div>
                    </div>
                  </div>
                </div>
              </section>
            </>
          )}

          {activeView === 'tenants' && (
            <div className="space-y-5">
              <DataState loading={tenantsLoading} error={tenantsError} onRetry={refetchTenants} label="tenants" />
              {!tenantsLoading && !tenantsError && tenants.length === 0 && <p className="saas-card p-6 text-sm text-slate-600">No tenants are available.</p>}
              {!tenantsLoading && !tenantsError && <>
              {/* Summary KPI Strip */}
              <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="saas-card saas-card-hover p-5">
                  <div className="text-xs font-medium text-slate-500">Active Tenants</div>
                  <div className="mt-2 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">{tenants.length}</div>
                  <p className="mt-1 text-xs text-slate-500">Logically isolated schemas</p>
                </div>
                <div className="saas-card saas-card-hover p-5">
                  <div className="text-xs font-medium text-slate-500">Total Messages Used</div>
                  <div className="mt-2 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                    {totalMessagesUsed.toLocaleString()}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">Current billing cycle</p>
                </div>
                <div className="saas-card saas-card-hover p-5">
                  <div className="text-xs font-medium text-slate-500">Remaining Monthly Quota</div>
                  <div className="mt-2 text-2xl font-bold tracking-tight text-emerald-700 tabular-nums">
                    {remainingQuota.toLocaleString()}
                  </div>
                  <p className="mt-1 text-xs text-slate-500 tabular-nums">
                    of {totalMessageLimit.toLocaleString()} total allocation
                  </p>
                </div>
                <div className="saas-card saas-card-hover p-5">
                  <div className="text-xs font-medium text-slate-500">Overall Utilization</div>
                  <div className="mt-2 text-2xl font-bold tracking-tight text-indigo-700 tabular-nums">
                    {utilizationPct.toFixed(2)}%
                  </div>
                  <p className="mt-1 text-xs text-slate-500">Across all tenant tiers</p>
                </div>
              </section>

              {/* Tenant Cards */}
              <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {tenants.map((t) => {
                  const msgPct = Math.min(100, (t.messagesUsedThisMonth * 100) / Math.max(1, t.monthlyMessageLimit));
                  const campPct = Math.min(100, (t.campaignsUsedThisMonth * 100) / Math.max(1, t.monthlyCampaignLimit));
                  const overQuota = t.messagesUsedThisMonth >= t.monthlyMessageLimit || t.campaignsUsedThisMonth >= t.monthlyCampaignLimit;

                  return (
                    <div
                      key={t.id}
                      className={`saas-card saas-card-hover p-5 space-y-4 ${
                        overQuota ? 'border-rose-200 ring-1 ring-rose-100' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">{t.name}</h3>
                          <p className="font-mono text-xs text-slate-500 mt-0.5">{t.id}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 ring-1 ring-inset ring-slate-200/80">
                            {t.planTier}
                          </span>
                          {overQuota && (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800 ring-1 ring-inset ring-rose-600/25">
                              <span className="h-1.5 w-1.5 rounded-full bg-rose-600" />
                              Quota Full
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="space-y-3">
                        <div>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-slate-500 font-medium">Monthly Messages</span>
                            <span className="font-mono text-slate-700 tabular-nums">
                              {t.messagesUsedThisMonth.toLocaleString()} / {t.monthlyMessageLimit.toLocaleString()}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full rounded-full ${overQuota ? 'bg-rose-500' : 'bg-indigo-600'}`}
                              style={{ width: `${msgPct}%` }}
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-slate-500 font-medium">Monthly Campaigns</span>
                            <span className="font-mono text-slate-700 tabular-nums">
                              {t.campaignsUsedThisMonth} / {t.monthlyCampaignLimit}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full rounded-full ${overQuota ? 'bg-rose-500' : 'bg-emerald-500'}`}
                              style={{ width: `${campPct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                      <button type="button" onClick={() => handleViewTenantCampaigns(t.id)}
                        className="inline-flex items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100">
                        View campaigns <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </section>

              {/* Tenant Quota Directory Table */}
              <section className="saas-card overflow-hidden">
                <div className="border-b border-slate-200/80 px-5 py-4">
                  <h2 className="text-sm font-semibold text-slate-900">Tenant Quota Directory</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Jump directly to any tenant&apos;s filtered campaigns
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                      <tr>
                        <th className="px-5 py-3 font-semibold">Tenant</th>
                        <th className="px-4 py-3 font-semibold">Tier</th>
                        <th className="px-4 py-3 font-semibold text-right">Campaigns Used</th>
                        <th className="px-4 py-3 font-semibold text-right">Remaining Msgs</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-5 py-3 font-semibold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {tenants.map((t) => {
                        const rem = Math.max(0, t.monthlyMessageLimit - t.messagesUsedThisMonth);
                        const over = t.messagesUsedThisMonth >= t.monthlyMessageLimit || t.campaignsUsedThisMonth >= t.monthlyCampaignLimit;
                        return (
                          <tr key={t.id} className="hover:bg-slate-50/80">
                            <td className="px-5 py-3.5">
                              <div className="font-semibold text-slate-900">{t.name}</div>
                              <div className="font-mono text-[11px] text-slate-400">{t.id}</div>
                            </td>
                            <td className="px-4 py-3.5">
                              <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">{t.planTier}</span>
                            </td>
                            <td className="px-4 py-3.5 text-right font-mono text-slate-700 tabular-nums">
                              {t.campaignsUsedThisMonth} / {t.monthlyCampaignLimit}
                            </td>
                            <td className="px-4 py-3.5 text-right font-mono font-semibold text-slate-800 tabular-nums">
                              {rem.toLocaleString()}
                            </td>
                            <td className="px-4 py-3.5">
                              {over ? (
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800 ring-1 ring-inset ring-rose-600/25">
                                  <span className="h-1.5 w-1.5 rounded-full bg-rose-600" />
                                  Limit Reached
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-600/25">
                                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                                  Active
                                </span>
                              )}
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <button
                                type="button"
                                onClick={() => handleViewTenantCampaigns(t.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-indigo-600 hover:bg-indigo-50 hover:border-indigo-200 transition"
                              >
                                View Campaigns
                                <ArrowRight className="h-3 w-3" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
              </>}
            </div>
          )}

          {activeView === 'compliance' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {COMPLIANCE_RULES.map((rule) => {
                  const active = selectedRuleId === rule.id;
                  return (
                    <div
                      key={rule.id}
                      className={`saas-card saas-card-hover p-5 flex flex-col justify-between gap-4 ${
                        active ? 'border-indigo-500 ring-2 ring-indigo-500/15' : ''
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <h3 className="text-sm font-bold text-slate-900">{rule.name}</h3>
                          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${rule.badge}`}>
                            {rule.action}
                          </span>
                        </div>
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-2">
                          Scope: {rule.level} Level
                        </p>
                        <p className="text-xs text-slate-600 leading-relaxed">{rule.reason}</p>
                      </div>
                      <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                        <span className="text-[11px] text-slate-500 font-semibold">{rule.level} policy</span>
                        <button
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setSelectedRuleId(rule.id);
                            ruleInspector.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }}
                          className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                            active
                              ? 'btn-primary'
                              : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200'
                          }`}
                        >
                          {rule.ctaLabel}
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Interactive Policy Inspector */}
              <section ref={ruleInspector} className="saas-card overflow-hidden scroll-mt-20">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-slate-50/80 px-5 py-4">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{activeRule.name} — Policy Details</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Policy reference and available records
                    </p>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${activeRule.badge}`}>
                    Action: {activeRule.action}
                  </span>
                </div>

                <div className="p-5 space-y-4">
                  <ul className="space-y-2 text-xs text-slate-700">
                    {activeRule.policyDetails.map((line, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>

                  {selectedRuleId === 'suppression' && (
                    <div className="rounded-xl border border-slate-200 overflow-hidden">
                      <div className="bg-slate-50 px-4 py-2 text-[11px] font-semibold text-slate-700 border-b border-slate-200">
                        Live Global Suppression List ({suppressionList.length} records from MySQL)
                      </div>
                      <DataState loading={suppressionLoading} error={suppressionError} onRetry={refetchSuppression} label="suppression records" />
                      {!suppressionLoading && !suppressionError && <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-50/70 text-slate-500 border-b border-slate-200">
                            <tr>
                              <th className="px-4 py-2 font-semibold">Tenant ID</th>
                              <th className="px-4 py-2 font-semibold">Recipient ID</th>
                              <th className="px-4 py-2 font-semibold">Channel</th>
                              <th className="px-4 py-2 font-semibold">Reason</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {suppressionList.length === 0 ? (
                              <tr>
                                <td colSpan={4} className="px-4 py-6 text-center text-slate-400">
                                  No suppression entries found.
                                </td>
                              </tr>
                            ) : (
                              suppressionList.map((entry) => (
                                <tr key={entry.id} className="hover:bg-slate-50/70">
                                  <td className="px-4 py-2.5 font-mono text-slate-700">{entry.tenantId}</td>
                                  <td className="px-4 py-2.5 font-mono font-semibold text-slate-900">{entry.externalRecipientId}</td>
                                  <td className="px-4 py-2.5">
                                    <ChannelBadge channel={entry.channel} />
                                  </td>
                                  <td className="px-4 py-2.5 text-slate-600">{entry.reason}</td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>}
                    </div>
                  )}
                </div>
              </section>

              <div className="saas-card p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-indigo-600" />
                  <h3 className="text-sm font-bold text-slate-900">Data Privacy &amp; Reliability Controls</h3>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs text-slate-600">
                  <div className="rounded-xl bg-[#f6f8fb] border border-slate-200/80 p-3.5">
                    <div className="font-semibold text-slate-900 mb-1">PII Log Masking</div>
                    All phone numbers (<code>+60****5678</code>), emails (<code>a***@example.com</code>), and OTP digits are masked before logging or persisting to <code>provider_notification_logs</code>.
                  </div>
                  <div className="rounded-xl bg-[#f6f8fb] border border-slate-200/80 p-3.5">
                    <div className="font-semibold text-slate-900 mb-1">Idempotency Guard</div>
                    Deterministic key <code>campaignId:recipientId:channel</code> with DB unique constraints ensures zero duplicate sends even after crashes or retries.
                  </div>
                  <div className="rounded-xl bg-[#f6f8fb] border border-slate-200/80 p-3.5">
                    <div className="font-semibold text-slate-900 mb-1">Transactional Outbox</div>
                    Domain events commit atomically with campaign creation before the scheduler dispatches jobs into the 4 bounded partition queues.
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Toast Feedback */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border border-slate-200 bg-white p-4 shadow-xl flex items-start gap-3">
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
          ) : toast.type === 'error' ? (
            <AlertCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
          ) : (
            <Bell className="h-5 w-5 text-indigo-600 shrink-0 mt-0.5" />
          )}
          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold text-slate-900">{toast.title}</div>
            {toast.description && (
              <div className="text-[11px] text-slate-500 mt-0.5 break-words">{toast.description}</div>
            )}
          </div>
          <button type="button" onClick={clearToast} className="text-slate-400 hover:text-slate-600">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <CreateCampaignModal open={isCreateModalOpen} onClose={() => setCreateModalOpen(false)} />
    </div>
  );
}

export default App;
