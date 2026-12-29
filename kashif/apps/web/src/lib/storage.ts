import type { KashifData } from '@kashif/core';

/** The only file that touches browser storage. If the browser blocks it, the app carries on in memory. */
const memory = new Map<string, string>();
export let storageWorks = true;
try {
  localStorage.setItem('kashif.probe', '1');
  localStorage.removeItem('kashif.probe');
} catch { storageWorks = false; }

export function read<T>(key: string): T | null {
  try {
    const raw = storageWorks ? localStorage.getItem(`kashif.${key}`) : memory.get(key) ?? null;
    return raw ? (JSON.parse(raw) as T) : null;
  } catch { return null; }
}
/** Returns false when the value could not be kept, so the screen can say so. */
export function write(key: string, value: unknown): boolean {
  const raw = JSON.stringify(value);
  memory.set(key, raw);
  if (!storageWorks) return false;
  try { localStorage.setItem(`kashif.${key}`, raw); return true; } catch { return false; }
}
export function remove(key: string) {
  memory.delete(key);
  try { localStorage.removeItem(`kashif.${key}`); } catch { /* nothing was stored */ }
}

export const readData = (user: string): KashifData | null => {
  const d = read<KashifData>(`data.${user}`);
  return d?.version === 1 && d.business && Array.isArray(d.txns) && Array.isArray(d.cheques) && Array.isArray(d.scenarios) ? d : null;
};
export const writeData = (user: string, d: KashifData) => write(`data.${user}`, d);
