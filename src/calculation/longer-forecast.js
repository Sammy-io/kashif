import { FORECAST_MONTHS, forecastMonths } from './payments.js';

// Owners type the checks they know about, about six months of them. Looking further ahead without
// the rest would make income and supplier bills vanish in month seven, and the risk would be nonsense.

export const STEADY_MONTHS = 3;
const middle = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

/**
 * Repeats checks that come every month: same person, same direction, in each of the recent months.
 * Anything less regular is not invented. Months that already have a check are left alone.
 * Returns { added, repeated: [names] }.
 */
export function repeatInto(checks, recent, later) {
  const groups = new Map();
  for (const check of checks) {
    const key = `${check.direction}|${check.counterparty}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(check);
  }
  const added = [];
  const repeated = [];
  for (const [key, group] of groups) {
    const inMonth = month => group.filter(check => check.date.startsWith(month));
    if (!recent.every(month => inMonth(month).length > 0)) continue;
    const known = recent.flatMap(inMonth);
    const amount = middle(recent.map(month => inMonth(month).reduce((sum, check) => sum + check.amount, 0)));
    const day = middle(known.map(check => Number(check.date.slice(8))));
    const missing = later.filter(month => inMonth(month).length === 0);
    if (!missing.length) continue;
    repeated.push(known[0].counterparty);
    for (const month of missing) {
      const lastDay = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate();
      added.push({ ...known.at(-1), id: `repeat-${key}-${month}`, amount, date: `${month}-${String(Math.min(day, lastDay)).padStart(2, '0')}` });
    }
  }
  return { added, repeated: [...new Set(repeated)] };
}

/** For the app: carries the monthly checks the owner typed past month six. Returns { checks, repeated }. */
export function repeatMonthlyChecks(checks, firstMonth, monthsAhead) {
  if (monthsAhead <= FORECAST_MONTHS) return { checks, repeated: [] };
  const months = forecastMonths(firstMonth, monthsAhead);
  const { added, repeated } = repeatInto(checks, months.slice(FORECAST_MONTHS - STEADY_MONTHS, FORECAST_MONTHS), months.slice(FORECAST_MONTHS));
  return { checks: [...checks, ...added], repeated };
}
