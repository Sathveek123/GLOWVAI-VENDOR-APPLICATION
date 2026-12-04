/** Order shape and the allow-list normalizer (pure: no React Native imports, so it is unit tested). */
import type { SubstitutionPreference, TimelineEvent, TimelineStage } from '../services/vendorApi/orders';

export interface OrderItem {
  productId: string;
  productName: string;
  brand?: string;
  quantity: number;
  /** Unit price of the item (₹). */
  price: number;
  imageUrl?: string;
  variantId?: string | null;
  variantLabel?: string | null;
}

const SUBSTITUTION_VALUES: readonly string[] = ['ALLOW_SUBSTITUTE', 'NO_SUBSTITUTE', 'CALL_ME'];
const TIMELINE_STAGES: readonly string[] = ['ACCEPTED', 'PACKED', 'HANDED_TO_RIDER'];

/** A vendor-safe order (the server's VendorOrder projection, with safe types). */
export interface Order {
  orderId: string;
  /** What to show and match with GlowVai (the server sends the order id). */
  reference: string;
  status: string;
  vendorStatus?: string;
  /** True while the order is an open offer to this store. */
  isOffer: boolean;
  items: OrderItem[];
  itemCount: number;
  /** Sum of unit price x quantity. Not the customer's bill and not the store's earnings. */
  itemsValue: number;
  placedAt: number;
  updatedAt: number;
  acceptedAt?: number;
  packedAt?: number;
  /** Offers only: when the offer is due to be answered (advisory). */
  offerExpiresAt?: number;
  /** First name only, and only after this store accepted the order. */
  customerFirstName?: string;
  cancelled: boolean;
  cancellationReason?: string;
  /** Read-only: what the customer chose if an item cannot be supplied. */
  substitutionPreference: SubstitutionPreference | null;
  /** Stages reached (my orders only), from the older array form of `timeline`. */
  timeline: TimelineEvent[];
  // Order-flow fields. All optional: an older server omits them and the screens fall back to the fields above.
  paymentMethod?: PaymentMethod;
  /** Area and pincode are always safe to show. The first name only after accept. */
  customer?: { firstName?: string; area?: string; pincode?: string };
  distanceKm?: number | null;
  /** Per-stage times from the object form of `timeline` (ms, null when not reached). */
  stamps?: OrderStamps;
  rider?: { firstName: string; vehicle: string } | null;
  dispatch?: { state: DispatchState };
  sla?: { packBy: number | null; packMinutes: number };
  earnings?: { orderValue: number; commissionPct: number | null; net: number | null };
}

export type PaymentMethod = 'COD' | 'ONLINE';
export type DispatchState = 'NOT_STARTED' | 'FINDING_RIDER' | 'RIDER_ASSIGNED' | 'RIDER_AT_STORE' | 'PICKED_UP' | 'EXHAUSTED';
const DISPATCH_STATES: readonly string[] = ['NOT_STARTED', 'FINDING_RIDER', 'RIDER_ASSIGNED', 'RIDER_AT_STORE', 'PICKED_UP', 'EXHAUSTED'];
const STAMP_KEYS = ['placedAt', 'acceptedAt', 'packedAt', 'readyAt', 'riderAssignedAt', 'pickedUpAt', 'deliveredAt', 'cancelledAt'] as const;
export type OrderStamps = Record<(typeof STAMP_KEYS)[number], number | null>;

