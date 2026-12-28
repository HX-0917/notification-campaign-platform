import type { Channel } from '../types/campaign';

export interface CsvPreviewRow {
  recipientId: string;
  email: string;
  phone: string;
  timezone: string;
}

export interface CsvValidationResult {
  valid: boolean;
  errors: string[];
  previewRows: CsvPreviewRow[];
  sampledRowsCount: number;
  estimatedTotalRows: number;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\+?[0-9]{7,15}$/;

export async function validateAndPreviewCsv(file: File, channel: Channel): Promise<CsvValidationResult> {
  if (!file.name.toLowerCase().endsWith('.csv')) {
    return {
      valid: false,
      errors: ['Only .csv files are supported.'],
      previewRows: [],
      sampledRowsCount: 0,
      estimatedTotalRows: 0
    };
  }

  // Read only the first 512 KB for instant UI preview/validation without freezing on multi-million row files
  const sliceSize = Math.min(file.size, 512 * 1024);
  const sampleText = await file.slice(0, sliceSize).text();
  const cleanText = sampleText.replace(/^\uFEFF/, '');
  const lines = cleanText.split(/\r?\n/).filter((l) => l.trim().length > 0);

  if (lines.length === 0) {
    return {
      valid: false,
      errors: ['CSV file is empty.'],
      previewRows: [],
      sampledRowsCount: 0,
      estimatedTotalRows: 0
    };
  }

  const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, '').toLowerCase());
  const errors: string[] = [];

  if (headers.length < 3 || headers[0] !== 'recipientid' || headers[1] !== 'email' || headers[2] !== 'phone') {
    errors.push('Invalid CSV header. Must start with: recipientId,email,phone');
    return {
      valid: false,
      errors,
      previewRows: [],
      sampledRowsCount: 0,
      estimatedTotalRows: 0
    };
  }

  const dataLines = lines.slice(1);
  if (dataLines.length === 0) {
    errors.push('CSV contains header only and no recipient rows.');
    return {
      valid: false,
      errors,
      previewRows: [],
      sampledRowsCount: 0,
      estimatedTotalRows: 0
    };
  }

  const previewRows: CsvPreviewRow[] = [];
  const maxValidateLines = Math.min(dataLines.length, 200);

  for (let i = 0; i < maxValidateLines; i++) {
    const cols = dataLines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    const rowNum = i + 2;
    if (cols.length < 3) {
      errors.push(`Row ${rowNum}: expected at least 3 columns (recipientId,email,phone).`);
      continue;
    }
    const [recipientId, email, phone, timezone = 'Asia/Kuala_Lumpur'] = cols;
    if (!recipientId) {
      errors.push(`Row ${rowNum}: missing recipientId.`);
    }
    if (channel === 'EMAIL' && !EMAIL_REGEX.test(email)) {
      errors.push(`Row ${rowNum}: invalid email "${email}" for EMAIL campaign.`);
    }
    if (channel === 'SMS') {
      const normalizedPhone = phone.replace(/[\s\-()]/g, '');
      if (!PHONE_REGEX.test(normalizedPhone)) {
        errors.push(`Row ${rowNum}: invalid phone "${phone}" for SMS campaign.`);
      }
    }
    if (previewRows.length < 5) {
      previewRows.push({ recipientId, email, phone, timezone: timezone || 'Asia/Kuala_Lumpur' });
    }
    if (errors.length >= 5) {
      break;
    }
  }

  const avgBytesPerRow = sliceSize / Math.max(1, lines.length);
  const estimatedTotalRows = file.size <= sliceSize
    ? dataLines.length
    : Math.max(dataLines.length, Math.round(file.size / Math.max(10, avgBytesPerRow)) - 1);

  return {
    valid: errors.length === 0,
    errors,
    previewRows,
    sampledRowsCount: dataLines.length,
    estimatedTotalRows
  };
}

export function buildSampleCsvContent(): string {
  return [
    'recipientId,email,phone,timezone',
    'cust-001,aisyah.rahman@example.com,+60123456701,Asia/Kuala_Lumpur',
    'cust-002,daniel.tan@example.com,+60123456702,Asia/Kuala_Lumpur',
    'cust-003,priya.nair@example.com,+60123456703,Asia/Singapore',
    'cust-optout-01,optout.user@example.com,+60123456704,Asia/Kuala_Lumpur',
    'cust-005,wei.jian@example.com,+60123456705,Asia/Kuala_Lumpur',
    'cust-006,nurul.huda@example.com,+60123456706,Asia/Kuala_Lumpur',
    'cust-007,kevin.chong@example.com,+60123456707,Asia/Kuala_Lumpur',
    'cust-008,farah.ali@example.com,+60123456708,Asia/Kuala_Lumpur'
  ].join('\n');
}
