/**
 * Stale-while-revalidate store for GET responses: a memory map in front of AsyncStorage, keyed by account and path.
 * The API client writes every good GET here and falls back to it when GlowVai cannot be reached, so Orders, Inventory,
 * Earnings, Alerts and Profile still show the last data instead of a full-screen error.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFIX = 'glowvai.vendor.cache.v1:';
const MAX_BYTES = 250_000;
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

interface Entry {
  at: number;
  data: unknown;
}

const memory = new Map<string, Entry>();

const keyOf = (uid: string, path: string) => `${PREFIX}${uid}:${path}`;

export async function readCache<T>(uid: string, path: string): Promise<{ data: T; at: number } | null> {
  const key = keyOf(uid, path);
  const hit = memory.get(key);
  if (hit) return { data: hit.data as T, at: hit.at };
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return null;
    const entry = JSON.parse(raw) as Entry;
    if (!entry || typeof entry.at !== 'number' || Date.now() - entry.at > MAX_AGE_MS) return null;
    memory.set(key, entry);
    return { data: entry.data as T, at: entry.at };
  } catch {
    return null;
  }
}

export function writeCache(uid: string, path: string, data: unknown): void {
  const entry: Entry = { at: Date.now(), data };
  const key = keyOf(uid, path);
  memory.set(key, entry);
  try {
    const raw = JSON.stringify(entry);
    if (raw.length <= MAX_BYTES) void AsyncStorage.setItem(key, raw).catch(() => {});
  } catch {
    // Not serialisable or storage unavailable: the memory copy is enough.
  }
}

/** Drops every saved response (sign-out). */
export async function clearResponseCache(): Promise<void> {
  memory.clear();
  try {
    const keys = await AsyncStorage.getAllKeys();
    const mine = keys.filter(k => k.startsWith(PREFIX));
    if (mine.length) await AsyncStorage.multiRemove(mine);
  } catch {
    // Nothing to clear.
  }
}
