import { create } from 'zustand';
import type { CampaignStatus, Channel } from '../types/campaign';

interface DashboardState {
  selectedCampaignId: string | null;
  isCreateModalOpen: boolean;
  wsConnected: boolean;
  tenantId: string;
  channel: Channel | '';
  status: CampaignStatus | '';
  search: string;
  page: number;
  size: number;
  setSelectedCampaignId: (id: string | null) => void;
  setCreateModalOpen: (open: boolean) => void;
  setWsConnected: (connected: boolean) => void;
  setFilter: (patch: Partial<Pick<DashboardState, 'tenantId' | 'channel' | 'status' | 'search' | 'page' | 'size'>>) => void;
  resetFilters: () => void;
}

export const useDashboardStore = create<DashboardState>((set) => ({
  selectedCampaignId: null,
  isCreateModalOpen: false,
  wsConnected: false,
  tenantId: '',
  channel: '',
  status: '',
  search: '',
  page: 0,
  size: 8,
  setSelectedCampaignId: (id) => set({ selectedCampaignId: id }),
  setCreateModalOpen: (open) => set({ isCreateModalOpen: open }),
  setWsConnected: (connected) => set({ wsConnected: connected }),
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
