import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, ArrowRight, Bell, Check, Download, Mail, MessageSquare, Upload, X } from 'lucide-react';
import { createCampaign, fetchTenants } from '../api/campaigns';
import { useDashboardStore } from '../store/useDashboardStore';
import type { Channel } from '../types/campaign';
import {
  buildInvalidSampleCsvContent,
  buildSampleCsvContent,
  validateAndPreviewCsv,
  type CsvValidationResult
} from '../utils/csvValidator';

const steps = ['Campaign Details', 'Message & Channel', 'Recipients & CSV', 'Schedule & Review'];
const channels = [
  { value: 'EMAIL', label: 'Email', icon: Mail },
  { value: 'SMS', label: 'SMS', icon: MessageSquare },
  { value: 'PUSH', label: 'Push', icon: Bell }
] as const;

export function CreateCampaignModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const client = useQueryClient();
  const { setActiveView, setSelectedCampaignId, showToast, resetFilters } = useDashboardStore();
  const tenants = useQuery({ queryKey: ['tenants'], queryFn: fetchTenants, enabled: open });
  const [step, setStep] = useState(0);
  const [tenantId, setTenantId] = useState('');
  const [name, setName] = useState('');
  const [channel, setChannel] = useState<Channel>('EMAIL');
  const [message, setMessage] = useState('');
  const [transactional, setTransactional] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [validation, setValidation] = useState<{ file: File; channel: Channel; result: CsvValidationResult } | null>(null);
  const [schedule, setSchedule] = useState<'now' | 'later'>('now');
  const [localTime, setLocalTime] = useState('');
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(0);
  const dialog = useRef<HTMLFormElement>(null);
  const submitting = useRef(false);
  const checked = validation?.file === file && validation?.channel === channel ? validation.result : null;
  const tenant = tenants.data?.find((t) => t.id === tenantId);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.current?.focus();
    return () => { document.body.style.overflow = overflow; previous?.focus(); };
  }, [open]);

  useEffect(() => {
    if (!file) return;
    let current = true;
    validateAndPreviewCsv(file, channel).then((result) => {
      if (current) setValidation({ file, channel, result });
    }).catch(() => {
      if (current) setValidation({ file, channel, result: {
        valid: false, errors: ['Unable to read this file. Select it again.'], previewRows: [],
        sampledRowsCount: 0, estimatedTotalRows: 0, isSample: false
      } });
    });
    return () => { current = false; };
  }, [file, channel]);

  const reset = () => {
    setStep(0); setTenantId(''); setName(''); setChannel('EMAIL'); setMessage('');
    setTransactional(false); setFile(null); setValidation(null); setSchedule('now');
    setLocalTime(''); setError(''); setProgress(0);
  };
  const close = () => { if (!submitting.current) { reset(); onClose(); } };
  const mutation = useMutation({
    mutationFn: createCampaign,
    onSuccess: (result) => {
      client.invalidateQueries({ queryKey: ['campaigns'] });
      client.invalidateQueries({ queryKey: ['tenants'] });
      resetFilters(); setSelectedCampaignId(result.campaignId); setActiveView('directory');
      showToast({ type: 'success', title: 'Campaign accepted',
        description: `${result.totalRecipients.toLocaleString()} recipients · ${result.status}` });
      reset(); onClose();
    },
    onError: (err: unknown) => {
      const response = err as { response?: { data?: { message?: string } }; message?: string };
      setError(response.response?.data?.message || response.message || 'Campaign creation failed. Please try again.');
    },
    onSettled: () => { submitting.current = false; }
  });

  if (!open) return null;
  const validateStep = (index: number): string => {
    if (index === 0 && (!tenant || !name.trim())) return 'Select a tenant and enter a campaign name.';
    if (index === 1 && !message.trim()) return 'Enter a message template.';
    if (index === 2 && (!file || !checked?.valid)) return 'Choose a CSV and resolve any validation errors.';
    if (index === 3 && schedule === 'later') {
      const time = new Date(localTime).getTime();
      if (!Number.isFinite(time) || time <= Date.now()) return 'Choose a send time in the future.';
    }
    return '';
  };
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting.current) return;
    const issue = validateStep(step);
    if (issue) { setError(issue); return; }
    setError('');
    if (step < 3) { setStep(step + 1); return; }
    for (let i = 0; i < 4; i++) {
      const problem = validateStep(i);
      if (problem) { setStep(i); setError(problem); return; }
    }
    if (!file) return;
    submitting.current = true;
    setProgress(0);
    mutation.mutate({ tenantId, name: name.trim(), channel, messageTemplate: message, transactional, file,
      scheduledAt: schedule === 'later' ? new Date(localTime).toISOString() : undefined,
      onProgress: setProgress });
  };
  const downloadCsv = (filename: string, content: string) => {
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };
  return <div className="fixed inset-0 z-50 flex bg-[#f7f7fc] lg:bg-transparent lg:pl-[216px]">
    <form ref={dialog} role="dialog" aria-modal="true" aria-labelledby="create-title" tabIndex={-1} onSubmit={submit}
      onKeyDown={(event) => {
        if (event.key === 'Escape') close();
        if (event.key === 'Tab') {
          const nodes = Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)') ?? [])
            .filter((node) => node.getClientRects().length > 0);
          if (event.shiftKey && (document.activeElement === nodes[0] || document.activeElement === dialog.current)) {
            event.preventDefault(); nodes[nodes.length - 1]?.focus();
          } else if (!event.shiftKey && document.activeElement === nodes[nodes.length - 1]) {
            event.preventDefault(); nodes[0]?.focus();
          }
        }
      }}
      className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#f7f7fc]">
      <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-6 sm:px-8 lg:px-10">
        <div><h2 id="create-title" className="text-xl font-bold">Create Campaign</h2>
          <p className="page-description">Set up a notification campaign in four steps.</p></div>
        <button type="button" aria-label="Close" disabled={mutation.isPending} onClick={close} className="secondary-button"><X size={17} /></button>
      </div>
      <ol className="relative grid grid-cols-4 gap-1 px-3 py-4 after:absolute after:left-[12%] after:right-[12%] after:top-[30px] after:h-0.5 after:bg-[#d9daeb] sm:gap-4 sm:px-8 lg:px-10">
        {steps.map((label, index) => <li key={label} aria-current={step === index ? 'step' : undefined}>
          <button type="button" disabled={index > step || mutation.isPending} onClick={() => { setStep(index); setError(''); }}
            className={`relative z-10 flex w-full flex-col items-center gap-1.5 rounded-lg px-1 py-2 text-center text-xs font-semibold ${index === step ? 'text-violet-800' : 'text-slate-600'}`}>
            <span className={`flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#f7f7fc] ${index <= step ? 'bg-[#6c4cf6] text-white' : 'bg-[#d9daeb] text-slate-600'}`}>
              {index < step ? <Check size={15} /> : index + 1}</span>{label}
          </button>
        </li>)}
      </ol>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-8 lg:px-10">
        {error && <div role="alert" className="flex gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"><AlertCircle size={18} className="shrink-0" />{error}</div>}
        {step === 0 && <div className="grid gap-4 xl:grid-cols-2"><section className="form-panel space-y-4">
          <h3 className="section-title">Campaign information</h3>
          <label className="field-label">Tenant
            <select className="field" value={tenantId} onChange={(e) => setTenantId(e.target.value)} disabled={tenants.isLoading}>
              <option value="">Select a tenant</option>
              {tenants.data?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </label>
          {tenants.isLoading && <p role="status" className="page-description">Loading tenants…</p>}
          {tenants.isError && <p role="alert" className="text-sm text-red-700">Could not load tenants. <button type="button" className="text-link" onClick={() => tenants.refetch()}>Retry</button></p>}
          {tenants.data?.length === 0 && <p className="page-description">No tenants are available.</p>}
          {tenant && <p className="page-description">{tenant.planTier} · {tenant.messagesUsedThisMonth.toLocaleString()} of {tenant.monthlyMessageLimit.toLocaleString()} monthly messages used</p>}
          <label className="field-label">Campaign name
            <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter campaign name" />
          </label>
          <div><p className="field-label">Delivery channel</p>
          <div className="flex flex-wrap gap-2">{channels.map(({ value, label, icon: Icon }) =>
            <button type="button" key={value} aria-pressed={channel === value} onClick={() => setChannel(value)}
              className={channel === value ? 'primary-button' : 'secondary-button'}><Icon size={16} />{label}</button>)}</div>
          </div>
        </section>
        <section className="form-panel space-y-4">
          <h3 className="section-title">Message template</h3>
          <div className="rounded-lg bg-[#f0eff9] p-4"><p className="text-xs font-semibold text-slate-600">Template preview</p>
            <p className="mt-2 whitespace-pre-wrap break-words text-sm">{message || 'Add your message in the next step.'}</p></div>
        </section></div>}
        {step === 1 && <section className="form-panel space-y-4">
          <h3 className="section-title">Message & channel</h3>
          <p className="page-description">Delivery channel: {channel}</p>
          <label className="field-label">Message template
            <textarea className="field min-h-28" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Write your message" />
          </label>
          <div className="flex flex-wrap gap-2">{['{{recipientId}}', '{{email}}', '{{phone}}'].map((token) =>
            <button type="button" key={token} className="secondary-button font-mono" onClick={() => setMessage((prev) => prev + token)}>{token}</button>)}</div>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={transactional} onChange={(e) => setTransactional(e.target.checked)} />
            Transactional message (bypass quiet hours)</label>
          <div className="rounded-lg bg-[#f0eff9] p-4"><p className="text-xs font-semibold text-slate-600">Template preview</p>
            <p className="mt-2 whitespace-pre-wrap break-words text-sm">{message || 'Your message will appear here.'}</p></div>
        </section>}
        {step === 2 && <section className="form-panel space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="section-title">Recipients & CSV</h3>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="secondary-button"
                onClick={() => downloadCsv('valid-recipients-sample.csv', buildSampleCsvContent())}
              >
                <Download size={16} />Valid Sample CSV
              </button>
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100"
                onClick={() => downloadCsv('invalid-recipients-sample.csv', buildInvalidSampleCsvContent())}
              >
                <Download size={16} />Invalid CSV Sample
              </button>
            </div>
          </div>
          <p className="page-description">Use recipientId,email,phone and an optional timezone column.</p>
          <label className="field-label"><span className="flex items-center gap-2"><Upload size={17} /> Choose recipient CSV</span>
            <input type="file" accept=".csv,text/csv" className="field" onChange={(e) => { setFile(e.target.files?.[0] ?? null); e.target.value = ''; }} />
          </label>
          {file && <p className="break-all text-sm text-slate-600">{file.name} · {(file.size / 1024).toFixed(1)} KB</p>}
          {file && !checked && <p role="status" className="page-description">Checking CSV…</p>}
          {checked && (checked.valid ? <div role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
            {checked.isSample ? 'Sample checked. The server will validate the full file.' : 'CSV checked successfully.'}
            {' '}{checked.estimatedTotalRows.toLocaleString()} {checked.isSample ? 'estimated ' : ''}recipients.
          </div> : <ul role="alert" className="list-disc space-y-1 rounded-lg bg-red-50 p-4 pl-8 text-sm text-red-800">
            {checked.errors.map((item) => <li key={item}>{item}</li>)}</ul>)}
          {!!checked?.previewRows.length && <div className="space-y-2">
            <p className="text-sm font-semibold">Preview · first {checked.previewRows.length} rows</p>
            {checked.previewRows.map((row, i) => <div key={i} className="break-all rounded-lg bg-slate-50 p-2 text-xs text-slate-700">
              {row.recipientId} · {row.email || '—'} · {row.phone || '—'} · {row.timezone}</div>)}
          </div>}
        </section>}
        {step === 3 && <section className="form-panel space-y-4">
          <h3 className="section-title">Schedule & review</h3>
          <div className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={schedule === 'now'} onClick={() => setSchedule('now')} className={schedule === 'now' ? 'primary-button' : 'secondary-button'}>Send now</button>
            <button type="button" aria-pressed={schedule === 'later'} onClick={() => setSchedule('later')} className={schedule === 'later' ? 'primary-button' : 'secondary-button'}>Schedule later</button>
          </div>
          {schedule === 'later' && <label className="field-label">Send time · {Intl.DateTimeFormat().resolvedOptions().timeZone}
            <input type="datetime-local" className="field" value={localTime} onChange={(e) => setLocalTime(e.target.value)} /></label>}
          <dl className="grid gap-2 rounded-lg bg-[#f0eff9] p-4 text-sm sm:grid-cols-2">
            {[['Campaign', name], ['Tenant', tenant?.name ?? tenantId], ['Channel', channel], ['CSV', file?.name ?? '—'],
              ['Message', message], ['Transactional', transactional ? 'Yes' : 'No']].map(([label, value]) =>
              <div key={label} className="min-w-0"><dt className="text-xs font-semibold text-slate-600">{label}</dt><dd className="break-words">{value}</dd></div>)}
          </dl>
        </section>}
        {mutation.isPending && <div role="status" className="space-y-2 text-sm text-slate-700">
          {progress >= 100 ? 'Upload complete. Server is processing the CSV…' : `Uploading CSV… ${progress}%`}
          <div className="h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full bg-[#6c4cf6]" style={{ width: `${progress}%` }} /></div>
          <p className="text-xs">Delivery progress is available on the dashboard after acceptance.</p>
        </div>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e1e2ef] bg-white px-5 py-4 sm:px-8 lg:px-10">
        <button type="button" className="secondary-button" disabled={mutation.isPending} onClick={() => {
          if (step === 0) close(); else { setStep(step - 1); setError(''); }
        }}>{step > 0 && <ArrowLeft size={15} />}{step === 0 ? 'Cancel' : 'Back'}</button>
        <button type="submit" className="primary-button" disabled={mutation.isPending || (step === 2 && !checked?.valid)}>
          {mutation.isPending ? 'Submitting…' : step === 3 ? 'Create Campaign' : 'Next'}{!mutation.isPending && step < 3 && <ArrowRight size={16} />}
        </button>
      </div>
    </form>
  </div>;
}
