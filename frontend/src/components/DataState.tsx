import { AlertCircle, RefreshCw } from 'lucide-react';

export function DataState({ loading, error, onRetry, label }: {
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  label: string;
}) {
  if (loading) return <div role="status" className="saas-card p-6 text-sm text-slate-600">Loading {label}…</div>;
  if (!error) return null;
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
      <AlertCircle className="h-5 w-5 shrink-0" />
      <span className="flex-1">Could not load {label}. Check the connection and try again.</span>
      <button type="button" onClick={onRetry} className="inline-flex items-center gap-2 rounded-lg border border-rose-300 bg-white px-3 py-2 font-semibold">
        <RefreshCw className="h-4 w-4" /> Retry
      </button>
    </div>
  );
}
