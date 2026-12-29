import { findMinimumReserve } from './affordability.js';
import { futuresWithGrowth } from './investment-returns.js';
import { holdsWhenUnlucky, isInsideLimits, planStatus } from './robust-optimizer.js';

// Compares acceptable plans on everything at once. A plan is dropped only when another one is at
// least as good everywhere and better somewhere. What is left are the honest trade-offs.

// want: 'less' or 'more'. group: what the owner cares about. Each group counts the same in the
// balanced choice, so four ways of measuring safety do not outvote the price.
export const OBJECTIVES = [
  { id: 'risk', group: 'safety', want: 'less', read: c => c.risk },
  { id: 'downside', group: 'safety', want: 'less', read: c => c.metrics.cvarShortfall },
  { id: 'liquidity', group: 'safety', want: 'more', read: c => c.metrics.typicalLow },
  { id: 'uncertainty', group: 'safety', want: 'less', read: c => (c.assumptionRange ? c.assumptionRange.high - c.assumptionRange.low : null) },
  { id: 'totalCost', group: 'cost', want: 'less', read: c => c.totalCost },
  { id: 'financingCost', group: 'cost', want: 'less', read: c => c.financingCost },
  { id: 'waiting', group: 'speed', want: 'less', read: c => c.plan.start },
  { id: 'profit', group: 'return', want: 'more', read: c => c.returns?.expectedProfit ?? null },
  { id: 'npv', group: 'return', want: 'more', read: c => (c.returns ? c.returns.npv - c.returns.costOfWaiting : null) },
];
export const EQUAL_WEIGHTS = { safety: 1, cost: 1, speed: 1, return: 1 };

const TINY = 1e-9;
// Turned so that smaller is always better.
const costOf = (objective, candidate) => (objective.want === 'less' ? 1 : -1) * objective.read(candidate);

export function dominates(a, b, objectives) {
  let better = false;
  for (const objective of objectives) {
    const difference = costOf(objective, a) - costOf(objective, b);
    if (difference > TINY) return false;
    if (difference < -TINY) better = true;
  }
  return better;
}

/** Splits candidates into the frontier and the plans that something else beats outright. */
export function paretoFrontier(candidates, objectives = OBJECTIVES) {
  const used = objectives.filter(objective => candidates.every(candidate => objective.read(candidate) !== null));
  const dominated = [];
  const frontier = candidates.filter(candidate => {
    const by = candidates.find(other => other !== candidate && dominates(other, candidate, used));
    if (by) dominated.push({ candidate, dominatedBy: by });
    return !by;
  });
  return { frontier, dominated, objectives: used };
}

const first = (list, ...rules) => [...list].sort((a, b) => rules.reduce((result, rule) => result || rule(a) - rule(b), 0))[0] ?? null;

/** 0 is the best seen on the frontier and 1 the worst. An objective where all plans are equal counts for nothing. */
export function balancedScore(candidate, frontier, objectives, weights = EQUAL_WEIGHTS) {
  const groups = new Map();
  for (const objective of objectives) {
    const costs = frontier.map(other => costOf(objective, other));
    const best = Math.min(...costs);
    const spread = Math.max(...costs) - best;
    if (spread <= TINY) continue;
    if (!groups.has(objective.group)) groups.set(objective.group, []);
    groups.get(objective.group).push((costOf(objective, candidate) - best) / spread);
  }
  let total = 0;
  let weight = 0;
  for (const [group, scores] of groups) {
    const importance = weights[group] ?? 0;
    total += importance * (scores.reduce((sum, value) => sum + value, 0) / scores.length);
    weight += importance;
  }
  return weight ? total / weight : 0;
}

/**
 * candidates come from buildCandidates(). Returns the frontier, the named choices, what each one
 * gives up against reference (the advice, or the balanced choice), and why. Every named choice is acceptable, except withReserve, which needs extra cash first.
 */
export function compareAlternatives(futures, candidates, { riskLimit = 0.10, hardLimits = {}, requireRobust = false, weights = EQUAL_WEIGHTS, growth, reference = null } = {}) {
  const acceptable = candidates.filter(candidate => candidate.fullyChecked && isInsideLimits(candidate, riskLimit, hardLimits) &&
    (!requireRobust || holdsWhenUnlucky(candidate, riskLimit)))
    .map(candidate => ({ ...candidate, status: planStatus(candidate, riskLimit, hardLimits) }));
  const { frontier, dominated, objectives } = paretoFrontier(acceptable);
  const start = c => c.plan.start;
  const risk = c => c.risk;
  const cost = c => c.totalCost;
  const picks = {
    safest: first(frontier, risk, start, cost),
    cheapest: first(frontier, cost, risk, start),
    earliest: first(frontier, start, risk, cost),
    highestReturn: frontier.length && frontier.every(c => c.returns) ? first(frontier, c => -(c.returns.npv - c.returns.costOfWaiting), risk) : null,
    balanced: first(frontier, c => balancedScore(c, frontier, objectives, weights), risk, start),
    withoutFinancing: first(acceptable.filter(c => c.plan.payments === 1 && !(c.plan.downPayment > 0) && !(c.plan.graceMonths > 0)), start, risk),
    withReserve: reserveOption(futures, candidates, riskLimit, growth, acceptable),
  };
  const against = reference ?? picks.balanced;
  const tradeoffs = Object.fromEntries(Object.entries(picks).filter(([, pick]) => pick).map(([name, pick]) => [name, compareWith(pick, against)]));
  return {
    status: acceptable.length ? 'found' : 'no-feasible-plan',
    paretoFrontier: frontier, ...picks, tradeoffs,
    dominatedAlternatives: dominated,
    objectives: objectives.map(({ id }) => id), weights,
    recommendationReason: !picks.balanced ? 'nothing-acceptable'
      : frontier.length === 1 ? 'beats-every-other-plan' : 'closest-to-best-on-everything',
  };
}

// The soonest plan that is not acceptable today, with the cash that would make it acceptable.
function reserveOption(futures, candidates, riskLimit, growth, acceptable) {
  const soonestNow = Math.min(...acceptable.map(c => c.plan.start), Infinity);
  const options = candidates.filter(c => c.fullyChecked && c.risk > riskLimit && c.plan.start < soonestNow)
    .map(c => ({ ...c, reserve: findMinimumReserve(futuresWithGrowth(futures, growth, c.plan.start), c.plan, riskLimit) }));
  return first(options, c => c.plan.start, c => c.reserve, c => c.totalCost);
}

/** What choosing this plan gains and gives up against the reference. Differences in the plan's own units. */
function compareWith(pick, reference) {
  const gains = [];
  const sacrifices = [];
  if (reference && pick.key !== reference.key) {
    for (const objective of OBJECTIVES) {
      const mine = objective.read(pick);
      const other = objective.read(reference);
      if (mine === null || other === null || Math.abs(mine - other) <= TINY) continue;
      const better = objective.want === 'less' ? mine < other : mine > other;
      (better ? gains : sacrifices).push({ objective: objective.id, value: mine, comparedWith: other });
    }
  }
  return { sameAsReference: Boolean(reference) && pick.key === reference.key, gains, sacrifices };
}
