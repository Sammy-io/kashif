import { findMaximumPurchase, findMinimumReserve } from './affordability.js';
import { buildCandidates, plansFor, rangesFromDraws, risksIn } from './candidates.js';
import { futuresWithGrowth, hasGrowth, investmentReturns } from './investment-returns.js';
import { compareAlternatives } from './pareto-optimizer.js';
import { planKey, planMetrics } from './plan-metrics.js';
import { reverseStress } from './reverse-stress.js';
import { explainRisk } from './risk-drivers.js';
import { middleRange, overBelievableAssumptions } from './risk-range.js';
import { recommendPlan } from './robust-optimizer.js';

/**
 * Runs all six analyses for the plan the owner chose, quickest first, and hands over each part as
 * soon as it is ready. Every part reads the same futures.
 *
 * request: { chosen, purchase, riskLimit?, profile?, growth?, evidence?, hardLimits?, weights?, alsoRange? }
 * Yields [part, result]: 'affordability', 'returns', 'ranges', 'recommendation', 'alternatives', 'stress', 'drivers'.
 */
export function* analyseDecision(futures, request) {
  const { chosen, purchase, riskLimit = 0.10, profile = 'balanced', growth, evidence, hardLimits, weights, alsoRange = [], rangeSettings = {} } = request;
  const mine = futuresWithGrowth(futures, growth, chosen.start);
  const ask = { plan: chosen, requestedAmount: chosen.price, riskLimit };
  const first = findMaximumPurchase(mine, ask);
  yield ['affordability', { ...first, metrics: planMetrics(mine, chosen), reserveWithoutBuying: findMinimumReserve(futures, null, riskLimit) }];
  yield ['returns', hasGrowth(growth) ? investmentReturns(chosen, growth, { seed: futures.source.options.seed }) : null];

  // One pass over believable assumptions answers every "but what if you are wrong?" question at once.
  const plans = plansFor(futures, purchase);
  const all = [...new Map([...plans, chosen, ...alsoRange].map(plan => [planKey(plan), plan])).values()];
  const { business, options } = futures.source;
  const draws = overBelievableAssumptions(business, options, { ...rangeSettings, evidence }, set => ({
    risks: risksIn(set, all, growth),
    maximum: findMaximumPurchase(futuresWithGrowth(set, growth, chosen.start), ask).maximumAffordableAmount,
  }));
  const ranges = rangesFromDraws(all, draws.map(draw => draw.risks));
  yield ['ranges', { ranges, chosen: ranges.get(planKey(chosen)) }];
  yield ['affordability', {
    ...first, metrics: planMetrics(mine, chosen), reserveWithoutBuying: findMinimumReserve(futures, null, riskLimit),
    uncertaintyRange: { ...first.uncertaintyRange, assumptions: middleRange(draws.map(draw => draw.maximum)) },
  }];

  const candidates = buildCandidates(futures, purchase, { growth, ranges });
  const { candidates: judged, ...recommendation } = recommendPlan(futures, purchase, { riskLimit, profile, growth, ranges, hardLimits, candidates });
  yield ['recommendation', recommendation];
  yield ['alternatives', compareAlternatives(futures, judged, { riskLimit, hardLimits, growth, weights, requireRobust: profile === 'conservative', reference: recommendation.recommended })];
  yield ['stress', reverseStress(futures, chosen, riskLimit, { growth })];
  yield ['drivers', explainRisk(futures, chosen, { riskLimit, growth })];
}
