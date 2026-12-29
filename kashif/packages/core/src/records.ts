import { addDays, addMonths, diffDays, endOfMonth, maxDate, minDate } from './dates';
import type { Cheque, ISODate, KashifData, Payment, Txn } from './types';

export const HORIZON_MONTHS = 6;
export const DUE_SOON_DAYS = 14;

export const horizon = (data: KashifData) => ({
  start: data.business.balanceDate,
  end: endOfMonth(addMonths(data.business.balanceDate, HORIZON_MONTHS - 1)),
});

/** The day we count as "now". Demo balances can be dated a few days ahead of the real calendar. */
export const effectiveToday = (data: KashifData, today: ISODate) => maxDate(today, data.business.balanceDate);

export function occurrences(t: Pick<Txn, 'date' | 'repeat' | 'until'>, from: ISODate, to: ISODate): ISODate[] {
  const last = t.until ? minDate(t.until, to) : to;
  const out: ISODate[] = [];
  if (t.repeat === 'none') return t.date >= from && t.date <= last ? [t.date] : [];
  if (t.repeat === 'monthly') {
    for (let i = 0; ; i++) {
      const d = addMonths(t.date, i);
      if (d > last) break;
      if (d >= from) out.push(d);
    }
    return out;
  }
  const step = t.repeat === 'weekly' ? 7 : 1;
  const skip = t.date < from ? Math.ceil(diffDays(t.date, from) / step) : 0;
  for (let d = addDays(t.date, skip * step); d <= last; d = addDays(d, step)) out.push(d);
  return out;
}

/**
 * Turns the owner's records into dated payments.
 * Unpaid items dated before the balance date are handled carefully:
 * money coming in is NOT counted until it gets a new date; money the owner still owes is counted on day one.
 */
export function recordPayments(data: KashifData): Payment[] {
  const { start, end } = horizon(data);
  const list: Payment[] = [];
  const one = (date: ISODate, settled: boolean, p: Omit<Payment, 'date'>) => {
    if (date > end) return;
    if (date >= start) list.push({ ...p, date });
    else if (!settled && p.dir === 'out') list.push({ ...p, date: start });
  };
  for (const t of data.txns) {
    const p = { dir: t.dir, amount: t.amount, label: t.description, source: 'txn' as const, refId: t.id };
    if (t.repeat === 'none') one(t.status === 'done' ? t.settledOn ?? t.date : t.date, t.status === 'done', p);
    else for (const date of occurrences(t, start, end)) list.push({ ...p, date });
  }
  for (const c of data.cheques) {
    if (c.status === 'cancelled') continue;
    // A bounced incoming cheque is not expected money. A bounced cheque the owner wrote is still owed.
    if (c.status === 'bounced' && c.dir === 'in') continue;
    const settled = c.status === 'cleared';
    one(settled ? c.settledOn ?? c.due : c.due, settled, {
      dir: c.dir, amount: c.amount, label: c.party, source: 'cheque', refId: c.id,
    });
  }
  return list;
}

export type ChequeView = 'pending' | 'soon' | 'overdue' | 'cleared' | 'bounced' | 'cancelled';
/** "Due soon" and "overdue" follow from the date, so they are never stored and never go stale. */
export function chequeView(c: Cheque, today: ISODate): ChequeView {
  if (c.status !== 'pending') return c.status;
  if (c.due < today) return 'overdue';
  return diffDays(today, c.due) <= DUE_SOON_DAYS ? 'soon' : 'pending';
}
export const isOverdue = (t: Txn, today: ISODate) => t.repeat === 'none' && t.status === 'expected' && t.date < today;

/** Actual cash: the entered balance plus only what is confirmed since then. */
export function actualCash(data: KashifData, today: ISODate) {
  const { balance, balanceDate: from } = data.business;
  const inRange = (d: ISODate) => d >= from && d <= today;
  let total = balance;
  for (const t of data.txns)
    if (t.repeat === 'none' && t.status === 'done' && inRange(t.settledOn ?? t.date)) total += t.dir === 'in' ? t.amount : -t.amount;
  for (const c of data.cheques)
    if (c.status === 'cleared' && inRange(c.settledOn ?? c.due)) total += c.dir === 'in' ? c.amount : -c.amount;
  return total;
}

export function settleCheque(c: Cheque, status: Cheque['status'], today: ISODate): Cheque {
  return { ...c, status, settledOn: status === 'cleared' ? minDate(c.due, today) : undefined };
}
export function settleTxn(t: Txn, done: boolean, today: ISODate): Txn {
  return { ...t, status: done ? 'done' : 'expected', settledOn: done ? minDate(t.date, today) : undefined };
}

let counter = 0;
export const uid = (prefix = 'id') => `${prefix}_${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const upsert = <T extends { id: string }>(list: T[], item: T): T[] =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
export const without = <T extends { id: string }>(list: T[], id: string): T[] => list.filter((x) => x.id !== id);
