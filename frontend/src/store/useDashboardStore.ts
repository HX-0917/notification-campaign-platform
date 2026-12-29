import { create } from 'zustand';
import type { CampaignStatus, Channel } from '../types/campaign';

export type ActiveView = 'campaigns' | 'directory' | 'tenants' | 'compliance';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

interface DashboardState {
  activeView: ActiveView;
  selectedCampaignId: string | null;
  isCreateModalOpen: boolean;
  isMobileMenuOpen: boolean;
  wsConnected: boolean;
  toast: ToastMessage | null;
  tenantId: string;
  channel: Channel | '';
  status: CampaignStatus | '';
  search: string;
  page: number;
  size: number;
  setActiveView: (view: ActiveView) => void;
  setSelectedCampaignId: (id: string | null) => void;
  setCreateModalOpen: (open: boolean) => void;
  setMobileMenuOpen: (open: boolean) => void;
  setWsConnected: (connected: boolean) => void;
  showToast: (toast: Omit<ToastMessage, 'id'>) => void;
  clearToast: () => void;
  setFilter: (patch: Partial<Pick<DashboardState, 'tenantId' | 'channel' | 'status' | 'search' | 'page' | 'size'>>) => void;
  resetFilters: () => void;
}

export const useDashboardStore = create<DashboardState>((set) => ({
  activeView: 'campaigns',
  selectedCampaignId: null,
  isCreateModalOpen: false,
  isMobileMenuOpen: false,
  wsConnected: false,
  toast: null,
  tenantId: '',
  channel: '',
  status: '',
  search: '',
  page: 0,
  size: 8,
  setActiveView: (activeView) => set({ activeView, isMobileMenuOpen: false }),
  setSelectedCampaignId: (id) => set({ selectedCampaignId: id }),
  setCreateModalOpen: (open) => set({ isCreateModalOpen: open }),
  setMobileMenuOpen: (open) => set({ isMobileMenuOpen: open }),
  setWsConnected: (connected) => set({ wsConnected: connected }),
  showToast: (toast) => set({ toast: { ...toast, id: Date.now() } }),
  clearToast: () => set({ toast: null }),
  setFilter: (patch) =>
    set((state) => ({
      ...state,
      ...patch,
      page: patch.page !== undefined ? patch.page : 0
    })),
  resetFilters: () =>
    set({
      tenantId: '',
      channel: '',
      status: '',
      search: '',
      page: 0
    })
}));
