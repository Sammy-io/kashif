import { checkGroupOf, costGroupOf } from './cost-groups.js';
import { createCheckLuck } from './customer-checks.js';
import { businessProblems, optionProblems, planProblems, stopIfWrong } from './futures-input.js';
import { arrivalDay, neverComes, overdueChecks } from './overdue-checks.js';
import { forecastDates, forecastMonths } from './payments.js';
import { buildPlans, coverage, paymentSchedule, totalCost } from './plans.js';
import { randomSource } from './random.js';
import { seasonFactors } from './season.js';

/**
 * The risk engine. It simulates thousands of possible futures, six months unless business.monthsAhead says more, and counts how many
 * break the owner's safety limit. It knows nothing about screens, language or saving.
 * Input is the same business object that calculateForecast takes, with amounts in fils.
 * Simulated cash is in dinars: a random future does not need fils precision.
 */

// How far real life drifts from the numbers the owner typed. Estimates, until real history replaces them.
export const SWINGS = {
  none: { level: 0, month: 0, day: 0, cost: 0 },
  steady: { level: 0.03, month: 0.05, day: 0.15, cost: 0.03 },
  normal: { level: 0.05, month: 0.10, day: 0.25, cost: 0.05 },
  jumpy: { level: 0.08, month: 0.18, day: 0.35, cost: 0.08 },
};
export const CHECK_RISK = { late: 0.15, returned: 0.03 };
export const NO_CHECK_RISK = { late: 0, returned: 0 };

const FILS = 1000;
const OVERDUE_SEED = 15_485_863; // Its own dice, so an overdue check never changes any other luck.
const PERSISTENCE = 0.5; // A slow month is usually followed by a slowish one.

// A random multiplier that is never negative and averages exactly 1.
const wobble = (swing, z) => Math.exp(swing * z - (swing * swing) / 2);

function buildCalendar({ firstMonth, monthsAhead }) {
  const dates = forecastDates(firstMonth, monthsAhead);
  const months = forecastMonths(firstMonth, monthsAhead);
  const monthStart = months.map(month => dates.indexOf(`${month}-01`));
  const monthOf = dates.map(date => months.indexOf(date.slice(0, 7)));
  const length = monthStart.map((start, i) => (monthStart[i + 1] ?? dates.length) - start);
  return { dates, months, monthStart, monthOf, length, indexOf: new Map(dates.map((date, i) => [date, i])) };
}

