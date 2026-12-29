import { create } from 'zustand';

export interface PushPreviewDraft {
  campaignId?: string;
  tenantLabel: string;
  title: string;
  body: string;
  recipientId: string;
  recipientName: string;
  email: string;
  phone: string;
}

interface MobileState {
  isUnlocked: boolean;
  activeTab: 'health' | 'preview';
  isOfflineFallback: boolean;
  alertedCampaignIds: string[];
  previewDraft: PushPreviewDraft | null;
  setUnlocked: (unlocked: boolean) => void;
  setActiveTab: (tab: 'health' | 'preview') => void;
  setOfflineFallback: (offline: boolean) => void;
  markAlerted: (campaignId: string) => void;
  openPushPreview: (draft: PushPreviewDraft) => void;
  clearPreviewDraft: () => void;
}

export const useMobileStore = create<MobileState>((set) => ({
  isUnlocked: false,
  activeTab: 'health',
  isOfflineFallback: false,
  alertedCampaignIds: [],
  previewDraft: null,
  setUnlocked: (isUnlocked) => set({ isUnlocked }),
  setActiveTab: (activeTab) => set({ activeTab }),
  setOfflineFallback: (isOfflineFallback) => set({ isOfflineFallback }),
  markAlerted: (campaignId) =>
    set((state) => ({
      alertedCampaignIds: state.alertedCampaignIds.includes(campaignId)
        ? state.alertedCampaignIds
        : [...state.alertedCampaignIds, campaignId]
    })),
  openPushPreview: (previewDraft) => set({ previewDraft, activeTab: 'preview' }),
  clearPreviewDraft: () => set({ previewDraft: null })
}));
