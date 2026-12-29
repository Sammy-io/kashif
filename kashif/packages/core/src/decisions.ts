import { addDays, addMonths, isValidDate, maxDate } from './dates';
import { horizon, occurrences } from './records';
import type { Assumptions, Decision, Fils, ISODate, KashifData, Payment, Text } from './types';

/** Split into equal whole-fils parts; any rounding goes in the last one. */
export function splitAmount(total: Fils, n: number): Fils[] {
  const each = Math.floor(total / n);
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? total - each * (n - 1) : each));
}

export interface HireCost { salary: Fils; ssc: Fils; other: Fils; perEmployee: Fils; monthly: Fils }
/** What the employer really pays. The employee's own share comes out of the salary, so it is not added. */
export function hireCost(d: Extract<Decision, { kind: 'hire' }>, a: Assumptions): HireCost {
  const ssc = Math.round((Math.min(d.salary, a.sscCeiling) * d.sscRate) / 100);
  const perEmployee = d.salary + ssc + d.other;
  return { salary: d.salary, ssc, other: d.other, perEmployee, monthly: perEmployee * d.count };
}
/** First payday on or after the hiring date. */
export function firstPayday(hired: ISODate, salaryDay: number): ISODate {
  const at = (m: number) => {
    const first = addMonths(`${hired.slice(0, 7)}-01`, m);
    const end = Number(addDays(addMonths(first, 1), -1).slice(8));
    return `${first.slice(0, 8)}${String(Math.min(salaryDay, end)).padStart(2, '0')}`;
  };
  return at(0) >= hired ? at(0) : at(1);
}

const L = {
  hire: { en: 'New employee cost', ar: 'تكلفة الموظف الجديد' },
  setup: { en: 'Hiring set-up cost', ar: 'تكاليف بدء التوظيف' },
  late: { en: 'Late customer payment', ar: 'دفعة زبون متأخرة' },
  bounced: { en: 'Bounced cheque', ar: 'شيك راجع' },
  replaced: { en: 'Replacement for bounced cheque', ar: 'بدل الشيك الراجع' },
  fee: { en: 'Bank fee', ar: 'رسوم البنك' },
};

/** Applies decisions on top of a list of payments and returns a new list. The input is never changed. */
export function applyDecisions(data: KashifData, base: Payment[], decisions: Decision[]): Payment[] {
  let list = base.slice();
  const { start, end } = horizon(data);
  const add = (date: ISODate, dir: Payment['dir'], amount: Fils, label: Text) => {
    if (amount !== 0) list.push({ date: maxDate(date, start), dir, amount, label, source: 'decision' });
  };
  /** Removes a linked record's payment once, however many decisions point at it. */
  const take = (refId: string): Payment | undefined => {
    const hit = list.find((p) => p.refId === refId);
    if (hit) list = list.filter((p) => p !== hit);
    return hit;
  };
  for (const d of decisions) {
    switch (d.kind) {
      case 'equipment':
        splitAmount(d.price, d.parts).forEach((amount, i) => add(addMonths(d.date, i), 'out', amount, d.name));
        break;
      case 'hire': {
        const cost = hireCost(d, data.assumptions);
        const first = firstPayday(d.date, data.assumptions.salaryDay);
        for (let i = 0; ; i++) {
          // Recount from the hiring month so a 31st payday returns after a short month.
          const pay = firstPayday(addMonths(`${first.slice(0, 7)}-01`, i), data.assumptions.salaryDay);
          if (pay > end) break;
          add(pay, 'out', cost.monthly, L.hire);
        }
        add(d.date, 'out', d.setup, L.setup);
        break;
      }
      case 'delay': {
        const dir = d.dir ?? 'in';
        if (d.refId) {
          const hit = take(d.refId);
          if (hit) list.push({ ...hit, date: addDays(hit.date, d.days), source: 'decision' });
        } else {
          add(d.date, dir, -d.amount, L.late);
          add(addDays(d.date, d.days), dir, d.amount, L.late);
        }
        break;
      }
      case 'bounce': {
        let amount = d.amount;
        if (d.refId) amount = take(d.refId)?.amount ?? 0;
        else add(d.date, 'in', -d.amount, L.bounced);
        add(d.date, 'out', d.fee, L.fee);
        if (d.recoverOn) add(d.recoverOn, 'in', amount, L.replaced);
        break;
      }
      case 'expense':
        for (const date of occurrences({ date: maxDate(d.date, start), repeat: d.repeat }, start, end)) add(date, 'out', d.amount, d.name);
        break;
      case 'collect': {
        const t = data.txns.find((x) => x.id === d.refId);
        const c = data.cheques.find((x) => x.id === d.refId);
        if (t ?? c) add(d.on, 'in', (t ?? c)!.amount, t ? t.description : c!.party);
        break;
      }
      case 'pause':
        list = list.filter((p) => !p.refId || !d.ids.includes(p.refId));
    }
  }
  return list;
}