/** Step 1: cash for every day of every future, before any purchase. */
export function simulateFutures(business, options = {}) {
  const { runs = 5000, seed = 2027, swing = SWINGS.normal, checkRisk = CHECK_RISK,
    checkLink, season, salesFactor = 1, bouncedCheckId, extraMonthlyCost = 0,
    costFactors, reliableCustomers = [], extraCheckDelay = 0, recordChecks = false,
    overdueRisk = checkRisk } = options;
  stopIfWrong([...businessProblems(business), ...optionProblems(options, business)]);
  const calendar = buildCalendar(business);
  const { dates, monthStart, monthOf, length, indexOf } = calendar;
  const dayCount = dates.length;
  const random = randomSource(seed);
  const cash = new Float32Array(runs * dayCount);
  const flow = new Float64Array(dayCount);
  const items = business.regularItems ?? [];
  const daily = items.filter(item => item.frequency === 'daily');
  const monthly = items.filter(item => item.frequency === 'monthly');
  const checks = [...(business.checks ?? [])]
    .filter(check => indexOf.has(check.date))
    .sort((a, b) => a.date.localeCompare(b.date));

  const costFactor = group => costFactors?.[group] ?? costFactors?.all ?? 1;
  const reliable = new Set(reliableCustomers);
  const incoming = checks.filter(check => check.direction === 'in');
  // Each check's luck in each future, so stress tests can replay checks without new futures.
  const overdue = overdueChecks(business.checks, dates[0]);
  const overdueRandom = randomSource(seed + OVERDUE_SEED);
  const logFor = list => ({ luck: new Float64Array(runs * list.length), delay: new Uint8Array(runs * list.length) });
  const checkLuckLog = recordChecks ? { checks: incoming, ...logFor(incoming), overdue: { items: overdue, ...logFor(overdue) } } : null;
  const seasonal = seasonFactors(dates, season);
  const checkLuck = createCheckLuck(incoming, checkLink, random);

  for (let run = 0; run < runs; run++) {
    flow.fill(0);
    // The owner's average may be off, and months drift slowly instead of jumping at random.
    const level = wobble(swing.level, random.normal());
    const monthFactor = [];
    const moods = [];
    let mood = random.normal();
    for (let m = 0; m < length.length; m++) {
      if (m) mood = PERSISTENCE * mood + Math.sqrt(1 - PERSISTENCE ** 2) * random.normal();
      moods.push(mood);
      monthFactor.push(wobble(swing.month, mood));
    }
    checkLuck.startFuture();

    for (const item of daily) {
      for (let d = 0; d < dayCount; d++) {
        if (item.direction === 'in') {
          flow[d] += (item.amount / FILS) * (seasonal ? seasonal[d] : 1) * salesFactor * level * monthFactor[monthOf[d]] * wobble(swing.day, random.normal());
        } else {
          flow[d] -= (item.amount / FILS) * costFactor(costGroupOf(item)) * wobble(swing.cost, random.normal());
        }
      }
    }

    let position = run * incoming.length;
    for (const check of checks) {
      const due = indexOf.get(check.date);
      // The owner's own checks are always paid on their date.
      if (check.direction === 'out') { flow[due] -= (check.amount / FILS) * costFactor(checkGroupOf(check)); continue; }
      // The dice are always rolled, so changing one setting never changes any other luck.
      const rolled = checkLuck.luckFor(check, moods[monthOf[due]]);
      const luck = reliable.has(check.counterparty) ? 1 : rolled;
      const delay = 7 + Math.floor(random.uniform() * 24);
      if (checkLuckLog) {
        checkLuckLog.luck[position] = check.id === bouncedCheckId ? -1 : luck;
        checkLuckLog.delay[position++] = delay;
      }
      if (check.id === bouncedCheckId || luck < checkRisk.returned) continue;
      const arrives = (luck < checkRisk.returned + checkRisk.late ? due + delay : due) + extraCheckDelay;
      if (arrives < dayCount) flow[arrives] += check.amount / FILS;
    }

    overdue.forEach((item, c) => {
      const luck = overdueRandom.uniform();
      const pick = overdueRandom.uniform();
      const trusted = reliable.has(item.check.counterparty);
      const bounced = item.check.id === bouncedCheckId;
      const day = trusted || checkRisk.late === 0 ? 0 : arrivalDay(item, pick);
      if (checkLuckLog) {
        checkLuckLog.overdue.luck[run * overdue.length + c] = bounced ? -1 : trusted ? 1 : luck;
        checkLuckLog.overdue.delay[run * overdue.length + c] = Math.max(0, day);
      }
      if (bounced || (!trusted && luck < neverComes(item, overdueRisk))) return;
      if (day + extraCheckDelay < dayCount) flow[day + extraCheckDelay] += item.check.amount / FILS;
    });

    for (const item of monthly) {
      for (let m = 0; m < length.length; m++) {
        const due = monthStart[m] + Math.min(item.day, length[m]) - 1;
        const amount = item.amount / FILS;
        if (item.direction === 'in') flow[due] += amount * salesFactor * level * monthFactor[m];
        else flow[due] -= amount * costFactor(costGroupOf(item)) * (item.varies ? wobble(swing.cost, random.normal()) : 1);
      }
    }
    if (extraMonthlyCost) for (const start of monthStart) flow[start + 4] -= extraMonthlyCost / FILS;

    let balance = business.startingBalance / FILS;
    for (let d = 0; d < dayCount; d++) {
      balance += flow[d];
      cash[run * dayCount + d] = balance;
    }
  }
  return { cash, runs, dayCount, calendar, safetyLimit: business.safetyLimit / FILS, source: { business, options }, checkLuckLog };
}

// How much of the purchase has been paid by each day. Payments after the forecast are not in here:
// coverage() reports them, and an incompletely checked plan is never recommended.
export function paidSoFar({ calendar, dayCount }, plan) {
  const paid = new Float64Array(dayCount);
  if (!plan) return paid;
  for (const { month, amount } of paymentSchedule(plan)) {
    if (month < calendar.months.length) paid[calendar.monthStart[month]] += amount;
  }
  for (let d = 1; d < dayCount; d++) paid[d] += paid[d - 1];
  return paid;
}

