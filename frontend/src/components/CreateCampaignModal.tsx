import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Mail,
  MessageSquare,
  UploadCloud,
  X
} from 'lucide-react';
import { createCampaign, fetchTenants } from '../api/campaigns';
import type { Channel } from '../types/campaign';
import { buildSampleCsvContent, validateAndPreviewCsv, type CsvValidationResult } from '../utils/csvValidator';
import { useDashboardStore } from '../store/useDashboardStore';

interface CreateCampaignModalProps {
  open: boolean;
  onClose: () => void;
}

export function CreateCampaignModal({ open, onClose }: CreateCampaignModalProps) {
  const queryClient = useQueryClient();
  const setSelectedCampaignId = useDashboardStore((s) => s.setSelectedCampaignId);
  const setActiveView = useDashboardStore((s) => s.setActiveView);
  const showToast = useDashboardStore((s) => s.showToast);

  const { data: tenants = [], isLoading: tenantsLoading, isError: tenantsError, refetch: refetchTenants } = useQuery({
    queryKey: ['tenants'],
    queryFn: fetchTenants
  });

  const [tenantId, setTenantId] = useState('tenant-maybank-01');
  const [name, setName] = useState('');
  const [channel, setChannel] = useState<Channel>('EMAIL');
  const [messageTemplate, setMessageTemplate] = useState('Hi {{recipientId}}, your statement is ready to view.');
  const [scheduleMode, setScheduleMode] = useState<'now' | 'scheduled'>('now');
  const [scheduledLocal, setScheduledLocal] = useState('');
  const [transactional, setTransactional] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [csvValidation, setCsvValidation] = useState<CsvValidationResult | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [validating, setValidating] = useState(false);
  const dialogRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      previous?.focus();
    };
  }, [open]);

  useEffect(() => {
    if (tenants.length > 0 && !tenants.some((t) => t.id === tenantId)) {
      setTenantId(tenants[0].id);
    }
  }, [tenants, tenantId]);

  useEffect(() => {
    let current = true;
    setCsvValidation(null);
    setValidating(Boolean(file));
    if (file) validateAndPreviewCsv(file, channel)
      .then((result) => { if (current) setCsvValidation(result); })
      .catch(() => {
        if (current) setCsvValidation({ valid: false, errors: ['Could not read this file. Choose it again.'],
          previewRows: [], sampledRowsCount: 0, estimatedTotalRows: 0, isSample: false });
      })
      .finally(() => { if (current) setValidating(false); });
    return () => { current = false; };
  }, [file, channel]);

  const mutation = useMutation({
    mutationFn: createCampaign,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      queryClient.invalidateQueries({ queryKey: ['tenants'] });
      setSelectedCampaignId(res.campaignId);
      setActiveView('campaigns');
      showToast({
        type: 'success',
        title: `Campaign launched (${res.status})`,
        description: `Queued ${res.totalRecipients.toLocaleString()} recipients • ${res.skippedByRules} skipped • ${res.delayedByDnd} delayed (DND)`
      });
      setUploadProgress(0);
      setName('');
      setFile(null);
      setCsvValidation(null);
      setSubmitError(null);
      onClose();
    },
    onError: (err: unknown) => {
      setUploadProgress(0);
      const axiosErr = err as { response?: { data?: { message?: string } }; message?: string };
      setSubmitError(axiosErr.response?.data?.message || axiosErr.message || 'Failed to launch campaign.');
    }
  });

  if (!open) return null;

  const handleDownloadSample = () => {
    const blob = new Blob([buildSampleCsvContent()], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sample-recipients.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!name.trim()) {
      setSubmitError('Campaign name is required.');
      return;
    }
    if (!tenantId || !tenants.some((tenant) => tenant.id === tenantId)) {
      setSubmitError('Select an available tenant.');
      return;
    }
    if (!messageTemplate.trim()) {
      setSubmitError('Enter a message template.');
      return;
    }
    if (!file) {
      setSubmitError('Please upload a recipient CSV file.');
      return;
    }
    if (validating || !csvValidation || !csvValidation.valid) {
      setSubmitError('Please fix the CSV validation errors before submitting.');
      return;
    }

    let scheduledIso: string | undefined;
    if (scheduleMode === 'scheduled') {
      if (!scheduledLocal) {
        setSubmitError('Please pick a scheduled date and time.');
        return;
      }
      const date = new Date(scheduledLocal);
      if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now()) {
        setSubmitError('Choose a date and time in the future.');
        return;
      }
      scheduledIso = date.toISOString();
    }

    setUploadProgress(0);
    mutation.mutate({
      tenantId,
      name: name.trim(),
      channel,
      messageTemplate,
      scheduledAt: scheduledIso,
      transactional,
      file,
      onProgress: setUploadProgress
    });
  };

  const selectedTenant = tenants.find((t) => t.id === tenantId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4">
      <form
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-campaign-title"
        onKeyDown={(event) => {
          if (event.key === 'Escape' && !mutation.isPending) onClose();
          if (event.key === 'Tab') {
            const elements = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(
              'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href]'
            ) ?? []).filter((element) => element.getClientRects().length > 0);
            const first = elements[0];
            const last = elements[elements.length - 1];
            if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
              event.preventDefault(); last?.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault(); first?.focus();
            }
          }
        }}
        onSubmit={handleSubmit}
        className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl border border-slate-200/90"
      >
        {/* Sticky Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <h2 id="create-campaign-title" className="text-lg font-bold text-slate-900">Create campaign</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Set the audience, message and send time.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={mutation.isPending}
            aria-label="Close create campaign"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto space-y-5 px-6 py-5">
          {submitError && (
            <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-500 mt-0.5" />
              <div>
                <p className="text-xs font-semibold">Unable to launch campaign</p>
                <p className="text-xs mt-0.5">{submitError}</p>
              </div>
            </div>
          )}

          {/* Section 1: Campaign Information */}
          <section className="space-y-3.5 rounded-xl border border-slate-200/80 bg-slate-50/50 p-4">
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-bold text-white">
                1
              </span>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Campaign Information
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="campaign-tenant" className="block text-xs font-semibold text-slate-700 mb-1">
                  Tenant
                </label>
                <select
                  id="campaign-tenant"
                  disabled={tenantsLoading || tenantsError || tenants.length === 0}
                  value={tenantId}
                  onChange={(e) => setTenantId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  {tenants.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.id})
                    </option>
                  ))}
                </select>
                {tenantsLoading && <p role="status" className="mt-1 text-xs text-slate-500">Loading tenants…</p>}
                {tenantsError && <p role="alert" className="mt-1 text-xs text-rose-700">Could not load tenants. <button type="button" onClick={() => refetchTenants()} className="underline">Retry</button></p>}
                {!tenantsLoading && !tenantsError && tenants.length === 0 && <p className="mt-1 text-xs text-slate-500">No tenants available.</p>}
                {selectedTenant && (
                  <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
                    {selectedTenant.planTier} •{' '}
                    {selectedTenant.messagesUsedThisMonth.toLocaleString()} /{' '}
                    {selectedTenant.monthlyMessageLimit.toLocaleString()} msgs used
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="campaign-name" className="block text-xs font-semibold text-slate-700 mb-1">
                  Campaign Name
                </label>
                <input
                  id="campaign-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Q4 Credit Card Promo"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Delivery Channel
              </label>
              <div className="grid grid-cols-3 gap-2.5">
                {([
                  { id: 'EMAIL', label: 'Email', desc: 'HTML / Transactional', icon: Mail },
                  { id: 'SMS', label: 'SMS', desc: '100 req/min limit', icon: MessageSquare },
                  { id: 'PUSH', label: 'Push', desc: 'Simulated push', icon: BellRing }
                ] as const).map((item) => {
                  const Icon = item.icon;
                  const active = channel === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setChannel(item.id)}
                      className={`flex items-center gap-2.5 rounded-lg border bg-white px-3 py-2 text-left transition ${
                        active
                          ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-600/20'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className={`rounded-md p-1.5 ${active ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                        <Icon className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900">{item.label}</div>
                        <div className="text-[10px] text-slate-500 truncate">{item.desc}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Section 2: Message Configuration */}
          <section className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/50 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-bold text-white">
                  2
                </span>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Message Configuration
                </h3>
              </div>
              <div className="flex items-center gap-1 text-[11px] text-slate-500">
                <span className="hidden sm:inline">Variables:</span>
                {['{{recipientId}}', '{{email}}', '{{phone}}'].map((token) => (
                  <button
                    key={token}
                    type="button"
                    onClick={() => setMessageTemplate((prev) => `${prev} ${token}`.trim())}
                    className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
                  >
                    {token}
                  </button>
                ))}
              </div>
            </div>

            <label htmlFor="campaign-message" className="block text-xs font-semibold text-slate-700">Message template</label>
            <textarea
              id="campaign-message"
              rows={3}
              value={messageTemplate}
              onChange={(e) => setMessageTemplate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={transactional}
                  onChange={(e) => setTransactional(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>Transactional / OTP (bypass 10pm–8am Quiet Hours DND rule)</span>
              </label>
              <span className="text-[11px] text-slate-400 tabular-nums">{messageTemplate.length} chars</span>
            </div>
          </section>

          {/* Section 3: Recipients & Scheduling */}
          <section className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/50 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-bold text-white">
                  3
                </span>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Recipients &amp; Scheduling
                </h3>
              </div>
              <button
                type="button"
                onClick={handleDownloadSample}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                <Download className="h-3.5 w-3.5" />
                Download Sample CSV
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex rounded-lg border border-slate-200 p-1 bg-white">
                <button
                  type="button"
                  aria-pressed={scheduleMode === 'now'}
                  onClick={() => setScheduleMode('now')}
                  className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition ${
                    scheduleMode === 'now' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Send Immediately
                </button>
                <button
                  type="button"
                  aria-pressed={scheduleMode === 'scheduled'}
                  onClick={() => setScheduleMode('scheduled')}
                  className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition ${
                    scheduleMode === 'scheduled' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Schedule Later
                </button>
              </div>

              {scheduleMode === 'scheduled' && (
                <label className="space-y-1 text-xs font-medium text-slate-700">
                  <span>Send time ({Intl.DateTimeFormat().resolvedOptions().timeZone})</span>
                  <input
                  type="datetime-local"
                  value={scheduledLocal}
                  onChange={(e) => setScheduledLocal(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                </label>
              )}
            </div>

            <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-slate-300 bg-white px-4 py-3.5 transition hover:border-indigo-400 hover:bg-indigo-50/30">
              <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600 shrink-0">
                <UploadCloud className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-slate-900 truncate">
                  {file ? file.name : 'Click to upload recipient CSV'}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {file
                    ? `${(file.size / 1024).toFixed(1)} KB • Choose another file to replace`
                    : 'Format: recipientId,email,phone[,timezone]'}
                </div>
              </div>
              <input
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                onChange={(e) => {
                  setFile(e.target.files?.[0] || null);
                  e.target.value = '';
                }}
              />
            </label>

            {validating && <p role="status" className="text-xs text-slate-600">Checking CSV…</p>}
            {csvValidation && (
              <div className="space-y-2.5" aria-live="polite">
                {csvValidation.valid ? (
                  <div className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700 border border-emerald-200">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      {csvValidation.isSample
                        ? `Sample checked • approximately ${csvValidation.estimatedTotalRows.toLocaleString()} recipients. Server will validate the full file.`
                        : `CSV checked • ${csvValidation.estimatedTotalRows.toLocaleString()} recipients`}
                    </span>
                  </div>
                ) : (
                  <div className="rounded-lg bg-rose-50 p-2.5 text-xs text-rose-700 border border-rose-200 space-y-1">
                    <div className="font-semibold flex items-center gap-1.5">
                      <AlertCircle className="h-3.5 w-3.5" /> CSV Validation Failed
                    </div>
                    <ul className="list-disc pl-5 space-y-0.5">
                      {csvValidation.errors.map((err, idx) => (
                        <li key={idx}>{err}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {csvValidation.previewRows.length > 0 && (
                  <div className="rounded-lg border border-slate-200 overflow-hidden bg-white">
                    <div className="flex items-center gap-2 bg-slate-100 px-3 py-1.5 text-[11px] font-semibold text-slate-700">
                      <FileSpreadsheet className="h-3.5 w-3.5 text-slate-500" />
                      Preview (first {csvValidation.previewRows.length} rows)
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[11px]">
                        <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                          <tr>
                            <th className="px-3 py-1.5 font-medium">recipientId</th>
                            <th className="px-3 py-1.5 font-medium">email</th>
                            <th className="px-3 py-1.5 font-medium">phone</th>
                            <th className="px-3 py-1.5 font-medium">timezone</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {csvValidation.previewRows.map((row, idx) => (
                            <tr key={idx}>
                              <td className="px-3 py-1.5 font-mono text-slate-800">{row.recipientId}</td>
                              <td className="px-3 py-1.5 text-slate-600">{row.email || '—'}</td>
                              <td className="px-3 py-1.5 text-slate-600">{row.phone || '—'}</td>
                              <td className="px-3 py-1.5 text-slate-500">{row.timezone}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {mutation.isPending && (
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-medium text-slate-600">
                  <span role="status">{uploadProgress >= 100 ? 'Processing CSV on server…' : 'Uploading CSV…'}</span>
                  <span className="tabular-nums">{uploadProgress}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full bg-indigo-600 transition-all duration-200"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Sticky Footer (Always visible without scrolling) */}
        <div className="flex shrink-0 items-center justify-between border-t border-slate-200 bg-white px-6 py-3.5">
          <span className="text-[11px] text-slate-400">
            Async API returns <code className="font-mono text-slate-600">202 Accepted</code> immediately
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={mutation.isPending}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mutation.isPending || validating || !csvValidation?.valid || tenantsLoading || tenantsError || !tenants.length}
              className="btn-primary px-5 py-2 text-xs"
            >
              {mutation.isPending ? 'Launching...' : 'Launch Campaign'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
