import type { Alternative } from './alternatives';
import { addDays, addMonths } from './dates';
import { t } from './i18n';
import { recordPayments } from './records';
import type { Cheque, Decision, DecisionKind, ISODate, KashifData, Text, Txn } from './types';

const both = (f: (l: 'en' | 'ar') => string): Text => ({ en: f('en'), ar: f('ar') });
const say = (v: Text, l: 'en' | 'ar') => (typeof v === 'string' ? v : v[l]);
export const DECISION_KINDS: DecisionKind[] = ['equipment', 'hire', 'delay', 'bounce', 'expense'];

/** A short automatic name, so an unsaved decision can still be read in a comparison. */
export function decisionName(d: Decision, data: KashifData): Text {
  const party = (id?: string): Text | null => data.cheques.find((c) => c.id === id)?.party ?? data.txns.find((x) => x.id === id)?.description ?? null;
  switch (d.kind) {
    case 'equipment': return both((l) => {
      const what = say(d.name, l) || t(l, 'kind.equipment');
      return d.parts > 1 ? `${what}, ${t(l, 'd.parts', { n: d.parts })}` : what;
    });
    case 'hire': return both((l) => (d.count > 1 ? `${t(l, 'kind.hire')} (${d.count})` : t(l, 'kind.hire')));
    case 'expense': return both((l) => say(d.name, l) || t(l, 'kind.expense'));
    case 'delay': case 'bounce': {
      const who = party(d.refId);
      return both((l) => t(l, `kind.${d.kind}`) + (who ? `: ${say(who, l)}` : ''));
    }
    default: return '';
  }
}
export const altName = (a: Alternative): Text => both((l) => t(l, `alt.${a.kind}`, { ...a.vars, amount0: a.vars.amount === undefined ? undefined : Math.round(a.vars.amount / 1000) * 1000 }));

/** Payments that can be late, and incoming cheques that can bounce: still expected and inside the forecast. */
export function openReceivables(data: KashifData): { id: string; label: Text; amount: number; date: ISODate; cheque: boolean }[] {
  const counted = new Set(recordPayments(data).map((p) => p.refId));
  const from = data.business.balanceDate;
  const fromTxn = (x: Txn) => ({ id: x.id, label: x.description, amount: x.amount, date: x.date, cheque: false });
  const fromCheque = (c: Cheque) => ({ id: c.id, label: c.party, amount: c.amount, date: c.due, cheque: true });
  return [
    ...data.cheques.filter((c) => c.dir === 'in' && c.status === 'pending' && c.due >= from && counted.has(c.id)).map(fromCheque),
    ...data.txns.filter((x) => x.dir === 'in' && x.repeat === 'none' && x.status === 'expected' && x.date >= from && counted.has(x.id)).map(fromTxn),
  ].sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** A sensible starting form for each kind of decision. */
export function defaultDecision(kind: DecisionKind, data: KashifData): Decision {
  const start = data.business.balanceDate;
  const list = openReceivables(data);
  switch (kind) {
    case 'equipment': return { kind, name: '', price: NaN, date: addDays(start, 11), method: 'transfer', parts: 1 };
    case 'hire': return { kind, salary: NaN, count: 1, date: start, sscRate: data.assumptions.sscRate, other: 0, setup: 0 };
    case 'delay': { const r = list[0]; return { kind, refId: r?.id, amount: r?.amount ?? NaN, date: r?.date ?? addMonths(start, 1), days: 30 }; }
    case 'bounce': { const r = list.find((x) => x.cheque); return { kind, refId: r?.id, amount: r?.amount ?? NaN, date: r?.date ?? addMonths(start, 1), fee: 0 }; }
    case 'expense': return { kind, name: '', amount: NaN, date: addDays(start, 11), repeat: 'none', method: 'cash' };
  }
}