export interface Obligation { inWindow: Fils; later: Fils; total: Fils; ongoing: boolean }
/** Everything the decision commits the owner to pay, including parts that fall after the six months. */
export function obligation(data: KashifData, decisions: Decision[]): Obligation {
  const { end } = horizon(data);
  const out = applyDecisions(data, [], decisions).filter((p) => p.dir === 'out');
  const sum = (l: Payment[]) => l.reduce((s, p) => s + p.amount, 0);
  const inWindow = sum(out.filter((p) => p.date <= end));
  const later = sum(out.filter((p) => p.date > end));
  const ongoing = decisions.some((d) => d.kind === 'hire' || (d.kind === 'expense' && d.repeat !== 'none'));
  return { inWindow, later, total: inWindow + later, ongoing };
}

export type FieldErrors = Record<string, string>;
/** Returns i18n keys per field. An empty object means the decision can be used. */
export function validateDecision(d: Decision, data: KashifData): FieldErrors {
  const e: FieldErrors = {};
  const { start, end } = horizon(data);
  const amount = (k: string, v: Fils) => { if (!Number.isFinite(v) || v <= 0) e[k] = 'err.amount'; };
  const nonNeg = (k: string, v: Fils) => { if (!Number.isFinite(v) || v < 0) e[k] = 'err.nonneg'; };
  const date = (k: string, v: ISODate) => {
    if (!isValidDate(v)) e[k] = 'err.date';
    else if (v < start || v > end) e[k] = 'err.window';
  };
  const known = (id: string) => data.txns.some((t) => t.id === id) || data.cheques.some((c) => c.id === id);
  switch (d.kind) {
    case 'equipment':
      amount('price', d.price); date('date', d.date);
      if (!Number.isInteger(d.parts) || d.parts < 1 || d.parts > 24) e.parts = 'err.parts';
      break;
    case 'hire':
      amount('salary', d.salary); date('date', d.date); nonNeg('other', d.other); nonNeg('setup', d.setup);
      if (!Number.isInteger(d.count) || d.count < 1 || d.count > 100) e.count = 'err.count';
      if (!Number.isFinite(d.sscRate) || d.sscRate < 0 || d.sscRate > 50) e.sscRate = 'err.rate';
      break;
    case 'delay':
      if (d.refId ? !known(d.refId) : false) e.refId = 'err.ref';
      if (!d.refId) { amount('amount', d.amount); date('date', d.date); }
      if (!Number.isInteger(d.days) || d.days < 1 || d.days > 365) e.days = 'err.days';
      break;
    case 'bounce':
      if (d.refId ? !known(d.refId) : false) e.refId = 'err.ref';
      if (!d.refId) { amount('amount', d.amount); date('date', d.date); }
      nonNeg('fee', d.fee);
      if (d.recoverOn && (!isValidDate(d.recoverOn) || d.recoverOn < d.date)) e.recoverOn = 'err.recover';
      break;
    case 'expense':
      amount('amount', d.amount); date('date', d.date);
  }
  return e;
}
