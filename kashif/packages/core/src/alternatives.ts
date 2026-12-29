import { addDays, addMonths, diffDays } from './dates';
import { applyDecisions } from './decisions';
import { forecast } from './forecast';
import { horizon } from './records';
import type { Decision, Fils, ForecastResult, ISODate, KashifData, Text } from './types';

export type AltKind = 'wait' | 'split' | 'fewer' | 'deadline' | 'supplier' | 'collect' | 'pause';
export interface Alternative {
  kind: AltKind;
  /** Values for the sentence shown to the owner. */
  vars: { date?: ISODate; parts?: number; amount?: Fils; days?: number; party?: Text; count?: number };
  decisions: Decision[];
  result: ForecastResult;
  /** True only when every one of the days was re-checked and none is below the limit. */
  solves: boolean;
}

type Dated = Extract<Decision, { kind: 'equipment' | 'expense' | 'hire' }>;
const isDated = (d: Decision): d is Dated => d.kind === 'equipment' || d.kind === 'expense' || d.kind === 'hire';

/**
 * Looks for safer ways to do the same thing. Every suggestion is run through the same forecast,
 * so "safe" is a calculation result and never a guess.
 */
export function findAlternatives(data: KashifData, primary: Decision, others: Decision[] = []): Alternative[] {
  const now = forecast(data, [primary, ...others]);
  if (!now.firstBreach) return [];
  const { start, end } = horizon(data);
  const fits = (d: Decision) => d.kind === 'hire' ? d.date <= end : applyDecisions(data, [], [d]).every((p) => p.date <= end);
  const attempt = (kind: AltKind, vars: Alternative['vars'], decisions: Decision[]): Alternative => {
    const result = forecast(data, decisions);
    return { kind, vars, decisions, result, solves: !result.firstBreach };
  };
  /** First option that works; if none does, the one that helps most. */
  const pick = (list: Alternative[]): Alternative | undefined =>
    list.find((a) => a.solves) ?? list.slice().sort((a, b) => b.result.lowest.balance - a.result.lowest.balance)[0];

  /** For splitting, prefer a plan with some room to spare over one that only just clears the limit. */
  const roomy = (list: Alternative[]) => list.find((a) => a.result.risk === 'safe') ?? pick(list);

  const found: (Alternative | undefined)[] = [];

  if (isDated(primary)) {
    const later = [1, 2, 3, 4, 5]
      .map((n) => ({ ...primary, date: addMonths(primary.date, n) }))
      .filter((d) => d.date <= end && fits(d));
    found.push(pick(later.map((d) => attempt('wait', { date: d.date }, [d, ...others]))));
  }
  if (primary.kind === 'equipment' || (primary.kind === 'expense' && primary.repeat === 'none')) {
    const price = primary.kind === 'equipment' ? primary.price : primary.amount;
    const have = primary.kind === 'equipment' ? primary.parts : 1;
    const splits = [2, 3, 4, 5, 6].filter((n) => n > have).map((n): Decision =>
      ({ kind: 'equipment', name: primary.name, price, date: primary.date, method: primary.method, parts: n })).filter(fits);
    found.push(roomy(splits.map((d) => {
      const parts = (d as Extract<Decision, { kind: 'equipment' }>).parts;
      return attempt('split', { parts, amount: Math.floor(price / parts) }, [d, ...others]);
    })));
  }
  if (primary.kind === 'hire' && primary.count > 1) {
    const fewer = Array.from({ length: primary.count - 1 }, (_, i) => primary.count - 1 - i);
    found.push(pick(fewer.map((count) => attempt('fewer', { count }, [{ ...primary, count }, ...others]))));
  }
  // "When is the latest they can pay me and I am still fine?"
  if (primary.kind === 'delay' && (primary.dir ?? 'in') === 'in') {
    for (let days = primary.days - 1; days >= 1; days--) {
      const alt = attempt('deadline', { date: addDays(primary.date, days), days }, [{ ...primary, days }, ...others]);
      if (alt.solves) { found.push(alt); break; }
    }
  }
  if (primary.kind === 'bounce') {
    const latest = primary.recoverOn ? addDays(primary.recoverOn, -1) : end;
    for (let n = diffDays(primary.date, latest); n >= 1; n--) {
      const on = addDays(primary.date, n);
      const alt = attempt('deadline', { date: on, days: n }, [{ ...primary, recoverOn: on }, ...others]);
      if (alt.solves) { found.push(alt); break; }
    }
  }

  // Ask the supplier behind the biggest payment before the shortage for more time.
  const breach = now.firstBreach.date;
  const bill = now.payments
    .filter((p) => p.dir === 'out' && p.source === 'cheque' && p.refId && p.date <= breach)
    .sort((a, b) => b.amount - a.amount || (a.date < b.date ? 1 : -1))[0];
  if (bill?.refId) {
    const tries = [15, 30, 45].filter((n) => addDays(bill.date, n) <= end).map((days) =>
      attempt('supplier', { party: bill.label, date: bill.date, days, amount: bill.amount },
        [primary, ...others, { kind: 'delay', dir: 'out', refId: bill.refId!, amount: bill.amount, date: bill.date, days }]));
    found.push(pick(tries));
  }
  // Money already late and therefore not counted in the forecast.
  const late = [
    ...data.txns.filter((t) => t.dir === 'in' && t.repeat === 'none' && t.status === 'expected' && t.date < start)
      .map((t) => ({ id: t.id, amount: t.amount, party: t.description })),
    ...data.cheques.filter((c) => c.dir === 'in' && (c.status === 'bounced' || (c.status === 'pending' && c.due < start)))
      .map((c) => ({ id: c.id, amount: c.amount, party: c.party })),
  ].sort((a, b) => b.amount - a.amount)[0];
  if (late) {
    const on = addDays(start, 7);
    found.push(attempt('collect', { party: late.party, amount: late.amount, date: on }, [primary, ...others, { kind: 'collect', refId: late.id, on }]));
  }
  const waitable = data.txns.filter((t) => t.canWait && t.dir === 'out');
  if (waitable.length) {
    found.push(attempt('pause', { count: waitable.length }, [primary, ...others, { kind: 'pause', ids: waitable.map((t) => t.id) }]));
  }

  return found
    .filter((a): a is Alternative => !!a && (a.solves || a.result.lowest.balance > now.lowest.balance))
    .sort((a, b) => Number(b.solves) - Number(a.solves));
}
