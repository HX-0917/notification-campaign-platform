import type { CampaignStatus, Channel, JobStatus } from '../types/campaign';

export function CampaignStatusBadge({ status, pendingCount = 0 }: { status: CampaignStatus; pendingCount?: number }) {
  const styles: Record<CampaignStatus, { pill: string; dot: string; ping?: boolean }> = {
    SCHEDULED: {
      pill: 'bg-amber-50 text-amber-800 ring-amber-600/25',
      dot: 'bg-amber-500'
    },
    RUNNING: {
      pill: 'bg-indigo-50 text-indigo-800 ring-indigo-600/25',
      dot: 'bg-indigo-600',
      ping: true
    },
    COMPLETED: {
      pill: 'bg-emerald-50 text-emerald-800 ring-emerald-600/25',
      dot: 'bg-emerald-600'
    },
    FAILED: {
      pill: 'bg-rose-50 text-rose-800 ring-rose-600/25',
      dot: 'bg-rose-600'
    }
  };

  const displayStatus = status === 'COMPLETED' && pendingCount > 0 ? 'RUNNING' : status;
  const s = styles[displayStatus];

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ring-1 ring-inset ${s.pill}`}>
      <span className="relative flex h-1.5 w-1.5 shrink-0">
        {s.ping && (
          <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${s.dot}`} />
        )}
        <span className={`relative inline-flex h-1.5 w-1.5 rounded-full ${s.dot}`} />
      </span>
      {displayStatus === 'RUNNING' && status === 'COMPLETED' ? 'Processing' : displayStatus}
    </span>
  );
}

export function ChannelBadge({ channel }: { channel: Channel }) {
  const styles: Record<Channel, { pill: string; dot: string }> = {
    EMAIL: {
      pill: 'bg-sky-50 text-sky-800 border-sky-200/90',
      dot: 'bg-sky-500'
    },
    SMS: {
      pill: 'bg-violet-50 text-violet-800 border-violet-200/90',
      dot: 'bg-violet-500'
    },
    PUSH: {
      pill: 'bg-teal-50 text-teal-800 border-teal-200/90',
      dot: 'bg-teal-500'
    }
  };

  const s = styles[channel];

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-wide ${s.pill}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {channel}
    </span>
  );
}

export function JobStatusBadge({ status }: { status: JobStatus }) {
  const styles: Record<JobStatus, { pill: string; dot: string; ping?: boolean }> = {
    PENDING: {
      pill: 'bg-slate-100 text-slate-800 ring-slate-300/70',
      dot: 'bg-slate-500'
    },
    PROCESSING: {
      pill: 'bg-indigo-50 text-indigo-800 ring-indigo-600/20',
      dot: 'bg-indigo-600',
      ping: true
    },
    SENT: {
      pill: 'bg-emerald-50 text-emerald-800 ring-emerald-600/20',
      dot: 'bg-emerald-600'
    },
    FAILED: {
      pill: 'bg-rose-50 text-rose-800 ring-rose-600/20',
      dot: 'bg-rose-600'
    },
    SKIPPED: {
      pill: 'bg-amber-50 text-amber-800 ring-amber-600/20',
      dot: 'bg-amber-500'
    },
    DELAYED: {
      pill: 'bg-purple-50 text-purple-800 ring-purple-600/20',
      dot: 'bg-purple-600'
    }
  };

  const s = styles[status];

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${s.pill}`}>
      <span className="relative flex h-1.5 w-1.5 shrink-0">
        {s.ping && (
          <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${s.dot}`} />
        )}
        <span className={`relative inline-flex h-1.5 w-1.5 rounded-full ${s.dot}`} />
      </span>
      {status}
    </span>
  );
}
