import { buildPayments } from './payments.js';

/**
 * Why a plan fails: the first day below the limit and the largest payment out on that day.
 * Returns { date, balance, payment: {description, amount, source, sourceId?} | null }, or
 * null when the plan is safe. It names a payment the forecast already counted, never a guess.
 */
export function explainFirstUnsafeDay(business, decisions, result) {
  if (!result.firstUnsafeDay) return null;
  const { date, balance } = result.firstUnsafeDay;
  const payment = buildPayments(business, decisions)
    .filter(({ direction, ...rest }) => direction === 'out' && rest.date === date)
    .reduce((largest, next) => (!largest || next.amount > largest.amount ? next : largest), null);
  return { date, balance, payment };
}

/** Cash at the end of the day before a month starts, or null for the first forecast month. */
export function cashAtStartOf(month, result) {
  const firstDay = result.dailyBalances.findIndex(({ date }) => date === `${month}-01`);
  return firstDay > 0 ? result.dailyBalances[firstDay - 1].balance : null;
}

