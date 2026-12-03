/**
 * Vendor portal additions: KYC documents, pickup code and the payout ledger buckets.
 * Contract: the shop repo's docs/VENDOR-PORTAL-2026-12.md (GET/POST /api/vendor/documents,
 * GET /api/vendor/orders/{id}/pickup, GET /api/vendor/payouts).
 */
import { vendorFetch } from './http';
import {
  normalizeBuckets,
  normalizeDocuments,
  type DocumentKey,
  type DocumentSummary,
  type EarningsBucket,
} from './vendorGapRules';

export interface DocumentsState {
  documents: DocumentSummary[];
  /** Names the team asked for, such as "PAN card". */
  requested: string[];
}

export interface PickupInfo {
  orderId: string;
  status: string;
  /** The 6-digit code, or null when the order is not (or no longer) waiting for pickup. */
  code: string | null;
  verifiedAt: number | null;
}

export interface PayoutBuckets {
  daily: EarningsBucket[];
  weekly: EarningsBucket[];
}

export const portalApi = {
  documents: async (): Promise<DocumentsState> => {
    const res = await vendorFetch<{ ok: true; documents?: unknown; requested?: unknown }>('/api/vendor/documents');
    return {
      documents: normalizeDocuments(res.documents),
      requested: Array.isArray(res.requested) ? res.requested.filter((r): r is string => typeof r === 'string') : [],
    };
  },
  /** Uploads one document as a data URL (type and size are checked by the caller and again by the server). */
  uploadDocument: async (key: DocumentKey, dataUrl: string): Promise<{ documents: DocumentSummary[]; resubmitted: boolean }> => {
    const res = await vendorFetch<{ ok: true; documents?: unknown; resubmitted?: boolean }>('/api/vendor/documents', {
      method: 'POST',
      body: { key, dataUrl },
    });
    return { documents: normalizeDocuments(res.documents), resubmitted: res.resubmitted === true };
  },
  pickup: async (orderId: string): Promise<PickupInfo> => {
    const res = await vendorFetch<{ ok: true; orderId?: string; status?: string; code?: unknown; verifiedAt?: unknown }>(
      `/api/vendor/orders/${encodeURIComponent(orderId)}/pickup`,
    );
    return {
      orderId: typeof res.orderId === 'string' ? res.orderId : orderId,
      status: typeof res.status === 'string' ? res.status : '',
      code: typeof res.code === 'string' && /^\d{6}$/.test(res.code) ? res.code : null,
      verifiedAt: typeof res.verifiedAt === 'number' ? res.verifiedAt : null,
    };
  },
  /** Daily (14 days) and weekly (8 weeks) earnings. Older servers that send neither give empty lists. */
  payoutBuckets: async (): Promise<PayoutBuckets> => {
    const res = await vendorFetch<{ ok: true; daily?: unknown; weekly?: unknown }>('/api/vendor/payouts');
    return { daily: normalizeBuckets(res.daily), weekly: normalizeBuckets(res.weekly) };
  },
};
