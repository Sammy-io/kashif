import { CHECK_RISK, SWINGS } from './futures.js';

// Learns a shop's own ups and downs from its records. With little history the answer stays close
// to our starting estimates, and moves towards the shop's own numbers as evidence grows.

const DAY_MS = 86_400_000;
const MONTH_LINK = 0.5; // The same month-to-month persistence the engine uses.
const PRIOR_MONTHS = 4;
const PRIOR_WEEKS = 3;
const PRIOR_CHECKS = 30;
const DAYS_FOR_A_MONTH = 20;
const LATE_AFTER_DAYS = 7;
const LOST_AFTER_DAYS = 30;

const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length;
const weekdayOf = date => new Date(`${date}T00:00:00Z`).getUTCDay();
const daysBetween = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);

function cleanSales(sales) {
  const seen = new Set();
  for (const { date, amount } of sales) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(`${date}T00:00:00Z`))) throw new RangeError(`sales date is not valid: ${date}`);
    if (!Number.isFinite(amount) || amount < 0) throw new RangeError(`sales amount is not valid on ${date}`);
    if (seen.has(date)) throw new RangeError(`two sales totals for ${date}`);
    seen.add(date);
  }
  return [...sales].sort((a, b) => a.date.localeCompare(b.date));
}

function learnWeekdays(days) {
  const overall = mean(days.map(day => day.amount));
  const factors = Array.from({ length: 7 }, (_, weekday) => {
    const amounts = days.filter(day => weekdayOf(day.date) === weekday).map(day => day.amount);
    if (amounts.length >= 4 && amounts.every(amount => amount === 0)) return 0; // Closed that day.
    const own = amounts.length ? mean(amounts) / overall : 1;
    return (own * amounts.length + PRIOR_WEEKS) / (amounts.length + PRIOR_WEEKS);
  });
  const average = mean(factors);
  return factors.map(factor => factor / average);
}

// Ramadan or Eid against ordinary days, once weekdays are taken out.
function learnPeriods(days, ordinary, weekday, periods) {
  const usual = mean(ordinary.map(day => day.amount));
  const ids = [...new Set(periods.map(period => period.id))];
  return Object.fromEntries(ids.flatMap(id => {
    const inside = days.filter(day => periods.some(p => p.id === id && day.date >= p.from && day.date <= p.to) && weekday[weekdayOf(day.date)] > 0);
    if (inside.length < 2) return [];
    const ratio = mean(inside.map(day => day.amount / weekday[weekdayOf(day.date)])) / usual;
    const trust = inside.length / (inside.length + 7);
    return [[id, ratio * trust + (1 - trust)]];
  }));
}

/** How uncertain an average over n linked months is. Four months tell you less than they seem to. */
function averageUncertainty(monthSwing, n) {
  let links = 0;
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) links += MONTH_LINK ** Math.abs(i - k);
  return (monthSwing * Math.sqrt(links)) / n;
}

/**
 * sales: [{ date, amount }] one total per day in fils, 0 for a closed day. Leave unknown days out.
 * checks: [{ due, arrived }] incoming checks, arrived null when the money never came.
 * periods: past Ramadan and Eid dates from islamicOccasions(), if they fall inside the history.
 */
export function calibrate({ sales = [], checks = [], periods = [], asOf, start = SWINGS.normal, startChecks = CHECK_RISK }) {
  const days = cleanSales(sales);
  const isSpecial = date => periods.some(period => date >= period.from && date <= period.to);
  const ordinary = days.filter(day => !isSpecial(day.date));
  const checkRisk = learnChecks(checks, startChecks, asOf ?? days.at(-1)?.date);
  const evidence = { days: ordinary.length, months: 0, checks: checkRisk.counted };
  const hasSales = ordinary.length >= 28 && ordinary.some(day => day.amount > 0);
  if (!hasSales) {
    return { options: { swing: start, checkRisk: checkRisk.risk }, averageDailySales: null, periodFactors: {}, evidence, confidence: 'estimates-only' };
  }

  const weekday = learnWeekdays(ordinary);
  const months = new Map();
  for (const day of ordinary) {
    const key = day.date.slice(0, 7);
    if (!months.has(key)) months.set(key, []);
    months.get(key).push(day);
  }
  const usable = [...months.values()].filter(list => list.length >= DAYS_FOR_A_MONTH && list.some(day => day.amount > 0));
  const monthLevel = list => list.reduce((sum, day) => sum + day.amount, 0) / list.reduce((sum, day) => sum + weekday[weekdayOf(day.date)], 0);

  const residuals = usable.flatMap(list => {
    const level = monthLevel(list);
    const logs = list.filter(day => day.amount > 0 && weekday[weekdayOf(day.date)] > 0)
      .map(day => Math.log(day.amount / (level * weekday[weekdayOf(day.date)])));
    const middle = mean(logs);
    return logs.map(value => value - middle);
  });
  const freeDays = Math.max(1, residuals.length - usable.length);
  const day = residuals.length ? Math.sqrt((residuals.reduce((sum, r) => sum + r * r, 0) + 4 * start.day ** 2) / (freeDays + 4)) : start.day;

  const logLevels = usable.map(list => Math.log(monthLevel(list)));
  let month = start.month;
  if (logLevels.length > 1) {
    const middle = mean(logLevels);
    const seen = logLevels.reduce((sum, value) => sum + (value - middle) ** 2, 0) / (logLevels.length - 1);
    // Part of the difference between months is only day-to-day noise.
    const real = Math.max(0, seen - (day * day) / mean(usable.map(list => list.length)));
    month = Math.sqrt(((logLevels.length - 1) * real + PRIOR_MONTHS * start.month ** 2) / (logLevels.length - 1 + PRIOR_MONTHS));
  }
  evidence.months = usable.length;
  const level = usable.length ? averageUncertainty(month, usable.length) : start.month;

  return {
    options: { swing: { level, month, day, cost: start.cost }, checkRisk: checkRisk.risk, season: { weekday } },
    averageDailySales: Math.round(mean(ordinary.map(item => item.amount))),
    periodFactors: learnPeriods(days, ordinary, weekday, periods),
    evidence,
    confidence: usable.length < 4 ? 'low' : usable.length < 9 ? 'fair' : 'good',
  };
}

function learnChecks(checks, start, asOf) {
  let late = 0;
  let returned = 0;
  let counted = 0;
  for (const { due, arrived } of checks) {
    const waited = arrived ? daysBetween(due, arrived) : asOf ? daysBetween(due, asOf) : Infinity;
    if (!arrived && waited <= LOST_AFTER_DAYS) continue; // Still on its way: too early to judge.
    counted++;
    if (waited > LOST_AFTER_DAYS) returned++;
    else if (waited >= LATE_AFTER_DAYS) late++;
  }
  const blend = (count, share) => (count + share * PRIOR_CHECKS) / (counted + PRIOR_CHECKS);
  return { counted, risk: { late: blend(late, start.late), returned: blend(returned, start.returned) } };
}
