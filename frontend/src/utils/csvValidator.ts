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
  isSample: boolean;
}

const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PHONE_REGEX = /^\+?[0-9]{7,15}$/;
const SAMPLE_BYTES = 512 * 1024;

// The server reads one record per line. Support quoted fields and escaped quotes
// in the preview while reporting malformed records with their line numbers.
function parseLine(line: string): string[] | null {
  const fields: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (char === ',' && !quoted) {
      fields.push(field.trim());
      field = '';
    } else {
      field += char;
    }
  }
  if (quoted) return null;
  fields.push(field.trim());
  return fields;
}

export async function validateAndPreviewCsv(file: File, channel: Channel): Promise<CsvValidationResult> {
  const result: CsvValidationResult = {
    valid: false, errors: [], previewRows: [], sampledRowsCount: 0,
    estimatedTotalRows: 0, isSample: file.size > SAMPLE_BYTES
  };
  if (!file.name.toLowerCase().endsWith('.csv')) {
    result.errors.push('Choose a file with a .csv extension.');
    return result;
  }
  const text = (await file.slice(0, SAMPLE_BYTES).text()).replace(/^\uFEFF/, '');
  const lines = text.split(/\r?\n/);
  // A byte-limited read may end in the middle of a record.
  if (result.isSample) lines.pop();
  const headers = parseLine(lines[0] ?? '')?.map((value) => value.toLowerCase());
  if (!headers || headers[0] !== 'recipientid' || headers[1] !== 'email' || headers[2] !== 'phone') {
    result.errors.push('The first line must start with recipientId,email,phone. Add timezone as an optional fourth column.');
    return result;
  }
  const rows = lines.slice(1).map((line, index) => ({ line, number: index + 2 }))
    .filter(({ line }) => line.trim().length > 0);
  result.sampledRowsCount = rows.length;
  result.estimatedTotalRows = result.isSample
    ? Math.max(rows.length, Math.round(rows.length * file.size / SAMPLE_BYTES))
    : rows.length;
  if (!rows.length) result.errors.push('The CSV must contain at least one recipient row.');

  for (const { line, number } of rows) {
    const cols = parseLine(line);
    if (!cols || cols.length < 3) {
      result.errors.push(`Row ${number}: expected at least three columns and balanced quotes.`);
    } else {
      const [recipientId, email, phone, timezone] = cols;
      if (!recipientId) result.errors.push(`Row ${number}: recipientId is required.`);
      if ((channel === 'EMAIL' || email) && !EMAIL_REGEX.test(email)) {
        result.errors.push(`Row ${number}: enter a valid email address.`);
      }
      if ((channel === 'SMS' || phone) && !PHONE_REGEX.test(phone.replace(/[\s\-()]/g, ''))) {
        result.errors.push(`Row ${number}: enter a valid phone number (7–15 digits).`);
      }
      if (result.previewRows.length < 5) {
        result.previewRows.push({ recipientId, email, phone, timezone: timezone || 'Asia/Kuala_Lumpur' });
      }
    }
    if (result.errors.length >= 5) break;
  }
  result.valid = result.errors.length === 0;
  return result;
}

export function buildSampleCsvContent(): string {
  return [
    'recipientId,email,phone,timezone',
    'mb-vip-2001,aisyah.rahman@maybank-client.my,+60123452001,Asia/Kuala_Lumpur',
    'mb-vip-2002,daniel.tan@maybank-client.my,+60123452002,Asia/Kuala_Lumpur',
    'aa-pax-2003,priya.nair@airasia-guest.my,+6598762003,Asia/Singapore',
    'cust-optout-01,sms.optout@maybank-client.my,+60123452004,Asia/Kuala_Lumpur',
    'cust-optout-02,email.optout@maybank-client.my,+60123452005,Asia/Kuala_Lumpur',
    'grab-pay-2006,wei.jian@grab-user.my,+60172342006,Asia/Kuala_Lumpur',
    'shp-vip-2007,nurul.huda@shopee-buyer.my,+60189902007,Asia/Kuala_Lumpur',
    'aa-intl-2008,kevin.chong@airasia-guest.my,+447700902008,Europe/London',
    'mb-intl-2009,farah.ali@maybank-client.my,+12125552009,America/New_York',
    'grab-sg-2010,melissa.lim@grab-user.my,+6581232010,Asia/Singapore'
  ].join('\n');
}

export function buildInvalidSampleCsvContent(): string {
  return [
    'recipientId,email,phone,timezone',
    ',missing.id@example.com,+60123459001,Asia/Kuala_Lumpur',
    'err-email-02,not-an-email,+60123459002,Asia/Kuala_Lumpur',
    'err-phone-03,bad.phone@example.com,abc-123,Asia/Kuala_Lumpur',
    'err-cols-04,only-two-columns',
    'err-both-05,bad@@mail.com,123,Asia/Kuala_Lumpur'
  ].join('\n');
}
