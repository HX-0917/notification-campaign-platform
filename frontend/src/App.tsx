import { useQuery } from '@tanstack/react-query';
import { Bell, Plus, Radio, Send, Shield, Zap } from 'lucide-react';
import { fetchCampaigns } from './api/campaigns';
import { CampaignDetailPanel } from './components/CampaignDetailPanel';
import { CampaignListTable } from './components/CampaignListTable';
import { CreateCampaignModal } from './components/CreateCampaignModal';
import { useCampaignWebSocket } from './hooks/useCampaignWebSocket';
import { useDashboardStore } from './store/useDashboardStore';

export function App() {
  useCampaignWebSocket();

  const {
    selectedCampaignId,
    isCreateModalOpen,
    wsConnected,
    setCreateModalOpen
  } = useDashboardStore();

  const { data: overview } = useQuery({
    queryKey: ['campaigns', 'overview'],
    queryFn: () => fetchCampaigns({ page: 0, size: 50 }),
    refetchInterval: 4000
  });

  const allCampaigns = overview?.content ?? [];
  const runningCount = allCampaigns.filter((c) => c.status === 'RUNNING').length;
  const totalSent = allCampaigns.reduce((acc, c) => acc + c.sentCount, 0);
  const totalRecipients = allCampaigns.reduce((acc, c) => acc + c.totalRecipients, 0);
  const globalRate = totalRecipients === 0 ? 0 : (totalSent * 100) / totalRecipients;

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top SaaS Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <Bell className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-slate-900">NotifyOps Platform</h1>
                <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                  Multi-Tenant SaaS
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Campaign &amp; Notification Operations Console (Email • SMS • Push)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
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
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition"
            >
              <Plus className="h-4 w-4" />
              Create Campaign
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Top KPI Summary Cards */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Total Campaigns</span>
              <Send className="h-4 w-4 text-indigo-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{overview?.totalElements ?? 0}</div>
            <p className="mt-1 text-xs text-slate-500">{runningCount} currently active</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Messages Delivered</span>
              <Zap className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{totalSent.toLocaleString()}</div>
            <p className="mt-1 text-xs text-slate-500">Out of {totalRecipients.toLocaleString()} recipients</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Platform Delivery Rate</span>
              <Radio className="h-4 w-4 text-sky-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">{globalRate.toFixed(1)}%</div>
            <p className="mt-1 text-xs text-slate-500">Across Email, SMS &amp; Push channels</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Rate Limit &amp; Compliance</span>
              <Shield className="h-4 w-4 text-violet-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">100 req/min</div>
            <p className="mt-1 text-xs text-slate-500">Token Bucket + Suppression + DND active</p>
          </div>
        </section>

        {/* Feature 2: Campaign List Table */}
        <CampaignListTable />

        {/* Feature 3: Campaign Detail View */}
        <CampaignDetailPanel campaignId={selectedCampaignId} />
      </main>

      {/* Feature 1: Create Campaign Modal */}
      <CreateCampaignModal open={isCreateModalOpen} onClose={() => setCreateModalOpen(false)} />
    </div>
  );
}

export default App;
