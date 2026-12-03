/**
 * Pure rules for the vendor portal additions (documents, offer countdown, give-back,
 * earnings buckets, offline reason, batch and expiry). No network, no React: unit tested in
 * tests/unit/vendorGapRules.test.ts. Server contract: the shop repo's docs/VENDOR-PORTAL-2026-12.md.
 */

// ── Offer countdown ──────────────────────────────────────────────────────────────────────
export interface Countdown {
  /** "7:42 left" or "Overdue". */
  text: string;
  overdue: boolean;
}

/** Countdown to `offerExpiresAt`. Advisory only: an overdue offer can still be accepted. Null when no time is known. */
export function offerCountdown(expiresAt: number | null | undefined, now: number): Countdown | null {
  if (typeof expiresAt !== 'number' || !Number.isFinite(expiresAt) || expiresAt <= 0) return null;
  const left = expiresAt - now;
  if (left <= 0) return { text: 'Overdue', overdue: true };
  const secs = Math.ceil(left / 1000);
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return { text: `${m}:${String(s).padStart(2, '0')} left`, overdue: false };
}

// ── KYC documents ────────────────────────────────────────────────────────────────────────
export const DOCUMENT_SLOTS = [
  { key: 'pan', label: 'PAN card' },
  { key: 'gst', label: 'GST certificate' },
  { key: 'licence', label: 'Shop licence' },
  { key: 'bank', label: 'Bank proof' },
] as const;
export type DocumentKey = (typeof DOCUMENT_SLOTS)[number]['key'];

export const MAX_DOC_BYTES = 300 * 1024;
export const DOC_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'] as const;

export interface DocumentSummary {
  key: DocumentKey;
  name: string;
  mime: string;
  size: number;
  uploadedAt: number;
}

export interface DocumentRow {
  key: DocumentKey;
  label: string;
  uploaded: DocumentSummary | null;
  /** The team asked for this document. */
  requested: boolean;
  status: 'missing' | 'uploaded' | 'reupload';
}

/** Keeps only well-formed entries of the server's `documents` list. */
export function normalizeDocuments(raw: unknown): DocumentSummary[] {
  if (!Array.isArray(raw)) return [];
  const out: DocumentSummary[] = [];
  for (const r of raw as any[]) {
    const slot = DOCUMENT_SLOTS.find(d => d.key === r?.key);
    if (!slot) continue;
    out.push({
      key: slot.key,
      name: slot.label,
      mime: typeof r?.mime === 'string' ? r.mime : '',
      size: Number.isFinite(Number(r?.size)) ? Number(r.size) : 0,
      uploadedAt: Number.isFinite(Number(r?.uploadedAt)) ? Number(r.uploadedAt) : 0,
    });
  }
  return out;
}

/**
 * One row per document slot: uploaded or missing. A slot the team asked for (`requested` holds
 * names such as "PAN card") shows "reupload" so the vendor knows it is expected again.
 */
export function documentRows(uploaded: DocumentSummary[], requested: string[]): DocumentRow[] {
  const asked = requested.map(r => r.trim().toLowerCase());
  return DOCUMENT_SLOTS.map(slot => {
    const doc = uploaded.find(d => d.key === slot.key) ?? null;
    const isRequested = asked.includes(slot.label.toLowerCase()) || asked.includes(slot.key);
    return {
      key: slot.key,
      label: slot.label,
      uploaded: doc,
      requested: isRequested,
      status: isRequested ? 'reupload' : doc ? 'uploaded' : 'missing',
    };
  });
}

/** Normalises a picker mime type (some pickers report image/jpg). */
export function documentMime(mime: string | null | undefined): string {
  const m = (mime || '').toLowerCase();
  return m === 'image/jpg' ? 'image/jpeg' : m;
}

/** Checks a picked file before it is read: returns the problem in plain words, or '' when it can be sent. */
export function documentFileError(mime: string | null | undefined, size: number | null | undefined): string {
  if (!(DOC_MIMES as readonly string[]).includes(documentMime(mime))) return 'Choose a JPG, PNG, WebP or PDF file.';
  if (typeof size === 'number' && size > MAX_DOC_BYTES) {
    return `That file is ${Math.ceil(size / 1024)} KB. Keep it under ${MAX_DOC_BYTES / 1024} KB (a smaller photo or a compressed PDF).`;
  }
  if (typeof size === 'number' && size <= 0) return 'That file is empty.';
  return '';
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  return bytes < 1024 ? `${bytes} B` : `${Math.round(bytes / 1024)} KB`;
}

// ── Give an order back ───────────────────────────────────────────────────────────────────
export const GIVE_BACK_NOTE_MIN = 3;
export const GIVE_BACK_NOTE_MAX = 200;

