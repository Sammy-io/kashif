import { CHECK_RISK, SWINGS, measurePlan, simulateFutures } from './futures.js';
import { randomSource } from './random.js';

// The honest range around a risk. Counting more futures cannot fix a wrong assumption, so this
// repeats the whole simulation with different believable assumptions and reports the spread.

const PRIOR_CHECKS = 30;
export const NO_EVIDENCE = { days: 0, months: 0, checks: 0 };

// Marsaglia and Tsang's method. Used to draw shares that always stay between 0 and 1.
function gamma(shape, random) {
  if (shape < 1) return gamma(shape + 1, random) * Math.max(random.uniform(), 1e-12) ** (1 / shape);
  const d = shape - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  for (;;) {
    const z = random.normal();
    const v = (1 + c * z) ** 3;
    if (v > 0 && Math.log(Math.max(random.uniform(), 1e-12)) < 0.5 * z * z + d - d * v + d * Math.log(v)) return d * v;
  }
}

function believableAssumptions({ swing, checkRisk }, evidence, random) {
  const stretch = seen => Math.exp(random.normal() / Math.sqrt(2 * (4 + seen)));
  const weight = PRIOR_CHECKS + evidence.checks;
  const share = value => (value > 0 ? gamma(value * weight, random) : 0);
  const late = share(checkRisk.late);
  const returned = share(checkRisk.returned);
  const onTime = share(1 - checkRisk.late - checkRisk.returned);
  const total = late + returned + onTime;
  const limit = value => Math.min(1.5, value);
  const months = stretch(evidence.months);
  return {
    swing: { level: limit(swing.level * months), month: limit(swing.month * months), day: limit(swing.day * stretch(evidence.days)), cost: limit(swing.cost * stretch(evidence.months)) },
    checkRisk: { late: late / total, returned: returned / total },
  };
}

/** Runs measure(futures) once for each believable set of assumptions. Plans measured together share the same luck. */
export function overBelievableAssumptions(business, options, { draws = 60, runs = 1000, seed = 11, evidence = NO_EVIDENCE } = {}, measure) {
  const random = randomSource(seed);
  const base = { swing: options.swing ?? SWINGS.normal, checkRisk: options.checkRisk ?? CHECK_RISK };
  return Array.from({ length: draws }, (_, draw) => measure(simulateFutures(business, {
    ...options, ...believableAssumptions(base, evidence, random), runs, seed: seed + draw + 1,
  })));
}

/**
 * The middle 8 of 10 values. highBound is where the high end could still be (95%) because we only
 * tried some sets of assumptions. With 30 sets, the high end alone called a 12% plan safe 1 time in 5.
 */
export function middleRange(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const count = sorted.length;
  const reach = 1.645 * Math.sqrt(count * 0.9 * 0.1);
  return {
    low: sorted[Math.floor(count * 0.1)], high: sorted[Math.ceil(count * 0.9) - 1],
    highBound: sorted[Math.min(count, Math.ceil(count * 0.9 + reach)) - 1],
  };
}

/**
 * Returns [{ plan, low, high }]: in 8 of 10 believable sets of assumptions, the risk is in this range.
 * evidence comes from calibrate(). The more history, the narrower the range.
 */
export function riskRange(business, plans, options = {}, settings = {}) {
  const draws = overBelievableAssumptions(business, options, settings, futures => plans.map(plan => measurePlan(futures, plan).risk));
  return plans.map((plan, i) => ({ plan, ...middleRange(draws.map(risks => risks[i])) }));
}
