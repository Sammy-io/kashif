import { addDays, monthKey } from './dates';
import { applyDecisions } from './decisions';
import { horizon, recordPayments } from './records';
import type { Breach, DayPoint, Decision, Fils, ForecastResult, KashifData, MonthRow, Payment, Risk } from './types';

/** Within 20% above the limit counts as "close to your limit". */
export const WATCH_MARGIN = 1.2;

export function riskOf(lowest: Fils, safety: Fils): Risk {
  if (lowest < 0) return 'critical';
  if (lowest < safety) return 'danger';
  if (safety > 0 && lowest < safety * WATCH_MARGIN) return 'watch';
  return 'safe';
}

const signed = (p: Payment) => (p.dir === 'in' ? p.amount : -p.amount);

/** The biggest payments out in the two weeks up to a shortage: the plain answer to "why?". */
function causesOf(payments: Payment[], date: string): Payment[] {
  const from = addDays(date, -13);
  return payments
    .filter((p) => p.dir === 'out' && p.amount > 0 && p.date >= from && p.date <= date)
    .sort((a, b) => b.amount - a.amount || (a.date < b.date ? 1 : -1))
    .slice(0, 3);
}

/**
 * Closing balance = opening balance + money in - money out, worked out for every day.
 * Month ends alone can look healthy while the middle of the month runs short.
 */
export function forecast(data: KashifData, decisions: Decision[] = []): ForecastResult {
  const { start, end } = horizon(data);
  const safety = data.business.safety;
  const payments = applyDecisions(data, recordPayments(data), decisions)
    .filter((p) => p.date >= start && p.date <= end)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  const days: DayPoint[] = [];
  const months: MonthRow[] = [];
  let balance = data.business.balance;
  let i = 0;
  let lowest: DayPoint | null = null;
  let firstBreach: Breach | null = null;
  let daysBelow = 0;

  for (let date = start; date <= end; date = addDays(date, 1)) {
    const key = monthKey(date);
    let row = months[months.length - 1];
    if (!row || row.key !== key) {
      row = { key, open: balance, in: 0, out: 0, close: balance, low: Infinity, lowDate: date };
      months.push(row);
    }
    for (; i < payments.length && payments[i]!.date === date; i++) {
      const p = payments[i]!;
      balance += signed(p);
      if (p.dir === 'in') row.in += p.amount; else row.out += p.amount;
    }
    days.push({ date, balance });
    row.close = balance;
    if (balance < row.low) { row.low = balance; row.lowDate = date; }
    if (!lowest || balance < lowest.balance) lowest = { date, balance };
    if (balance < safety) {
      daysBelow++;
      firstBreach ??= { date, balance, short: safety - balance, causes: causesOf(payments, date) };
    }
  }
  return {
    start, end, safety, days, months, lowest: lowest!, firstBreach, daysBelow,
    endBalance: balance, risk: riskOf(lowest!.balance, safety), payments,
  };
}

export interface Comparison {
  winner: 'a' | 'b' | 'tie';
  reason: 'zero' | 'limit' | 'low' | 'end' | 'tie';
  a: ForecastResult; b: ForecastResult;
}
/** Safer = fewer days without cash, then fewer days below the limit, then a higher lowest day, then more cash at the end. */
export function compareResults(a: ForecastResult, b: ForecastResult): Comparison {
  const zero = (r: ForecastResult) => r.days.filter((d) => d.balance < 0).length;
  const checks: [Comparison['reason'], number][] = [
    ['zero', zero(b) - zero(a)],
    ['limit', b.daysBelow - a.daysBelow],
    ['low', a.lowest.balance - b.lowest.balance],
    ['end', a.endBalance - b.endBalance],
  ];
  const hit = checks.find(([, v]) => v !== 0);
  return { a, b, winner: !hit ? 'tie' : hit[1] > 0 ? 'a' : 'b', reason: hit?.[0] ?? 'tie' };
}

export interface Summary { in30: Fils; out30: Fils; in6: Fils; out6: Fils }
export function summarise(r: ForecastResult, today: string): Summary {
  const to = addDays(today, 29);
  const s: Summary = { in30: 0, out30: 0, in6: 0, out6: 0 };
  for (const p of r.payments) {
    if (p.date < today) continue;
    if (p.dir === 'in') s.in6 += p.amount; else s.out6 += p.amount;
    if (p.date <= to) { if (p.dir === 'in') s.in30 += p.amount; else s.out30 += p.amount; }
  }
  return s;
}