function num(value: unknown): number | undefined {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return typeof n === 'number' && Number.isFinite(n) ? n : undefined;
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

/**
 * Maps a VendorOrder from the server into the app's order shape. Only the projection's
 * fields are read; anything else on the object is dropped.
 */
export function normalizeOrder(raw: any): Order {
  const r = raw || {};
  const items: OrderItem[] = (Array.isArray(r.items) ? r.items : []).map((it: any) => ({
    productId: text(it?.productId) || '',
    productName: text(it?.title) || 'Unnamed item',
    brand: text(it?.brand),
    quantity: Math.max(0, Math.floor(num(it?.quantity) ?? 0)),
    price: num(it?.unitPrice) ?? 0,
    imageUrl: text(it?.imageUrl) && /^https?:\/\//i.test(String(it.imageUrl)) ? String(it.imageUrl).trim() : undefined,
    variantId: text(it?.variantId) ?? null,
    variantLabel: text(it?.variantLabel) ?? null,
  }));
  const orderId = text(r.orderId) || '';
  const status = text(r.status) || 'UNKNOWN';
  const isOffer = r.isOffer === true;
  const cancelled = r.cancelled === true || status === 'CANCELLED';
  const computedValue = items.reduce((sum, it) => sum + it.price * it.quantity, 0);
  const firstName = !isOffer ? text(r.customerFirstName)?.split(/\s+/)[0] : undefined;
  // The server names the per-stage times `stageTimes` (`timeline` stays the older array). An object `timeline` is accepted too.
  const rawTimeline = r.stageTimes && typeof r.stageTimes === 'object' ? r.stageTimes : r.timeline;
  const stamps: OrderStamps | undefined =
    rawTimeline && typeof rawTimeline === 'object' && !Array.isArray(rawTimeline)
      ? (Object.fromEntries(STAMP_KEYS.map(k => [k, num(rawTimeline[k]) ?? null])) as OrderStamps)
      : undefined;
  const cust = r.customer && typeof r.customer === 'object' ? r.customer : null;
  const custFirst = !isOffer ? (text(cust?.firstName) ?? text(r.customerFirstName))?.split(/\s+/)[0] : undefined;
  const area = text(cust?.area);
  const pincode = text(cust?.pincode);
  const rider = r.rider && typeof r.rider === 'object' && text(r.rider.firstName)
    ? { firstName: text(r.rider.firstName)!.split(/\s+/)[0], vehicle: text(r.rider.vehicle) ?? '' }
    : null;
  const dispatchState = r.dispatch && DISPATCH_STATES.includes(r.dispatch.state) ? (r.dispatch.state as DispatchState) : undefined;
  const earn = r.earnings && typeof r.earnings === 'object' ? r.earnings : null;
  return {
    orderId,
    reference: text(r.reference) || orderId,
    status,
    vendorStatus: text(r.vendorStatus),
    isOffer,
    items,
    itemCount: num(r.itemCount) ?? items.reduce((n, it) => n + it.quantity, 0),
    itemsValue: num(r.itemsValue) ?? computedValue,
    placedAt: num(r.placedAt) ?? 0,
    updatedAt: num(r.updatedAt) ?? 0,
    acceptedAt: num(r.acceptedAt),
    packedAt: num(r.packedAt),
    offerExpiresAt: isOffer ? num(r.offerExpiresAt) : undefined,
    customerFirstName: firstName ?? custFirst,
    paymentMethod: r.paymentMethod === 'COD' || r.paymentMethod === 'ONLINE' ? r.paymentMethod : undefined,
    customer: area || pincode || custFirst ? { firstName: custFirst, area, pincode } : undefined,
    distanceKm: num(r.distanceKm) ?? null,
    stamps,
    rider,
    dispatch: dispatchState ? { state: dispatchState } : undefined,
    sla: r.sla && typeof r.sla === 'object' ? { packBy: num(r.sla.packBy) ?? null, packMinutes: num(r.sla.packMinutes) ?? 10 } : undefined,
    earnings: earn ? { orderValue: num(earn.orderValue) ?? computedValue, commissionPct: num(earn.commissionPct) ?? null, net: num(earn.net) ?? null } : undefined,
    cancelled,
    cancellationReason: cancelled ? text(r.cancellationReason) : undefined,
    substitutionPreference: !isOffer && SUBSTITUTION_VALUES.includes(r.substitutionPreference) ? (r.substitutionPreference as SubstitutionPreference) : null,
    timeline: !isOffer && Array.isArray(r.timeline)
      ? r.timeline
          .filter((e: any) => TIMELINE_STAGES.includes(e?.stage))
          .map((e: any) => ({ stage: e.stage as TimelineStage, at: num(e.at) ?? null }))
      : [],
  };
}

