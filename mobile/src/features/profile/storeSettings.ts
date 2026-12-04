/**
 * Pure rules for the Profile editors (store location, delivery pincodes, opening hours), the same checks the website
 * Profile uses. No native imports, so the unit tests run in Node.
 */
import { PINCODE_RE, MAX_SERVICE_PINCODES, parseTime, type Meridiem } from '../onboarding/validation';

export const LOCKED_COPY = 'Set by the GlowVai team';

export type ProfileField = 'coordinates' | 'servicePincodes' | 'operatingHours';

export function isLocked(locked: string[] | undefined | null, field: ProfileField): boolean {
  return !!locked?.includes(field);
}

export interface Coordinates {
  latitude: number;
  longitude: number;
}

/** India's bounding box, loosely: catches a swapped latitude/longitude or a 0,0 reading. */
export function validCoordinates(c: Coordinates | null | undefined): c is Coordinates {
  if (!c) return false;
  const { latitude, longitude } = c;
  return Number.isFinite(latitude) && Number.isFinite(longitude) && latitude >= 6 && latitude <= 38 && longitude >= 68 && longitude <= 98;
}

/** "12.97160, 77.59460" */
export function formatCoordinates(c: Coordinates): string {
  return `${c.latitude.toFixed(5)}, ${c.longitude.toFixed(5)}`;
}

export function mapsUrl(c: Coordinates): string {
  return `https://www.google.com/maps/search/?api=1&query=${c.latitude},${c.longitude}`;
}

/** Splits typed text ("560001, 560002 560003") into unique 6-digit pincodes, in order. */
export function parsePincodes(text: string): string[] {
  const out: string[] = [];
  for (const part of text.split(/[\s,;]+/)) {
    if (part && !out.includes(part)) out.push(part);
  }
  return out;
}

/** '' when fine, otherwise a sentence for the vendor. The store's own pincode must stay in the list. */
export function pincodeError(list: string[], storePincode?: string): string {
  if (!list.length) return 'Add at least one pincode you deliver to.';
  if (list.length > MAX_SERVICE_PINCODES) return `Add up to ${MAX_SERVICE_PINCODES} pincodes.`;
  const bad = list.find(p => !PINCODE_RE.test(p));
  if (bad) return `"${bad}" is not a valid pincode. Pincodes have 6 digits and do not start with 0.`;
  if (storePincode && PINCODE_RE.test(storePincode) && !list.includes(storePincode)) return `Your store's own pincode (${storePincode}) must be included.`;
  return '';
}

export interface TimeInput {
  time: string;
  meridiem: Meridiem;
}

/** '' when fine. Opening must be earlier than closing on the same day. */
export function hoursError(open: TimeInput, close: TimeInput): string {
  const a = parseTime(open.time, open.meridiem);
  const b = parseTime(close.time, close.meridiem);
  if (a === null) return 'Enter the opening time like 09:00.';
  if (b === null) return 'Enter the closing time like 09:00.';
  if (b <= a) return 'Closing time must be after opening time.';
  return '';
}

/** Initial map region centred on a store position (about 1 km across). */
export function storeMapRegion(c: Coordinates) {
  return { latitude: c.latitude, longitude: c.longitude, latitudeDelta: 0.01, longitudeDelta: 0.01 };
}
