import { FuturesInputError } from './futures-input.js';
import { countingRange, measurePlan, simulateFutures } from './futures.js';
import { futuresWithGrowth } from './investment-returns.js';
import { buildCandidates } from './candidates.js';

// Picks a plan while admitting that our assumptions may be wrong.
//
// conservative  the unlucky end of the assumption range must be inside the limit, even after allowing
//               for having tried only some sets of assumptions. Then: the smallest gap in the worst 5% of futures, then the lowest risk.
// balanced      the central risk must be inside the limit. A plan is judged halfway between its
//               central risk and its unlucky end, so shaky plans have to wait behind solid ones.
// growth        the central risk must be inside the limit. Then: the most value in dinars, which is
//               net present value, minus what waiting costs, minus the average cash gap.

export const PROFILES = {
  conservative: { mustHoldWhenUnlucky: true },
  balanced: { uncertaintyShare: 0.5 },
  growth: {},
};

const VERIFY_SEED_STEP = 1_000_003;

export const judgedRisk = (candidate, share) => candidate.risk + share * Math.max(0, (candidate.assumptionRange?.high ?? candidate.risk) - candidate.risk);
/** Holds even if our assumptions are unlucky. */
export const holdsWhenUnlucky = ({ assumptionRange: range }, riskLimit) => Boolean(range) && (range.highBound ?? range.high) <= riskLimit;
const growthValue = ({ returns, metrics }) => returns.npv - returns.costOfWaiting - metrics.expectedShortfall;

const soonest = (a, b) => a.plan.start - b.plan.start || a.totalCost - b.totalCost || a.risk - b.risk;
const inOrder = (...rules) => (a, b) => rules.reduce((result, rule) => result || rule(a, b), 0);

export function isInsideLimits(candidate, riskLimit, hardLimits = {}) {
  const { metrics } = candidate;
  return candidate.risk <= riskLimit &&
    (hardLimits.maxRanOut === undefined || metrics.ranOut <= hardLimits.maxRanOut) &&
    (hardLimits.maxWorstCaseGap === undefined || metrics.cvarShortfall * 1000 <= hardLimits.maxWorstCaseGap);
}

/** The label a plan deserves on its own. */
export function planStatus(candidate, riskLimit, hardLimits) {
  if (!candidate.fullyChecked) return 'incomplete-horizon';
  if (!isInsideLimits(candidate, riskLimit, hardLimits)) return 'exceeds-risk-limit';
  if (!holdsWhenUnlucky(candidate, riskLimit)) return 'conditional';
  return 'recommended';
}

/** Adds fresh, independent futures while the count is too close to the limit to call. */
export function verifyBorderline(futures, candidate, riskLimit, growth, maxBatches = 4) {
  const { business, options } = futures.source;
  let { failed, runs } = candidate.metrics;
  let batches = 0;
  const undecided = () => { const { low, high } = countingRange(failed, runs); return low <= riskLimit && high > riskLimit; };
  while (undecided() && batches < maxBatches) {
    batches++;
    const fresh = simulateFutures(business, { ...options, runs: futures.runs, seed: (options.seed ?? 2027) + VERIFY_SEED_STEP * batches });
    const result = measurePlan(futuresWithGrowth(fresh, growth, candidate.plan.start), candidate.plan);
    failed += result.failed;
    runs += result.runs;
  }
  return { batches, runs, risk: failed / runs, samplingRange: countingRange(failed, runs), decided: !undecided() };
}

/**
 * Returns { status, profile, recommended, verification, reasons, leastRisky, candidates, baselineRisk }.
 * recommended is null unless the plan is acceptable. leastRisky is information, never advice.
 */
export function recommendPlan(futures, purchase, { riskLimit = 0.10, profile = 'balanced', growth, ranges = null, hardLimits = {}, uncertaintyShare, candidates } = {}) {
  if (!PROFILES[profile]) throw new FuturesInputError([{ field: 'profile', code: 'not-a-profile' }]);
  if (!(riskLimit > 0 && riskLimit < 1)) throw new FuturesInputError([{ field: 'riskLimit', code: 'not-between-0-and-1' }]);
  const list = (candidates ?? buildCandidates(futures, purchase, { growth, ranges }))
    .map(candidate => ({ ...candidate, status: planStatus(candidate, riskLimit, hardLimits) }));
  const baselineRisk = measurePlan(futures, null).risk;
  const checked = list.filter(candidate => candidate.fullyChecked);
  const leastRisky = [...checked].sort((a, b) => a.risk - b.risk || soonest(a, b))[0] ?? null;
  const share = uncertaintyShare ?? PROFILES.balanced.uncertaintyShare;
  const answer = (status, extra = {}) => ({ status, profile, riskLimit, baselineRisk, recommended: null, verification: null, reasons: [], leastRisky, candidates: list, ...extra });
  if (baselineRisk > riskLimit && !checked.some(candidate => isInsideLimits(candidate, riskLimit, hardLimits))) return answer('already-at-risk');

  let acceptable = checked.filter(candidate => isInsideLimits(candidate, riskLimit, hardLimits));
  if (!acceptable.length) {
    // Only when every offer outlives the forecast. One unfinished plan always looks calm, because
    // its payments have not come due yet, so it must not hide the fact that nothing works.
    return answer(checked.length ? 'no-feasible-plan' : 'incomplete-horizon');
  }
  const reasons = [];
  if (profile === 'conservative') {
    if (!ranges && !candidates?.[0]?.assumptionRange) return answer('insufficient-evidence', { reasons: ['no-assumption-range'] });
    acceptable = acceptable.filter(candidate => holdsWhenUnlucky(candidate, riskLimit))
      .sort(inOrder((a, b) => a.metrics.cvarShortfall - b.metrics.cvarShortfall, (a, b) => a.risk - b.risk, soonest));
    if (!acceptable.length) return answer('no-feasible-plan', { reasons: ['only-holds-if-assumptions-hold'] });
    reasons.push('smallest-worst-case-gap');
  } else if (profile === 'growth' && acceptable.every(candidate => candidate.returns)) {
    acceptable.sort(inOrder((a, b) => growthValue(b) - growthValue(a), soonest));
    reasons.push('most-value');
  } else {
    const solid = candidate => judgedRisk(candidate, share) <= riskLimit;
    acceptable.sort(profile === 'growth' ? soonest : inOrder((a, b) => solid(b) - solid(a),
      (a, b) => (solid(a) ? soonest(a, b) : judgedRisk(a, share) - judgedRisk(b, share))));
    reasons.push(profile === 'growth' ? 'soonest-no-growth-information' : solid(acceptable[0]) ? 'soonest-solid' : 'least-shaky');
  }

  for (const candidate of acceptable) {
    const verification = verifyBorderline(futures, candidate, riskLimit, growth);
    if (verification.decided && verification.risk > riskLimit) continue; // It only looked acceptable by luck.
    if (!verification.decided) return answer('insufficient-evidence', { recommended: null, undecided: candidate, verification, reasons: ['too-close-to-call'] });
    return answer(candidate.status, { recommended: candidate, verification, reasons });
  }
  return answer('no-feasible-plan', { reasons: ['failed-verification'] });
}
