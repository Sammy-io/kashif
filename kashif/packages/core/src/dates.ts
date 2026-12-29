import type { ISODate } from './types';

const pad = (n: number) => String(n).padStart(2, '0');
export const iso = (y: number, m: number, d: number): ISODate => `${y}-${pad(m)}-${pad(d)}`;
export const parts = (s: ISODate) => {
  const [y, m, d] = s.split('-').map(Number);
  return { y: y!, m: m!, d: d! };
};
const toUtc = (s: ISODate) => { const p = parts(s); return Date.UTC(p.y, p.m - 1, p.d); };
const fromUtc = (n: number): ISODate => new Date(n).toISOString().slice(0, 10);
const DAY = 86_400_000;

export const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
export const addDays = (s: ISODate, n: number): ISODate => fromUtc(toUtc(s) + n * DAY);
export const diffDays = (a: ISODate, b: ISODate) => Math.round((toUtc(b) - toUtc(a)) / DAY);

/** Keeps the day of the month; short months use their last day (31 Jan + 1 month = 28 Feb). */
export function addMonths(s: ISODate, n: number): ISODate {
  const { y, m, d } = parts(s);
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return iso(ny, nm, Math.min(d, daysInMonth(ny, nm)));
}
export const monthKey = (s: ISODate) => s.slice(0, 7);
export const startOfMonth = (s: ISODate) => `${monthKey(s)}-01`;
export const endOfMonth = (s: ISODate) => { const { y, m } = parts(s); return iso(y, m, daysInMonth(y, m)); };
/** 0 = Sunday. */
export const weekday = (s: ISODate) => new Date(toUtc(s)).getUTCDay();

export function isValidDate(s: unknown): s is ISODate {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const { y, m, d } = parts(s);
  return y >= 1990 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}
/** The owner's own calendar day, not UTC's. */
export const todayISO = (now = new Date()): ISODate => iso(now.getFullYear(), now.getMonth() + 1, now.getDate());

export const maxDate = (a: ISODate, b: ISODate) => (a > b ? a : b);
export const minDate = (a: ISODate, b: ISODate) => (a < b ? a : b);
