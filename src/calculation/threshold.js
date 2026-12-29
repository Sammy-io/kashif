// Finding the exact point where a plan stops being acceptable.
//
// Most money questions are straight lines inside one future: pay twice as much and cash falls twice
// as much. So each future has one breaking amount, found in a single pass. Sort those amounts, and
// the answer for any risk limit is a search in a list. No new futures are needed.

const TOLERANCE = 1e-3; // One fils, the same as measurePlan.
const Z95 = 1.96;

export const allowedFailures = (riskLimit, runs) => Math.floor(riskLimit * runs + 1e-9);

/**
 * The largest amount each future can take before its first day below the limit.
 * fixedAt(d) is money already committed. unitAt(run, d) is the cash lost by that day for each 1 of the amount.
 * -Infinity: this future fails whatever the amount. bindingDay is where each future breaks first.
 */
export function breakingAmounts(futures, fixedAt, unitAt) {
  const { cash, runs, dayCount, safetyLimit } = futures;
  const amounts = new Float64Array(runs);
  const bindingDay = new Int16Array(runs);
  for (let run = 0; run < runs; run++) {
    let smallest = Infinity;
    let day = -1;
    for (let d = 0, i = run * dayCount; d < dayCount; d++, i++) {
      const room = cash[i] - fixedAt(d) - safetyLimit + TOLERANCE;
      const unit = unitAt(run, d);
      const most = unit > 0 ? room / unit : room < 0 ? -Infinity : Infinity;
      if (most < smallest) { smallest = most; day = d; }
    }
    amounts[run] = smallest;
    bindingDay[run] = day;
  }
  return { amounts, bindingDay, sorted: Float64Array.from(amounts).sort() };
}

function countBelow(sorted, value) {
  let low = 0;
  let high = sorted.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (sorted[middle] < value) low = middle + 1; else high = middle;
  }
  return low;
}

/** Binary search over whole steps, so money answers land exactly on a fils. null: even zero is too much. */
export function largestAcceptable(sorted, allowed, { stepsPerUnit = 1000, cap = 1e9 } = {}) {
  const fits = steps => countBelow(sorted, steps / stepsPerUnit) <= allowed;
  if (!fits(0)) return null;
  let low = 0;
  let high = Math.floor(cap * stepsPerUnit);
  if (fits(high)) return { value: cap, steps: high, capped: true };
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (fits(middle)) low = middle; else high = middle;
  }
  return { value: low / stepsPerUnit, steps: low, capped: false };
}

/** The same answer if the count of failures were unluckier or luckier than it really is (95%). */
export function samplingBounds(sorted, riskLimit, settings) {
  const runs = sorted.length;
  const reach = Z95 * Math.sqrt(runs * riskLimit * (1 - riskLimit));
  const at = allowed => largestAcceptable(sorted, Math.max(-1, Math.min(runs, Math.floor(allowed))), settings)?.value ?? 0;
  return { low: at(riskLimit * runs - reach), high: at(riskLimit * runs + reach) };
}

/** The day that stops most of the futures sitting right at the edge. */
export function usualBindingDay({ sorted, amounts, bindingDay }, allowed) {
  const spread = Math.max(5, Math.round(sorted.length * 0.02));
  const from = sorted[Math.max(0, allowed - spread)];
  const to = sorted[Math.min(sorted.length - 1, allowed + spread)];
  const count = new Map();
  amounts.forEach((amount, run) => {
    if (amount >= from && amount <= to && bindingDay[run] >= 0) count.set(bindingDay[run], (count.get(bindingDay[run]) ?? 0) + 1);
  });
  return [...count].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? null;
}

/**
 * For changes that need new futures. evaluate(x) returns { failed, runs }.
 * It first looks at a few points. If risk only rises, it uses binary search, then checks between the
 * points below its answer. If risk goes up and down, it scans in finer and finer steps and returns the
 * FIRST point that breaks the limit. A bad patch narrower than 1/8 of the range can still be missed.
 * status: 'found' | 'not-reached' | 'already-over'. value is the last acceptable x.
 */
export function searchThreshold(evaluate, { low = 0, high, precision, maxEvaluations = 60, probes = 5, isAcceptable, noise = 0.01 }) {
  const seen = new Map();
  const at = x => {
    const key = Math.round(x / precision);
    if (!seen.has(key)) seen.set(key, evaluate(key * precision));
    return seen.get(key);
  };
  const share = x => { const { failed, runs } = at(x); return failed / runs; };
  const ok = x => isAcceptable(at(x));
  const done = (status, value, method) => ({ status, value, method, evaluations: seen.size, converged: seen.size <= maxEvaluations });
  if (!ok(low)) return done('already-over', low, 'none');

  const points = Array.from({ length: probes }, (_, i) => low + ((high - low) * i) / (probes - 1));
  const rises = points.every((x, i) => i === 0 || share(x) >= share(points[i - 1]) - noise);
  let from = low;
  let to = high;
  if (!rises) {
    let step = (high - low) / (probes - 1);
    let first = points.find(x => !ok(x));
    // Halve the step until the budget is half used: a narrow bad patch can hide between coarse points.
    while (step / 2 >= precision && seen.size + (high - low) / step <= maxEvaluations / 2) {
      step /= 2;
      for (let x = low + step; x < (first ?? high); x += step) if (!ok(x)) { first = x; break; }
    }
    if (first === undefined) return done('not-reached', high, 'scan');
    from = Math.max(low, first - step);
    to = first;
  }
  const narrow = () => {
    while (to - from > precision * 1.0001 && seen.size < maxEvaluations) {
      const middle = Math.round((from + to) / 2 / precision) * precision;
      if (middle <= from || middle >= to) break;
      if (ok(middle)) from = middle; else to = middle;
    }
  };
  const topIsFine = rises && ok(high);
  if (topIsFine) from = high; else narrow();
  let method = rises ? 'binary' : 'scan';
  if (rises) {
    const gap = (high - low) / (probes - 1);
    const hidden = points.map(x => x + gap / 2).find(x => x < from && !ok(x));
    if (hidden !== undefined) {
      [from, to, method] = [hidden - gap / 2, hidden, 'scan'];
      narrow();
    } else if (topIsFine) return done('not-reached', high, method);
  }
  return { ...done('found', from, method), converged: to - from <= precision * 1.0001 };
}
