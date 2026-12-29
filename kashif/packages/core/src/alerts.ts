import { addDays } from './dates';
import { forecast } from './forecast';
import { chequeView, effectiveToday, isOverdue } from './records';
import type { Fils, ISODate, KashifData, Text } from './types';

export type AlertType = 'shortage' | 'near' | 'overdueIn' | 'overdueOut' | 'bounced' | 'chequeIn' | 'chequeOut' | 'expense';
export interface Alert {
  id: string;
  type: AlertType;
  level: 'red' | 'amber' | 'info';
  date: ISODate;
  /** Text keys are alert.<type>.what / why / do. */
  vars: { party?: Text; amount?: Fils; date?: ISODate; short?: Fils; limit?: Fils; cause?: Text; causeAmount?: Fils };
  route: 'incoming' | 'outgoing' | 'money' | 'simulator' | 'dashboard';
}

/** Every alert answers: what is happening, when, why, and what the owner can do. */
export function buildAlerts(data: KashifData, today: ISODate): Alert[] {
  const now = effectiveToday(data, today);
  const r = forecast(data);
  const list: Alert[] = [];
  const cause = r.firstBreach?.causes[0];
  if (r.firstBreach && cause) {
    list.push({ id: 'shortage', type: 'shortage', level: 'red', date: r.firstBreach.date, route: 'simulator',
      vars: { date: r.firstBreach.date, amount: r.firstBreach.balance, short: r.firstBreach.short, cause: cause.label, causeAmount: cause.amount } });
  } else if (r.firstBreach) {
    list.push({ id: 'shortage', type: 'near', level: 'red', date: r.firstBreach.date, route: 'money', vars: { date: r.firstBreach.date, amount: r.firstBreach.balance, limit: r.safety } });
  } else if (r.risk === 'watch') {
    list.push({ id: 'near', type: 'near', level: 'amber', date: r.lowest.date, route: 'simulator', vars: { date: r.lowest.date, amount: r.lowest.balance, limit: r.safety } });
  }
  for (const c of data.cheques) {
    const v = chequeView(c, now);
    const vars = { party: c.party, amount: c.amount, date: c.due };
    const base = { date: c.due, route: c.dir === 'in' ? 'incoming' as const : 'outgoing' as const, vars };
    if (v === 'bounced') list.push({ ...base, id: `b_${c.id}`, type: 'bounced', level: 'red' });
    if (v === 'overdue') list.push({ ...base, id: `o_${c.id}`, type: c.dir === 'in' ? 'overdueIn' : 'overdueOut', level: 'red' });
    if (v === 'soon') list.push({ ...base, id: `s_${c.id}`, type: c.dir === 'in' ? 'chequeIn' : 'chequeOut', level: c.dir === 'in' ? 'info' : 'amber' });
  }
  for (const t of data.txns) {
    const vars = { party: t.description, amount: t.amount, date: t.date };
    const base = { date: t.date, route: 'money' as const, vars };
    if (isOverdue(t, now)) list.push({ ...base, id: `o_${t.id}`, type: t.dir === 'in' ? 'overdueIn' : 'overdueOut', level: 'red' });
  }
  // The single biggest bill in the next 30 days, other than cheques already listed.
  const big = r.payments
    .filter((p) => p.dir === 'out' && p.source === 'txn' && p.date >= now && p.date <= addDays(now, 30))
    .sort((a, b) => b.amount - a.amount)[0];
  if (big) list.push({ id: 'big', type: 'expense', level: 'info', date: big.date, route: 'money', vars: { party: big.label, amount: big.amount, date: big.date } });

  const rank = { red: 0, amber: 1, info: 2 };
  return list.sort((a, b) => rank[a.level] - rank[b.level] || (a.date < b.date ? -1 : 1));
}
