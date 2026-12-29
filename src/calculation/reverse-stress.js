import { CHECK_RISK, countingRange, measurePlan, paidSoFar, simulateFutures } from './futures.js';
import { findMinimumReserve } from './affordability.js';
import { futuresWithGrowth } from './investment-returns.js';
import { neverComes } from './overdue-checks.js';
import { allowedFailures, breakingAmounts, largestAcceptable, samplingBounds, searchThreshold } from './threshold.js';

// Looks for the smallest piece of bad news that breaks a decision.
// Every test keeps the same dice (the same seed), so only the bad news changes.

const LARGEST_COST_RISE = 10; // 10 means costs grow by 1,000%.
const LARGEST_EXPENSE = 1_000_000_000;

/**
 * plan null tests the shop without a purchase.
 * Each result: { id, status, value, range, unit, evaluations }
 *   status  'found' | 'not-reached' | 'already-at-risk'
 *   value   the last change that is still acceptable (share, days or fils)
 *   range   the same point if the 5,000 futures had been luckier or unluckier (95%)
 */
export function reverseStress(shop, plan, riskLimit = 0.10, { precision = 0.001, maxEvaluations = 60, growth } = {}) {
  // What the purchase earns belongs to every version of the future, good or bad.
  const earning = set => (plan ? futuresWithGrowth(set, growth, plan.start) : set);
  const futures = earning(shop);
  const { business, options } = futures.source;
  const checkRisk = options.checkRisk ?? CHECK_RISK;
  const paid = paidSoFar(futures, plan);
  const fixedAt = d => paid[d];
  const allowed = allowedFailures(riskLimit, futures.runs);
  const risk = measurePlan(futures, plan).risk;
  const again = changes => earning(simulateFutures(business, { ...options, ...changes }));
  const already = risk > riskLimit;

  // Some of these changes are straight lines inside each future, so they need one extra set of
  // futures: the difference between "as it is" and "without it" is exactly what it adds up to.
  const linear = (id, unit, unitAt, cap, stepsPerUnit, confirm) => {
    if (already) return { id, unit, status: 'already-at-risk', value: 0, range: { low: 0, high: 0 }, evaluations: 0, verified: true };
    const { sorted } = breakingAmounts(futures, fixedAt, unitAt);
    const settings = { stepsPerUnit, cap };
    let { steps, capped } = largestAcceptable(sorted, allowed, settings);
    let evaluations = 0;
    // Cash is stored with limited precision, so the edge is checked with real futures and nudged if needed.
    let verified = true;
    if (confirm) {
      const fits = at => { evaluations++; return measurePlan(confirm(at / stepsPerUnit), plan).risk <= riskLimit; };
      for (let i = 0; i < 5 && steps > 0 && !fits(steps); i++) steps--;
      verified = fits(steps) && (capped || !fits(steps + 1));
    }
    return { id, unit, status: capped ? 'not-reached' : 'found', value: steps / stepsPerUnit, range: samplingBounds(sorted, riskLimit, settings), evaluations, verified };
  };
  const pathOf = changes => {
    const without = again(changes).cash;
    const { cash, dayCount } = futures;
    return (run, d) => cash[run * dayCount + d] - without[run * dayCount + d];
  };
  const share = Math.round(1 / precision);
  const sold = already ? null : pathOf({ salesFactor: 0 });
  const factors = options.costFactors ?? {};
  const spent = group => {
    if (already) return null;
    const path = pathOf({ costFactors: { ...factors, [group]: 0 } });
    return (run, d) => -path(run, d);
  };
  const raise = group => value => again({ costFactors: { ...factors, [group]: (factors[group] ?? factors.all ?? 1) * (1 + value) } });
  const usualSales = options.salesFactor ?? 1;

  let replayer = null;
  const replay = change => (replayer ??= checkReplay())(change);
  const results = [
    linear('revenue-decrease', 'share', sold, 1, share, value => again({ salesFactor: usualSales * (1 - value) })),
    linear('expense-increase', 'share', spent('all'), LARGEST_COST_RISE, share, raise('all')),
    linear('supplier-increase', 'share', spent('supplier'), LARGEST_COST_RISE, share, raise('supplier')),
    // Paid on the first day, which is the worst day it could happen.
    linear('one-time-expense', 'fils', () => 1, LARGEST_EXPENSE, 1000, null),
    searched('payment-delay', 'days', 0, futures.dayCount, 1, days => replay({ extraDays: days }), days => again({ extraCheckDelay: (options.extraCheckDelay ?? 0) + days })),
    searched('check-failure', 'share', checkRisk.returned, 1 - checkRisk.late, precision, returned => replay({ returned }), returned => again({ checkRisk: { ...checkRisk, returned } })),
  ].map(result => (result.id === 'one-time-expense'
    ? { ...result, value: Math.round(result.value * 1000), range: { low: Math.round(result.range.low * 1000), high: Math.round(result.range.high * 1000) } }
    : result));

  // Replays the recorded luck of each check on top of the cash without any incoming checks.
  function checkReplay() {
    const { checkLuckLog: { checks, luck, delay, overdue } } = again({ recordChecks: true });
    const { cash } = again({ checkRisk: { late: 0, returned: 1 }, reliableCustomers: [] });
    const { runs, dayCount, calendar, safetyLimit } = futures;
    const arriving = new Float64Array(dayCount);
    return ({ returned = checkRisk.returned, extraDays = 0 }) => {
      let failed = 0;
      for (let run = 0; run < runs; run++) {
        arriving.fill(0);
        checks.forEach((check, c) => {
          const at = run * checks.length + c;
          if (luck[at] < returned) return;
          const due = calendar.indexOf.get(check.date) + (options.extraCheckDelay ?? 0) + extraDays;
          const day = luck[at] < returned + checkRisk.late ? due + delay[at] : due;
          if (day < dayCount) arriving[day] += check.amount / 1000;
        });
        overdue.items.forEach((item, c) => {
          const at = run * overdue.items.length + c;
          if (overdue.luck[at] < neverComes(item, { late: checkRisk.late, returned })) return;
          const day = overdue.delay[at] + (options.extraCheckDelay ?? 0) + extraDays;
          if (day < dayCount) arriving[day] += item.check.amount / 1000;
        });
        let received = 0;
        for (let d = 0, i = run * dayCount; d < dayCount; d++, i++) {
          received += arriving[d];
          if (cash[i] + received - paid[d] < safetyLimit - 1e-3) { failed++; break; }
        }
      }
      return { failed, runs };
    };
  }

  function searched(id, unit, low, high, step, replay, build) {
    if (already) return { id, unit, status: 'already-at-risk', value: low, range: { low, high: low }, evaluations: 0, verified: true };
    if (!(business.checks ?? []).some(check => check.direction === 'in')) {
      return { id, unit, status: 'not-reached', value: high, range: { low: high, high }, evaluations: 0, verified: true };
    }
    const cache = new Map();
    const evaluate = x => {
      if (!cache.has(x)) cache.set(x, replay(Math.min(high, x)));
      return cache.get(x);
    };
    const find = isAcceptable => searchThreshold(evaluate, { low, high, precision: step, maxEvaluations, isAcceptable });
    const main = find(({ failed, runs }) => failed / runs <= riskLimit);
    const surelyFine = find(({ failed, runs }) => countingRange(failed, runs).high <= riskLimit);
    const maybeFine = find(({ failed, runs }) => countingRange(failed, runs).low <= riskLimit);
    // The answer is confirmed with real futures, not only with the replay.
    const verified = main.converged && measurePlan(build(main.value), plan).risk <= riskLimit + 1 / futures.runs;
    const tidy = value => Math.round(value / step) * step;
    return { id, unit, status: main.status, value: tidy(main.value), range: { low: tidy(surelyFine.value), high: tidy(maybeFine.value) }, evaluations: cache.size, verified };
  }

  return {
    risk, riskLimit, status: already ? 'already-at-risk' : 'inside-limit',
    results,
    minimumReserve: findMinimumReserve(futures, plan, riskLimit),
    // The change that is closest to breaking the decision, among those measured as a share.
    weakestPoint: already ? null : results.filter(({ unit, status }) => unit === 'share' && status === 'found')
      .map(({ id, value }) => ({ id, distance: id === 'check-failure' ? value - checkRisk.returned : value }))
      .sort((a, b) => a.distance - b.distance)[0]?.id ?? null,
  };
}
