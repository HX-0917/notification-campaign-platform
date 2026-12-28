import type { CampaignSummary } from '../types/campaign';

export function DeliveryProgress({ campaign }: { campaign: CampaignSummary }) {
  const total = campaign.totalRecipients;
  const processed = campaign.sentCount + campaign.failedCount + campaign.skippedCount;
  const percent = total > 0 ? Math.min(100, Math.round(processed * 100 / total)) : 0;
  let remaining = 100;
  const segments = [
    { count: campaign.sentCount, color: 'bg-emerald-500' },
    { count: campaign.failedCount, color: 'bg-rose-500' },
    { count: campaign.skippedCount, color: 'bg-amber-400' }
  ].map((segment) => {
    const width = total > 0 ? Math.min(remaining, Math.max(0, segment.count * 100 / total)) : 0;
    remaining -= width;
    return { ...segment, width };
  });
  return (
    <div className="min-w-[150px] space-y-1.5">
      <div className="flex items-center gap-2">
        <div role="progressbar" aria-label="Recipients processed" aria-valuemin={0} aria-valuemax={100}
          aria-valuenow={percent} className="flex h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
          {segments.map(({ color, width }) => <span key={color} className={color} style={{ width: `${width}%` }} />)}
        </div>
        <span className="text-xs font-semibold tabular-nums text-slate-700">{percent}%</span>
      </div>
      <p className="text-xs text-slate-600 tabular-nums">
        {processed.toLocaleString()} / {total.toLocaleString()} processed
      </p>
      <p className="text-xs text-slate-500 tabular-nums">
        {campaign.sentCount.toLocaleString()} sent
        {campaign.failedCount > 0 && ` · ${campaign.failedCount.toLocaleString()} failed`}
        {campaign.skippedCount > 0 && ` · ${campaign.skippedCount.toLocaleString()} skipped`}
        {campaign.pendingCount > 0 && ` · ${campaign.pendingCount.toLocaleString()} pending`}
        {campaign.delayedCount > 0 && ` (${campaign.delayedCount.toLocaleString()} initially delayed)`}
      </p>
    </div>
  );
}