/** How sure the count itself is, given a limited number of futures (Wilson 95% interval). */
export function countingRange(failed, runs) {
  const z = 1.96;
  const share = failed / runs;
  const scale = 1 + (z * z) / runs;
  const middle = (share + (z * z) / (2 * runs)) / scale;
  const reach = (z / scale) * Math.sqrt((share * (1 - share)) / runs + (z * z) / (4 * runs * runs));
  return { low: Math.max(0, middle - reach), high: Math.min(1, middle + reach) };
}

/** Step 2: put one plan through every future and count the failures. plan null means "buy nothing". */
export function measurePlan(futures, plan) {
  if (plan) stopIfWrong(planProblems(plan));
  const { cash, runs, dayCount, calendar, safetyLimit } = futures;
  const paid = paidSoFar(futures, plan);
  const lowest = new Float32Array(runs);
  const failuresByDay = new Uint32Array(dayCount);
  let failed = 0;
  let ranOut = 0;
  for (let run = 0; run < runs; run++) {
    let low = Infinity;
    for (let d = 0, i = run * dayCount; d < dayCount; d++, i++) {
      const today = cash[i] - paid[d];
      if (today < low) low = today;
      if (today < safetyLimit - 1e-3) failuresByDay[d]++;
    }
    lowest[run] = low;
    if (low < safetyLimit - 1e-3) failed++;
    if (low < -1e-3) ranOut++;
  }
  const sorted = Float32Array.from(lowest).sort();
  const worst = sorted.subarray(0, Math.max(1, Math.floor(runs * 0.05)));
  return {
    plan, runs, failed, risk: failed / runs, countingRange: countingRange(failed, runs), ranOut: ranOut / runs,
    totalCost: plan ? totalCost(plan) : 0,
    ...(plan ? coverage(plan, calendar.months.length) : { owedAfter: 0, fullyChecked: true }),
    typicalLow: sorted[runs >> 1],
    worstCaseLow: worst.reduce((sum, value) => sum + value, 0) / worst.length,
    mostDangerousDate: calendar.dates[failuresByDay.indexOf(Math.max(...failuresByDay))],
  };
}

/**
 * Step 3: test every offer in every start month, and pick the soonest plan inside the risk limit.
 * status: 'found' | 'none-safe' | 'already-at-risk' (the shop breaks its limit without buying anything).
 * notFullyChecked holds plans with payments after the forecast. They are shown, never recommended.
 */
export function findBestPlan(futures, purchase, riskLimit = 0.10) {
  const { offers, ...basic } = purchase;
  stopIfWrong([
    ...planProblems({ ...basic, payments: 1 }, 'purchase'),
    ...(offers ?? []).flatMap((offer, i) => planProblems({ fee: basic.fee, ...offer }, `offers[${i}]`)),
    ...(riskLimit > 0 && riskLimit < 1 ? [] : [{ field: 'riskLimit', code: 'not-between-0-and-1' }]),
  ]);
  const measured = buildPlans(purchase, futures.calendar.months.length).map(plan => measurePlan(futures, plan));
  const results = measured.filter(result => result.fullyChecked);
  const notFullyChecked = measured.filter(result => !result.fullyChecked);
  const [best] = results.filter(result => result.risk <= riskLimit)
    .sort((a, b) => a.plan.start - b.plan.start || a.totalCost - b.totalCost || a.risk - b.risk);
  const [safest] = [...results].sort((a, b) => a.risk - b.risk || a.plan.start - b.plan.start);
  const withoutBuying = measurePlan(futures, null).risk;
  const status = best ? 'found' : withoutBuying > riskLimit ? 'already-at-risk' : 'none-safe';
  return { status, results, notFullyChecked, best: best ?? null, safest: safest ?? null, withoutBuying };
}

/** The lines of the fan chart: 5, 25, 50, 75 and 95 out of 100 futures are below each one. */
export function fanChart(futures, plan) {
  const { cash, runs, dayCount } = futures;
  const paid = paidSoFar(futures, plan);
  const shares = [0.05, 0.25, 0.5, 0.75, 0.95];
  const lines = shares.map(() => new Float32Array(dayCount));
  const day = new Float32Array(runs);
  for (let d = 0; d < dayCount; d++) {
    for (let run = 0; run < runs; run++) day[run] = cash[run * dayCount + d] - paid[d];
    day.sort();
    shares.forEach((share, i) => { lines[i][d] = day[Math.min(runs - 1, Math.floor(share * runs))]; });
  }
  return lines;
}
