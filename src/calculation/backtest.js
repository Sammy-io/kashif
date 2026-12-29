import { calibrate } from './calibrate.js';
import { NO_CHECK_RISK, SWINGS, simulateFutures } from './futures.js';
import { STEADY_MONTHS, repeatInto } from './longer-forecast.js';
import { FORECAST_MONTHS, forecastDates } from './payments.js';
import { coverage, paymentSchedule } from './plans.js';

export { reportCard } from './report-card.js';

// Checks Kashif against what really happened. It goes back in time, hides the future, makes a
// forecast from what was known on that day, then compares it with the shop's real records.

const TRAIN_MONTHS = 4;

/** Every calendar month from the first record to the last, including months nobody wrote down. */
function monthsBetween(sales) {
  const months = sales.map(day => day.date.slice(0, 7)).sort();
  if (!months.length) return [];
  const [from, to] = [months[0], months.at(-1)].map(month => Number(month.slice(0, 4)) * 12 + Number(month.slice(5)) - 1);
  return Array.from({ length: to - from + 1 }, (_, i) => `${String(Math.floor((from + i) / 12)).padStart(4, '0')}-${String(((from + i) % 12) + 1).padStart(2, '0')}`);
}

/** Months with at least one day that has no record. They are unknown, not empty. */
export function incompleteMonths(sales) {
  const recorded = new Set(sales.map(day => day.date));
  return monthsBetween(sales).filter(month => forecastDates(month, 1).some(date => !recorded.has(date)));
}

/**
 * shop: {
 *   id?, madeUp?                           madeUp: true keeps invented shops out of any proof
 *   safetyLimit, startingBalance            fils
 *   balances?: { '2026-05': fils }          real cash on the 1st, when known
 *   bills: regularItems                     what the owner would have typed as usual costs
 *   sales: [{ date, amount }]               real daily totals. 0 = closed or sold nothing. A missing day = unknown
 *   checks: [{ id, counterparty, direction, amount, date, arrived, issued? }]
 *                                          arrived null = never came. issued = the day the check was written.
 *                                          Without issued, the forecast does not see it before its due date
 *   costs?: [{ date, amount }]              real money out. Without it, bills count as paid exactly
 *   plans: [plan or null]                   purchases to test. start is months after each test date
 * }
 * A plan with payments after the window is returned with status 'incomplete-horizon' and no score:
 * its hardest months were never looked at, so "it went fine" would mean nothing.
 */
