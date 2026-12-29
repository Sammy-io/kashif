import { countingRange, measurePlan, paidSoFar } from './futures.js';

// Everything a careful advisor would ask about a plan, beyond "how often does it fail?".
// Money is in dinars, like measurePlan.

export const planKey = plan => (plan ? JSON.stringify(Object.keys(plan).sort().map(key => [key, plan[key]])) : 'none');

/**
 * expectedShortfall   average gap below the safety limit, counting futures without a gap as 0
 * shortfallWhenFailed average gap in the futures that fail
 * cvarShortfall       average gap in the worst 5% of futures (Conditional Value at Risk)
 * worstCaseLow        average lowest cash in the worst 5%
 * drawdown            largest fall from a high point to a later low point: typical, and 95th of 100
 * daysBelow           average days below the limit, in the futures that fail
 * recoveryDays        average days from the first bad day until cash is back at the limit, when it comes back
 * notRecovered        share of failing futures still below the limit on the last day
 */
export function planMetrics(futures, plan) {
  const { cash, runs, dayCount, safetyLimit } = futures;
  const base = measurePlan(futures, plan);
  const paid = paidSoFar(futures, plan);
  const gaps = new Float64Array(runs);
  const falls = new Float64Array(runs);
  let daysBelow = 0;
  let recoveryDays = 0;
  let recovered = 0;
  let stuck = 0;
  for (let run = 0; run < runs; run++) {
    let low = Infinity;
    let peak = -Infinity;
    let fall = 0;
    let first = -1;
    let back = -1;
    let below = 0;
    let last = 0;
    for (let d = 0, i = run * dayCount; d < dayCount; d++, i++) {
      const today = cash[i] - paid[d];
      if (today < low) low = today;
      if (today > peak) peak = today;
      if (peak - today > fall) fall = peak - today;
      if (today < safetyLimit - 1e-3) { below++; if (first < 0) first = d; } else if (first >= 0 && back < 0) back = d;
      last = today;
    }
    gaps[run] = Math.max(0, safetyLimit - low);
    falls[run] = fall;
    if (first >= 0) {
      daysBelow += below;
      if (back >= 0) { recovered++; recoveryDays += back - first; }
      if (last < safetyLimit - 1e-3) stuck++;
    }
  }
  const total = gaps.reduce((sum, gap) => sum + gap, 0);
  gaps.sort();
  falls.sort();
  const tail = Math.max(1, Math.floor(runs * 0.05));
  const { failed } = base;
  return {
    ...base,
    ranOutRange: countingRange(Math.round(base.ranOut * runs), runs),
    expectedShortfall: total / runs,
    shortfallWhenFailed: failed ? total / failed : 0,
    cvarShortfall: gaps.subarray(runs - tail).reduce((sum, gap) => sum + gap, 0) / tail,
    drawdown: { typical: falls[runs >> 1], severe: falls[Math.min(runs - 1, Math.floor(runs * 0.95))] },
    daysBelow: failed ? daysBelow / failed : 0,
    recoveryDays: recovered ? recoveryDays / recovered : null,
    notRecovered: failed ? stuck / failed : 0,
  };
}
