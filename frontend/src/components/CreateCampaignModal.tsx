import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Mail,
  MessageSquare,
  BellRing,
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

  const { data: tenants = [] } = useQuery({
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

  useEffect(() => {
    if (tenants.length > 0 && !tenants.some((t) => t.id === tenantId)) {
      setTenantId(tenants[0].id);
    }
  }, [tenants, tenantId]);

  useEffect(() => {
    if (file) {
      validateAndPreviewCsv(file, channel).then(setCsvValidation);
    } else {
      setCsvValidation(null);
    }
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
    if (!file) {
      setSubmitError('Please upload a recipient CSV file.');
      return;
    }
    if (csvValidation && !csvValidation.valid) {
      setSubmitError('Please fix the CSV validation errors before submitting.');
      return;
    }

    let scheduledIso: string | undefined;
    if (scheduleMode === 'scheduled') {
      if (!scheduledLocal) {
        setSubmitError('Please pick a scheduled date and time.');
        return;
      }
      scheduledIso = new Date(scheduledLocal).toISOString();
    }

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl border border-slate-200">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Launch Notification Campaign</h2>
            <p className="text-xs text-slate-500">
              Streaming CSV ingestion with compliance rule engine &amp; async worker dispatch
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          {submitError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
              <AlertCircle className="h-5 w-5 shrink-0 text-rose-500 mt-0.5" />
              <div>
                <p className="font-medium">Unable to launch campaign</p>
                <p className="text-xs mt-0.5">{submitError}</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
                Tenant (Multi-Tenant Isolation)
              </label>
              <select
                value={tenantId}
                onChange={(e) => setTenantId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                {tenants.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.id})
                  </option>
                ))}
              </select>
              {selectedTenant && (
                <p className="mt-1 text-xs text-slate-500">
                  Plan: <span className="font-medium text-slate-700">{selectedTenant.planTier}</span> • Quota:{' '}
                  {selectedTenant.messagesUsedThisMonth.toLocaleString()} /{' '}
                  {selectedTenant.monthlyMessageLimit.toLocaleString()} msgs
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
                Campaign Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Q4 Credit Card Promo"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
              Delivery Channel
            </label>
            <div className="grid grid-cols-3 gap-3">
              {([
                { id: 'EMAIL', label: 'Email', desc: 'HTML / Transactional', icon: Mail },
                { id: 'SMS', label: 'SMS', desc: '100 req/min throttled', icon: MessageSquare },
                { id: 'PUSH', label: 'Push', desc: 'Simulated mobile push', icon: BellRing }
              ] as const).map((item) => {
                const Icon = item.icon;
                const active = channel === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setChannel(item.id)}
                    className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${
                      active
                        ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-600/20'
                        : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className={`rounded-lg p-2 ${active ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{item.label}</div>
                      <div className="text-[11px] text-slate-500">{item.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Message Template
              </label>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <span>Insert variable:</span>
                {['{{recipientId}}', '{{email}}', '{{phone}}'].map((token) => (
                  <button
                    key={token}
                    type="button"
                    onClick={() => setMessageTemplate((prev) => `${prev} ${token}`.trim())}
                    className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-700 hover:bg-indigo-100 hover:text-indigo-700"
                  >
                    {token}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              rows={3}
              value={messageTemplate}
              onChange={(e) => setMessageTemplate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={transactional}
                  onChange={(e) => setTransactional(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>Transactional / OTP message (bypasses 10pm–8am Quiet Hours DND rule)</span>
              </label>
              <span className="text-xs text-slate-400">{messageTemplate.length} chars</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
                Schedule Time
              </label>
              <div className="flex rounded-xl border border-slate-200 p-1 bg-slate-50">
                <button
                  type="button"
                  onClick={() => setScheduleMode('now')}
                  className={`flex-1 rounded-lg py-1.5 text-xs font-medium transition ${
                    scheduleMode === 'now' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                  }`}
                >
                  Send Now
                </button>
                <button
                  type="button"
                  onClick={() => setScheduleMode('scheduled')}
                  className={`flex-1 rounded-lg py-1.5 text-xs font-medium transition ${
                    scheduleMode === 'scheduled' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                  }`}
                >
                  Schedule Later
                </button>
              </div>
            </div>

            {scheduleMode === 'scheduled' && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5">
                  Scheduled Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  value={scheduledLocal}
                  onChange={(e) => setScheduledLocal(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Recipient CSV (`recipientId,email,phone`)
              </label>
              <button
                type="button"
                onClick={handleDownloadSample}
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                <Download className="h-3.5 w-3.5" />
                Download Sample CSV
              </button>
            </div>

            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-6 py-6 text-center transition hover:border-indigo-400 hover:bg-indigo-50/30">
              <UploadCloud className="h-8 w-8 text-indigo-500 mb-2" />
              <span className="text-sm font-medium text-slate-700">
                {file ? file.name : 'Click to choose CSV file'}
              </span>
              <span className="text-xs text-slate-500 mt-0.5">
                {file
                  ? `${(file.size / 1024).toFixed(1)} KB • Validated client-side & streamed on server`
                  : 'Required columns: recipientId,email,phone (optional: timezone)'}
              </span>
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </label>

            {csvValidation && (
              <div className="mt-3 space-y-3">
                {csvValidation.valid ? (
                  <div className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700 border border-emerald-200">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      CSV validated successfully • ~{csvValidation.estimatedTotalRows.toLocaleString()} recipient(s) detected
                    </span>
                  </div>
                ) : (
                  <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700 border border-rose-200 space-y-1">
                    <div className="font-semibold flex items-center gap-1.5">
                      <AlertCircle className="h-4 w-4" /> CSV Validation Failed
                    </div>
                    <ul className="list-disc pl-5 space-y-0.5">
                      {csvValidation.errors.map((err, idx) => (
                        <li key={idx}>{err}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {csvValidation.previewRows.length > 0 && (
                  <div className="rounded-xl border border-slate-200 overflow-hidden">
                    <div className="flex items-center gap-2 bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700">
                      <FileSpreadsheet className="h-4 w-4 text-slate-500" />
                      Preview (first {csvValidation.previewRows.length} rows)
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                          <tr>
                            <th className="px-3 py-2 font-medium">recipientId</th>
                            <th className="px-3 py-2 font-medium">email</th>
                            <th className="px-3 py-2 font-medium">phone</th>
                            <th className="px-3 py-2 font-medium">timezone</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {csvValidation.previewRows.map((row, idx) => (
                            <tr key={idx} className="bg-white">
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
          </div>

          {mutation.isPending && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-medium text-slate-600">
                <span>Uploading &amp; streaming CSV to backend...</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full bg-indigo-600 transition-all duration-200"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
            >
              {mutation.isPending ? 'Launching...' : 'Launch Campaign'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