export function backtestShop(shop, { horizonMonths = FORECAST_MONTHS, runs = 1000, learn = true, options = {} } = {}) {
  const salesOn = new Map(shop.sales.map(day => [day.date, day.amount]));
  const months = monthsBetween(shop.sales);
  const incomplete = new Set(incompleteMonths(shop.sales));
  const records = [];

  for (let i = TRAIN_MONTHS; i + horizonMonths <= months.length; i++) {
    // A gap anywhere in the window would look like a month without sales.
    if (months.slice(i - TRAIN_MONTHS, i + horizonMonths).some(month => incomplete.has(month))) continue;
    const origin = `${months[i]}-01`;
    const known = shop.sales.filter(day => day.date < origin);
    const pastChecks = (shop.checks ?? []).filter(check => check.direction === 'in' && check.date < origin)
      // A check that arrived after the test date had not arrived yet.
      .map(check => ({ due: check.date, arrived: check.arrived && check.arrived < origin ? check.arrived : null }));
    const learned = calibrate({ sales: known, checks: pastChecks, asOf: origin });
    if (learned.averageDailySales === null) continue; // Closed until now: there was nothing to forecast from.
    const business = {
      startingBalance: shop.balances?.[months[i]] ?? shop.startingBalance, safetyLimit: shop.safetyLimit, firstMonth: months[i], monthsAhead: horizonMonths,
      regularItems: [{ name: 'Sales', direction: 'in', amount: learned.averageDailySales, frequency: 'daily' }, ...shop.bills],
      checks: knownChecks(shop.checks ?? [], months.slice(i - STEADY_MONTHS, i), months.slice(i, i + horizonMonths)),
    };
    const dates = forecastDates(months[i], horizonMonths);
    const settings = { runs, seed: i + 1, ...(learn ? learned.options : {}), ...options };
    const futures = simulateFutures(business, settings);
    const oneLine = simulateFutures(business, { runs: 1, swing: SWINGS.none, checkRisk: NO_CHECK_RISK });
    const real = realCash(shop, business, dates, salesOn, origin);

    for (const plan of shop.plans ?? [null]) {
      const about = { shop: shop.id ?? null, madeUp: shop.madeUp === true, origin, plan };
      const { owedAfter, fullyChecked } = plan ? coverage(plan, horizonMonths) : { owedAfter: 0, fullyChecked: true };
      if (!fullyChecked) {
        records.push({ ...about, status: 'incomplete-horizon', owedAfter, said: null, happened: null, oneLineSaidSafe: null, insideRange: null });
        continue;
      }
      const schedule = plan ? paymentSchedule(plan) : [];
      const paid = dates.map((_, d) => schedule
        .filter(({ month }) => d >= futures.calendar.monthStart[month])
        .reduce((sum, { amount }) => sum + amount, 0));
      const lowest = (cash, offset) => {
        let low = Infinity;
        for (let d = 0; d < dates.length; d++) low = Math.min(low, cash[offset + d] - paid[d]);
        return low;
      };
      const limit = shop.safetyLimit / 1000;
      let failed = 0;
      const ends = [];
      for (let run = 0; run < runs; run++) {
        if (lowest(futures.cash, run * futures.dayCount) < limit) failed++;
        ends.push(futures.cash[run * futures.dayCount + dates.length - 1]);
      }
      ends.sort((a, b) => a - b);
      const realEnd = real.at(-1);
      records.push({
        ...about, status: 'complete', owedAfter, said: failed / runs, happened: lowest(real, 0) < limit,
        oneLineSaidSafe: lowest(oneLine.cash, 0) >= limit,
        insideRange: realEnd >= ends[Math.floor(runs * 0.05)] && realEnd <= ends[Math.ceil(runs * 0.95) - 1],
      });
    }
  }
  return records;
}

// Due before the test date and not paid by then. The forecast knows it is waiting for this money,
// and the real record shows whether it ever came.
const stillOwed = (checks, origin) => checks
  .filter(check => check.direction === 'in' && check.date < origin && !(check.arrived && check.arrived < origin))
  .map(check => ({ ...check, outstanding: true }));

/**
 * What the owner knew on the test date, and nothing later:
 *   checks already written that are still to come, checks that are overdue, and a guess that
 *   customers and suppliers whose checks came in each of the last three months will carry on.
 */
function knownChecks(checks, recent, ahead) {
  const origin = `${ahead[0]}-01`;
  const written = checks.filter(check => check.date >= origin && check.issued && check.issued < origin);
  const past = checks.filter(check => check.date < origin);
  const { added } = repeatInto([...past, ...written], recent, ahead);
  // Only what a forecast may see. When it really arrived stays out.
  return [...written, ...added, ...stillOwed(checks, origin)]
    .map(({ id, counterparty, direction, amount, date, group, outstanding }) => ({ id, counterparty, direction, amount, date, ...(group ? { group } : {}), ...(outstanding ? { outstanding } : {}) }));
}

function realCash(shop, business, dates, salesOn, origin) {
  const flow = new Map(dates.map(date => [date, salesOn.get(date) ?? 0]));
  const add = (date, amount) => { if (flow.has(date)) flow.set(date, flow.get(date) + amount); };
  // The record has every check, also the ones nobody knew about on the test date.
  for (const check of [...(shop.checks ?? []).filter(({ date }) => date >= origin), ...stillOwed(shop.checks ?? [], origin)]) {
    if (check.direction === 'in') { if (check.arrived) add(check.arrived, check.amount); }
    else if (!shop.costs) add(check.date, -check.amount);
  }
  if (shop.costs) for (const cost of shop.costs) add(cost.date, -cost.amount);
  else {
    // Reuses the engine with everything certain, so bills land on exactly the same days.
    const bills = simulateFutures({ ...business, startingBalance: 0, regularItems: shop.bills, checks: [] }, { runs: 1, swing: SWINGS.none, checkRisk: NO_CHECK_RISK });
    dates.forEach((date, d) => add(date, (bills.cash[d] - (d ? bills.cash[d - 1] : 0)) * 1000));
  }
  let balance = business.startingBalance;
  return dates.map(date => (balance += flow.get(date)) / 1000);
}
