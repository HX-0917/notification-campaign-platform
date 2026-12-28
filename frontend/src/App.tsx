import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  Bell,
  Building2,
  CheckCircle2,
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
import { fetchCampaigns, fetchTenants } from './api/campaigns';
import { CampaignDetailPanel } from './components/CampaignDetailPanel';
import { CampaignListTable } from './components/CampaignListTable';
import { CreateCampaignModal } from './components/CreateCampaignModal';
import { useCampaignWebSocket } from './hooks/useCampaignWebSocket';
import { useDashboardStore, type ActiveView } from './store/useDashboardStore';

const COMPLIANCE_RULES = [
  {
    name: 'Global Suppression',
    level: 'Recipient',
    action: 'SKIP',
    badge: 'bg-amber-100 text-amber-800',
    reason: 'Opted-out recipients in suppression_list are skipped without failing the campaign.'
  },
  {
    name: 'DND Quiet Hours',
    level: 'Channel',
    action: 'DELAY',
    badge: 'bg-purple-100 text-purple-700',
    reason: 'SMS & Push held between 10:00 PM and 8:00 AM recipient local time (unless Transactional OTP).'
  },
  {
    name: 'Tenant Credit Check',
    level: 'Tenant',
    action: 'REJECT',
    badge: 'bg-rose-100 text-rose-700',
    reason: 'Rejects campaign creation (HTTP 422) when monthly campaign or message quota is exceeded.'
  },
  {
    name: 'Message Deduplication',
    level: 'Campaign',
    action: 'DISCARD',
    badge: 'bg-slate-200 text-slate-800',
    reason: 'Exact message hash sent for the same tenant & channel within the last 5 minutes is blocked.'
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
    clearToast
  } = useDashboardStore();

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(clearToast, 4500);
    return () => clearTimeout(timer);
  }, [toast, clearToast]);

  const { data: overview } = useQuery({
    queryKey: ['campaigns', 'overview'],
    queryFn: () => fetchCampaigns({ page: 0, size: 50 }),
    refetchInterval: 4000
  });

  const { data: tenants = [] } = useQuery({
    queryKey: ['tenants'],
    queryFn: fetchTenants,
    refetchInterval: 8000
  });

  const allCampaigns = overview?.content ?? [];
  const runningCount = allCampaigns.filter((c) => c.status === 'RUNNING').length;
  const totalSent = allCampaigns.reduce((acc, c) => acc + c.sentCount, 0);
  const totalRecipients = allCampaigns.reduce((acc, c) => acc + c.totalRecipients, 0);
  const globalRate = totalRecipients === 0 ? 0 : (totalSent * 100) / totalRecipients;

  const navItems: { id: ActiveView; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'campaigns', label: 'Campaigns & Telemetry', icon: LayoutDashboard },
    { id: 'tenants', label: 'Tenants & Quotas', icon: Building2 },
    { id: 'compliance', label: 'Compliance & Rules', icon: ShieldCheck }
  ];

  const pageMeta: Record<ActiveView, { title: string; subtitle: string }> = {
    campaigns: {
      title: 'Campaigns & Telemetry',
      subtitle: 'Orchestrate multi-tenant Email, SMS & Push campaigns with live delivery monitoring'
    },
    tenants: {
      title: 'Tenants & Quotas',
      subtitle: 'Multi-tenant isolation tiers, monthly billing limits, and active message utilization'
    },
    compliance: {
      title: 'Compliance & Guardrails',
      subtitle: 'Rule Engine policies, rate limiting, circuit breaker behavior, and GDPR/SOC2 masking'
    }
  };

  const SidebarContent = (
    <div className="flex h-full flex-col bg-slate-950 text-slate-100">
      <div className="flex items-center justify-between px-5 py-5 border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-900/40">
            <Bell className="h-4.5 w-4.5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-white">NotifyOps</div>
            <div className="text-[10px] font-medium uppercase tracking-wider text-indigo-300">
              Enterprise Console
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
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
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500"
        >
          <Plus className="h-4 w-4" />
          Launch Campaign
        </button>
      </div>

      <nav className="flex-1 space-y-1 px-3">
        <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
          Workspace
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id)}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                active
                  ? 'bg-indigo-600/20 text-indigo-200 ring-1 ring-inset ring-indigo-500/30'
                  : 'text-slate-400 hover:bg-slate-900 hover:text-slate-100'
              }`}
            >
              <Icon className={`h-4 w-4 ${active ? 'text-indigo-400' : 'text-slate-500'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="m-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-300">Stream Status</span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              wsConnected ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'
            }`}
          >
            <Radio className={`h-2.5 w-2.5 ${wsConnected ? 'animate-pulse' : ''}`} />
            {wsConnected ? 'Live WS' : 'Polling'}
          </span>
        </div>
        <div className="text-[11px] text-slate-400 leading-relaxed">
          API: <span className="font-mono text-slate-300">MySQL 8 / Flyway</span>
          <br />
          Limit: <span className="font-mono text-slate-300">100 req/min/ch</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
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
                className="lg:hidden rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <h1 className="text-base font-bold tracking-tight text-slate-900 truncate">
                  {pageMeta[activeView].title}
                </h1>
                <p className="text-xs text-slate-500 truncate">
                  {pageMeta[activeView].subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <div
                className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border ${
                  wsConnected
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                <Radio className={`h-3.5 w-3.5 ${wsConnected ? 'animate-pulse text-emerald-600' : ''}`} />
                {wsConnected ? 'Live WebSocket' : 'Polling Sync'}
              </div>

              <button
                type="button"
                onClick={() => setCreateModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Create Campaign
              </button>
            </div>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          {activeView === 'campaigns' && (
            <>
              {/* KPI Strip */}
              <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span>Total Campaigns</span>
                    <span className="rounded-lg bg-indigo-50 p-1.5 text-indigo-600">
                      <Send className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="mt-3 text-2xl font-bold text-slate-900 tabular-nums">
                    {overview?.totalElements ?? 0}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{runningCount} currently active</p>
                </div>

                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span>Messages Delivered</span>
                    <span className="rounded-lg bg-emerald-50 p-1.5 text-emerald-600">
                      <Zap className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="mt-3 text-2xl font-bold text-slate-900 tabular-nums">
                    {totalSent.toLocaleString()}
                  </div>
                  <p className="mt-1 text-xs text-slate-500 tabular-nums">
                    of {totalRecipients.toLocaleString()} total recipients
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span>Platform Delivery Rate</span>
                    <span className="rounded-lg bg-sky-50 p-1.5 text-sky-600">
                      <Radio className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="mt-3 text-2xl font-bold text-slate-900 tabular-nums">
                    {globalRate.toFixed(1)}%
                  </div>
                  <p className="mt-1 text-xs text-slate-500">Email • SMS • Push channels</p>
                </div>

                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span>Active Guardrails</span>
                    <span className="rounded-lg bg-violet-50 p-1.5 text-violet-600">
                      <ShieldCheck className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="mt-3 text-2xl font-bold text-slate-900 tabular-nums">100 req/min</div>
                  <p className="mt-1 text-xs text-slate-500">Token Bucket + Suppression + DND</p>
                </div>
              </section>

              <CampaignListTable />
              <CampaignDetailPanel campaignId={selectedCampaignId} />
            </>
          )}

          {activeView === 'tenants' && (
            <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {tenants.map((t) => {
                const msgPct = Math.min(100, (t.messagesUsedThisMonth * 100) / Math.max(1, t.monthlyMessageLimit));
                const campPct = Math.min(100, (t.campaignsUsedThisMonth * 100) / Math.max(1, t.monthlyCampaignLimit));
                const overQuota = t.messagesUsedThisMonth >= t.monthlyMessageLimit || t.campaignsUsedThisMonth >= t.monthlyCampaignLimit;

                return (
                  <div
                    key={t.id}
                    className={`rounded-2xl border bg-white p-5 shadow-sm space-y-4 ${
                      overQuota ? 'border-rose-200 ring-1 ring-rose-100' : 'border-slate-200/90'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">{t.name}</h3>
                        <p className="font-mono text-xs text-slate-500 mt-0.5">{t.id}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          {t.planTier}
                        </span>
                        {overQuota && (
                          <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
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
                  </div>
                );
              })}
            </section>
          )}

          {activeView === 'compliance' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {COMPLIANCE_RULES.map((rule) => (
                  <div key={rule.name} className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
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
                ))}
              </div>

              <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm space-y-3">
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-indigo-600" />
                  <h3 className="text-sm font-bold text-slate-900">Data Privacy &amp; Reliability Controls</h3>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs text-slate-600">
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
                    <div className="font-semibold text-slate-900 mb-1">PII Log Masking</div>
                    All phone numbers (<code>+60****5678</code>), emails (<code>a***@example.com</code>), and OTP digits are masked before logging or persisting to <code>provider_notification_logs</code>.
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
                    <div className="font-semibold text-slate-900 mb-1">Idempotency Guard</div>
                    Deterministic key <code>campaignId:recipientId:channel</code> with DB unique constraints ensures zero duplicate sends even after crashes or retries.
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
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
