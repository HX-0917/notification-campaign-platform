import { create } from 'zustand';

interface MobileState {
  isUnlocked: boolean;
  activeTab: 'health' | 'preview';
  isOfflineFallback: boolean;
  alertedCampaignIds: string[];
  setUnlocked: (unlocked: boolean) => void;
  setActiveTab: (tab: 'health' | 'preview') => void;
  setOfflineFallback: (offline: boolean) => void;
  markAlerted: (campaignId: string) => void;
}

export const useMobileStore = create<MobileState>((set) => ({
  isUnlocked: false,
  activeTab: 'health',
  isOfflineFallback: false,
  alertedCampaignIds: [],
  setUnlocked: (isUnlocked) => set({ isUnlocked }),
  setActiveTab: (activeTab) => set({ activeTab }),
  setOfflineFallback: (isOfflineFallback) => set({ isOfflineFallback }),
  markAlerted: (campaignId) =>
    set((state) => ({
      alertedCampaignIds: state.alertedCampaignIds.includes(campaignId)
        ? state.alertedCampaignIds
        : [...state.alertedCampaignIds, campaignId]
    }))
}));
