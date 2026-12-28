import type { CampaignStatus, Channel, JobStatus } from '../types/campaign';

export function CampaignStatusBadge({ status }: { status: CampaignStatus }) {
  const styles: Record<CampaignStatus, string> = {
    SCHEDULED: 'bg-amber-50 text-amber-700 ring-amber-600/20',
    RUNNING: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
    COMPLETED: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    FAILED: 'bg-rose-50 text-rose-700 ring-rose-600/20'
  };

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${styles[status]}`}>
      {status === 'RUNNING' && (
        <span className="h-1.5 w-1.5 rounded-full bg-indigo-600 animate-ping" />
      )}
      {status}
    </span>
  );
}

export function ChannelBadge({ channel }: { channel: Channel }) {
  const styles: Record<Channel, string> = {
    EMAIL: 'bg-sky-50 text-sky-700 border-sky-200',
    SMS: 'bg-violet-50 text-violet-700 border-violet-200',
    PUSH: 'bg-teal-50 text-teal-700 border-teal-200'
  };

  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${styles[channel]}`}>
      {channel}
    </span>
  );
}

export function JobStatusBadge({ status }: { status: JobStatus }) {
  const styles: Record<JobStatus, string> = {
    PENDING: 'bg-slate-100 text-slate-700',
    PROCESSING: 'bg-indigo-100 text-indigo-700',
    SENT: 'bg-emerald-100 text-emerald-700',
    FAILED: 'bg-rose-100 text-rose-700',
    SKIPPED: 'bg-amber-100 text-amber-800',
    DELAYED: 'bg-purple-100 text-purple-700'
  };

  return (
    <span className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-medium ${styles[status]}`}>
      {status}
    </span>
  );
}
