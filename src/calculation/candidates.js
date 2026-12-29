import { futuresWithGrowth, hasGrowth, investmentReturns } from './investment-returns.js';
import { measurePlan } from './futures.js';
import { planKey, planMetrics } from './plan-metrics.js';
import { buildPlans } from './plans.js';
import { middleRange, overBelievableAssumptions } from './risk-range.js';

// The list of possible plans with everything known about each one. The recommendation and the
// comparison both read from here, so they can never disagree about a number.

export const plansFor = (futures, purchase) => buildPlans(purchase, futures.calendar.months.length);

/** Risk of each plan under one set of futures, including what the purchase itself earns. */
export const risksIn = (futures, plans, growth) => plans.map(plan => measurePlan(futuresWithGrowth(futures, growth, plan.start), plan).risk);

export function assumptionRanges(futures, plans, growth, settings) {
  const { business, options } = futures.source;
  const draws = overBelievableAssumptions(business, options, settings, set => risksIn(set, plans, growth));
  return rangesFromDraws(plans, draws);
}

export const rangesFromDraws = (plans, draws) => new Map(plans.map((plan, i) => [planKey(plan), middleRange(draws.map(risks => risks[i]))]));

/** ranges: Map from planKey to { low, high }, or null when not calculated yet. */
export function buildCandidates(futures, purchase, { growth, ranges = null } = {}) {
  const earns = hasGrowth(growth);
  return plansFor(futures, purchase).map(plan => {
    const metrics = planMetrics(futuresWithGrowth(futures, growth, plan.start), plan);
    const range = ranges?.get(planKey(plan)) ?? null;
    return {
      key: planKey(plan), plan, metrics, fullyChecked: metrics.fullyChecked,
      risk: metrics.risk,
      // Two different doubts, kept apart: too few futures, and wrong assumptions.
      samplingRange: metrics.countingRange, assumptionRange: range,
      totalCost: metrics.totalCost, financingCost: metrics.totalCost - plan.price / 1000,
      returns: earns ? investmentReturns(plan, growth, { seed: futures.source.options.seed }) : null,
    };
  });
}
