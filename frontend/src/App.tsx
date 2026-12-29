import { useEffect } from 'react';
import { AlertCircle, Bell, Building2, CheckCircle2, LayoutDashboard, Menu, Plus, Radio, Send, ShieldCheck, X } from 'lucide-react';
import { CampaignDashboard } from './components/CampaignDashboard';
import { CampaignDirectory } from './components/CampaignDirectory';
import { TenantView } from './components/TenantView';
import { ComplianceView } from './components/ComplianceView';
import { CreateCampaignModal } from './components/CreateCampaignModal';
import { useCampaignWebSocket } from './hooks/useCampaignWebSocket';
import { useDashboardStore, type ActiveView } from './store/useDashboardStore';

const navigation = [
  { id: 'campaigns', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'directory', label: 'Campaigns', icon: Send },
  { id: 'tenants', label: 'Tenants', icon: Building2 },
  { id: 'compliance', label: 'Compliance', icon: ShieldCheck }
] as const;

const headings: Record<ActiveView, { title: string; description: string }> = {
  campaigns: { title: 'Campaign Dashboard', description: 'Monitor and manage your notification campaigns.' },
  directory: { title: 'Campaigns', description: 'Search campaigns and inspect delivery details.' },
  tenants: { title: 'Tenants & Quotas', description: 'Manage tenants and monitor quota usage.' },
  compliance: { title: 'Compliance & Rules', description: 'Review system rules and campaign policies.' }
};

export function App() {
  useCampaignWebSocket();
  const { activeView, setActiveView, isMobileMenuOpen, setMobileMenuOpen, setCreateModalOpen,
    isCreateModalOpen, wsConnected, toast, clearToast } = useDashboardStore();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [activeView]);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(clearToast, 5000);
    return () => window.clearTimeout(timer);
  }, [toast, clearToast]);

  const sidebar = (
    <div className="sidebar-surface flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-6">
        <div className="flex items-center gap-3">
          <div className="brand-mark" aria-hidden="true">A</div>
          <div><div className="text-lg font-bold tracking-tight text-white">AppFuxion</div>
            <div className="text-xs text-slate-300">Campaign platform</div></div>
        </div>
        <button type="button" aria-label="Close navigation" onClick={() => setMobileMenuOpen(false)} className="rounded-lg p-2 text-slate-300 lg:hidden"><X size={19} /></button>
      </div>
      <nav aria-label="Workspace navigation" className="flex-1 space-y-1 px-3 py-6">
        <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-widest text-slate-400">Workspace</p>
        {navigation.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" aria-current={activeView === id ? 'page' : undefined}
            onClick={() => setActiveView(id)}
            className={`nav-item ${activeView === id && !isCreateModalOpen ? 'nav-item-active' : ''}`}>
            <Icon size={19} aria-hidden="true" />{label}
          </button>
        ))}
        <button type="button" onClick={() => { setMobileMenuOpen(false); setCreateModalOpen(true); }}
          className={`nav-item mt-5 ${isCreateModalOpen ? 'nav-item-active' : ''}`}><Plus size={19} />Create Campaign</button>
      </nav>
      <div className="mx-4 mb-5 rounded-xl border border-white/10 bg-white/5 p-3 text-xs text-slate-300">
        <div className="flex items-center gap-2"><span className={`h-2 w-2 rounded-full ${wsConnected ? 'bg-emerald-400' : 'bg-amber-400'}`} />
          {wsConnected ? 'Live WebSocket connected' : 'Using polling updates'}</div>
      </div>
    </div>
  );
  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[216px] lg:block">{sidebar}</aside>
      {isMobileMenuOpen && <div className="fixed inset-0 z-50 lg:hidden">
        <button type="button" aria-label="Close navigation" className="absolute inset-0 bg-slate-950/50" onClick={() => setMobileMenuOpen(false)} />
        <aside className="relative h-full w-60 max-w-full">{sidebar}</aside>
      </div>}
      <div className="min-w-0 lg:pl-[216px]">
        <main className="mx-auto max-w-[1600px] space-y-6 px-4 py-6 sm:px-7 lg:px-8 lg:py-7">
          <header className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <button type="button" aria-label="Open navigation" aria-expanded={isMobileMenuOpen} onClick={() => setMobileMenuOpen(true)}
                className="secondary-button lg:hidden"><Menu size={18} /></button>
              <div><h1 className="page-title">{headings[activeView].title}</h1>
                <p className="page-description">{headings[activeView].description}</p></div>
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden items-center gap-2 text-xs font-medium text-slate-600 sm:inline-flex">
                <Radio size={15} className={wsConnected ? 'text-emerald-600' : 'text-amber-600'} />
                {wsConnected ? 'Live connection' : 'Polling'}
              </span>
              <button type="button" className="primary-button" onClick={() => setCreateModalOpen(true)}><Plus size={17} />Create Campaign</button>
            </div>
          </header>
          {activeView === 'campaigns' && <CampaignDashboard />}
          {activeView === 'directory' && <CampaignDirectory />}
          {activeView === 'tenants' && <TenantView />}
          {activeView === 'compliance' && <ComplianceView />}
        </main>
      </div>
      <CreateCampaignModal open={isCreateModalOpen} onClose={() => setCreateModalOpen(false)} />
      {toast && <div role={toast.type === 'error' ? 'alert' : 'status'} className="fixed bottom-4 right-4 z-[60] flex max-w-sm gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-lg">
        {toast.type === 'error' ? <AlertCircle size={20} className="shrink-0 text-red-600" /> : toast.type === 'success' ? <CheckCircle2 size={20} className="shrink-0 text-emerald-600" /> : <Bell size={20} className="shrink-0 text-violet-600" />}
        <div><p className="font-semibold">{toast.title}</p><p className="text-sm text-slate-600">{toast.description}</p></div>
        <button type="button" aria-label="Dismiss notification" onClick={clearToast}><X size={16} /></button>
      </div>}
    </div>
  );
}

export function PageHeading({ title, description }: { title: string; description: string }) {
  return <div><h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
    <p className="mt-1 text-sm text-[#667085]">{description}</p></div>;
}

export default App;
