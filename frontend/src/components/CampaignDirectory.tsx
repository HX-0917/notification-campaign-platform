import { useDashboardStore } from '../store/useDashboardStore';
import { CampaignListTable } from './CampaignListTable';
import { CampaignDetailPanel } from './CampaignDetailPanel';

export function CampaignDirectory() {
  const selectedCampaignId = useDashboardStore((state) => state.selectedCampaignId);
  return <>
    <CampaignListTable />
    <section id="campaign-inspector" className="scroll-mt-5">
      <CampaignDetailPanel campaignId={selectedCampaignId} />
    </section>
  </>;
}