/** Only an accepted (preparing) or packed order, not one already READY_FOR_PICKUP, can be given back. */
export function canGiveBack(status: string | null | undefined): boolean {
  return status === 'VENDOR_ACCEPTED' || status === 'PACKED';
}

/** The cancel route takes the same reason codes as decline; free text goes in `note` with OTHER. */
export function giveBackBody(reasonCode: string, note: string): { reason: string; note?: string } {
  if (reasonCode !== 'OTHER') return { reason: reasonCode };
  return { reason: 'OTHER', note: note.trim().slice(0, GIVE_BACK_NOTE_MAX) };
}

export function giveBackError(reasonCode: string | null, note: string): string {
  if (!reasonCode) return 'Choose why you cannot fulfil this order.';
  if (reasonCode === 'OTHER' && note.trim().length < GIVE_BACK_NOTE_MIN) return 'Add a short note for the other reason.';
  return '';
}

// ── Earnings buckets ─────────────────────────────────────────────────────────────────────
export interface EarningsBucket {
  key: string;
  orders: number;
  gross: number;
  commission: number | null;
  net: number | null;
}

function money(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Keeps well-formed daily or weekly buckets (newest first, as sent). Missing lists become empty. */
export function normalizeBuckets(raw: unknown): EarningsBucket[] {
  if (!Array.isArray(raw)) return [];
  const out: EarningsBucket[] = [];
  for (const r of raw as any[]) {
    const key = typeof r?.key === 'string' ? r.key : '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) continue;
    out.push({
      key,
      orders: Math.max(0, Math.floor(Number(r?.orders) || 0)),
      gross: money(r?.gross) ?? 0,
      commission: money(r?.commission),
      net: money(r?.net),
    });
  }
  return out;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function shortDate(key: string): string {
  const [, m, d] = key.split('-').map(Number);
  return `${d} ${MONTHS[m - 1] ?? ''}`.trim();
}

/** "3 Dec" for a day bucket, "Week of 1 Dec" for a week bucket. */
export function bucketLabel(key: string, kind: 'daily' | 'weekly'): string {
  return kind === 'weekly' ? `Week of ${shortDate(key)}` : shortDate(key);
}

/** What to show as the bucket's amount: net when the commission rate is set, otherwise the gross order value. */
export function bucketAmount(b: EarningsBucket): { value: number; isNet: boolean } {
  return b.net !== null ? { value: b.net, isNet: true } : { value: b.gross, isNet: false };
}

// ── Going offline ────────────────────────────────────────────────────────────────────────
export const OFFLINE_REASON_MIN = 3;
export const OFFLINE_REASON_MAX = 120;

/** '' when fine. The reason is optional; when typed it must be 3 to 120 characters. */
export function offlineReasonError(reason: string): string {
  const t = reason.trim();
  if (!t) return '';
  if (t.length < OFFLINE_REASON_MIN) return `Use at least ${OFFLINE_REASON_MIN} characters, or leave it empty.`;
  if (t.length > OFFLINE_REASON_MAX) return `Keep it under ${OFFLINE_REASON_MAX} characters.`;
  return '';
}

/** The reason to send with a go-offline call, or undefined to send none. */
export function offlineReasonValue(reason: string): string | undefined {
  const t = reason.trim();
  return t && !offlineReasonError(t) ? t : undefined;
}

// ── Batch and expiry ─────────────────────────────────────────────────────────────────────
export const BATCH_NO_MAX = 30;

export function batchNoError(value: string): string {
  const t = value.trim();
  if (t.length > BATCH_NO_MAX) return `Keep the batch number under ${BATCH_NO_MAX} characters.`;
  if (/[<>]/.test(t)) return 'The batch number cannot contain < or >.';
  return '';
}

/** '' when fine (empty is fine). Expects YYYY-MM-DD. */
export function expiryDateError(value: string): string {
  const t = value.trim();
  if (!t) return '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return 'Write the date like 2027-03-31.';
  const d = new Date(`${t}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== t) return 'That date does not exist.';
  return '';
}

/** Whole days from `now` to the expiry date (negative once expired), or null with no valid date. */
export function daysToExpiry(expiryDate: string | undefined | null, now: number): number | null {
  if (!expiryDate || expiryDateError(expiryDate)) return null;
  const end = Date.parse(`${expiryDate}T00:00:00Z`);
  const today = Date.parse(`${new Date(now).toISOString().slice(0, 10)}T00:00:00Z`);
  return Math.round((end - today) / 86_400_000);
}

export function expiryLabel(days: number | null): string {
  if (days === null) return '';
  if (days < 0) return `Expired ${-days} ${-days === 1 ? 'day' : 'days'} ago`;
  if (days === 0) return 'Expires today';
  return `Expires in ${days} ${days === 1 ? 'day' : 'days'}`;
}
