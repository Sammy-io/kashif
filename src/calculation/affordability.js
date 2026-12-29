import { coverage, paymentSchedule } from './plans.js';
import { employmentCost } from './payments.js';
import { CHECK_RISK, measurePlan, paidSoFar } from './futures.js';
import { FuturesInputError, planProblems, stopIfWrong } from './futures-input.js';
import { randomSource } from './random.js';
import { middleRange } from './risk-range.js';
import { allowedFailures, breakingAmounts, largestAcceptable, samplingBounds, usualBindingDay } from './threshold.js';

// Turns the question around. Instead of "how risky is 4,500?", it answers "how much is safe?".
// Amounts in and out are whole fils. Every search reuses futures that already exist.

const FILS = 1000;
const LARGEST_AMOUNT = 1_000_000_000; // In dinars, the same limit as the money fields.
const NOTHING = () => 0;

function checkLimit(riskLimit) {
  if (!(riskLimit > 0 && riskLimit < 1)) throw new FuturesInputError([{ field: 'riskLimit', code: 'not-between-0-and-1' }]);
}

// Cash gone by each day, from [{ day, amount }] in dinars.
function running(dayCount, payments) {
  const total = new Float64Array(dayCount);
  for (const { day, amount } of payments) if (day < dayCount) total[day] += amount;
  for (let d = 1; d < dayCount; d++) total[d] += total[d - 1];
  return total;
}

const dayInMonth = ({ monthStart, length }, month, day) => monthStart[month] + Math.min(day, length[month]) - 1;
const everyMonth = (calendar, start, day, count = Infinity) => calendar.months
  .map((_, month) => month).filter(month => month >= start && month < start + count)
  .map(month => ({ day: dayInMonth(calendar, month, day), amount: 1 }));

/** Smallest extra starting cash that brings a plan inside the limit. plan null: the shop as it is. */
export function findMinimumReserve(futures, plan, riskLimit = 0.10) {
  checkLimit(riskLimit);
  const paid = paidSoFar(futures, plan);
  return reserveFor(futures, d => paid[d], NOTHING, 0, riskLimit);
}

function reserveFor(futures, fixedAt, unitAt, amount, riskLimit) {
  const { cash, runs, dayCount, safetyLimit } = futures;
  const missing = new Float64Array(runs);
  for (let run = 0; run < runs; run++) {
    let low = Infinity;
    for (let d = 0, i = run * dayCount; d < dayCount; d++, i++) low = Math.min(low, cash[i] - fixedAt(d) - amount * unitAt(run, d));
    missing[run] = Math.max(0, safetyLimit - 1e-3 - low);
  }
  missing.sort();
  // The futures with the largest gaps are the ones allowed to fail.
  const needed = missing[runs - 1 - allowedFailures(riskLimit, runs)] ?? 0;
  return Math.max(0, Math.ceil(needed * FILS - 1e-6));
}

function failuresAt(futures, fixedAt, unitAt, amount) {
  const { cash, runs, dayCount, safetyLimit } = futures;
  let failed = 0;
  for (let run = 0; run < runs; run++) {
    for (let d = 0, i = run * dayCount; d < dayCount; d++, i++) {
      if (cash[i] - fixedAt(d) - amount * unitAt(run, d) < safetyLimit - 1e-3) { failed++; break; }
    }
  }
  return failed;
}

/**
 * The shared solver. commitment(futures) returns { fixedAt, unitAt, cap?, fullyChecked? }.
 * otherFutures: futures under other believable assumptions, for the assumption range.
 */
function solve(futures, commitment, { requestedAmount = null, riskLimit = 0.10, otherFutures = [], toOwner = amount => amount, fromOwner = amount => amount }) {
  checkLimit(riskLimit);
  if (requestedAmount !== null && !(Number.isSafeInteger(requestedAmount) && requestedAmount >= 0)) {
    throw new FuturesInputError([{ field: 'requestedAmount', code: 'not-whole-fils' }]);
  }
  const maximumIn = set => {
    const { fixedAt, unitAt, cap = LARGEST_AMOUNT } = commitment(set);
    const breaking = breakingAmounts(set, fixedAt, unitAt);
    return { breaking, cap, answer: largestAcceptable(breaking.sorted, allowedFailures(riskLimit, set.runs), { stepsPerUnit: FILS, cap }) };
  };
  const { fixedAt, unitAt, fullyChecked = true } = commitment(futures);
  const { breaking, cap, answer } = maximumIn(futures);
  const { runs, calendar } = futures;
  const allowed = allowedFailures(riskLimit, runs);
  const maximum = answer ? toOwner(answer.steps) : 0;
  const riskOf = fils => failuresAt(futures, fixedAt, unitAt, fils / FILS) / runs;
  const baselineRisk = measurePlan(futures, null).risk;
  const requested = requestedAmount === null ? null : fromOwner(requestedAmount);

  // Try the answer, and one fils more, on the futures themselves.
  const riskAtMaximum = riskOf(answer?.steps ?? 0);
  const riskJustAbove = answer && !answer.capped ? riskOf(answer.steps + 1) : null;
  const verified = answer !== null && riskAtMaximum <= riskLimit + 1e-12 && (riskJustAbove === null || riskJustAbove > riskLimit);

  const sampling = samplingBounds(breaking.sorted, riskLimit, { stepsPerUnit: FILS, cap });
  const others = otherFutures.map(set => { const { answer: other } = maximumIn(set); return other ? toOwner(other.steps) : 0; });
  const day = usualBindingDay(breaking, allowed);

  let status = 'affordable';
  if (!answer) status = baselineRisk > riskLimit ? 'already-at-risk' : 'not-affordable';
  else if (!fullyChecked) status = 'incomplete-horizon';
  else if (requestedAmount !== null && requestedAmount > maximum) status = maximum > 0 ? 'partly-affordable' : 'not-affordable';

  return {
    requestedAmount, maximumAffordableAmount: maximum,
    difference: requestedAmount === null ? null : maximum - requestedAmount,
    // The risk of what was asked for. Without a request, the risk at the maximum.
    estimatedRisk: requested === null ? riskAtMaximum : riskOf(requested),
    riskAtMaximum, baselineRisk, riskLimit,
    uncertaintyRange: {
      sampling: { low: toOwner(Math.floor(sampling.low * FILS)), high: toOwner(Math.floor(sampling.high * FILS)) },
      assumptions: others.length ? middleRange(others) : null,
    },
    additionalReserveRequired: requested === null ? 0 : reserveFor(futures, fixedAt, unitAt, requested / FILS, riskLimit),
    bindingConstraint: !answer ? { type: 'already-below-limit', date: day === null ? null : calendar.dates[day] }
      : answer.capped ? { type: cap < LARGEST_AMOUNT ? 'offer-limit' : 'none', date: null }
        : { type: 'safety-limit', date: calendar.dates[day] },
    verified, fullyChecked, status,
  };
}

/** plan: any payment plan. Its price is ignored; requestedAmount is the price asked for. */
export function findMaximumPurchase(futures, { plan, ...request }) {
  stopIfWrong(planProblems({ ...plan, price: 0 }));
  return solve(futures, ({ calendar, dayCount }) => {
    // A schedule is a fixed part (setup cost) plus a part that grows with the price.
    const sample = 1_000_000;
    const curve = price => running(dayCount, paymentSchedule({ ...plan, price })
      .filter(({ month }) => month < calendar.months.length)
      .map(({ month, amount }) => ({ day: calendar.monthStart[month], amount })));
    const fixed = curve(0);
    const unit = curve(sample).map((value, d) => (value - fixed[d]) / (sample / FILS));
    return {
      fixedAt: d => fixed[d], unitAt: (_, d) => unit[d],
      ...(plan.maxPrice === undefined ? {} : { cap: plan.maxPrice / FILS }),
      fullyChecked: coverage({ ...plan, price: sample }, calendar.months.length).fullyChecked,
    };
  }, request);
}

/** The largest single payment, paid on the 1st of each month. */
export function findMaximumInstallment(futures, { payments, start = 0, ...request }) {
  stopIfWrong(planProblems({ price: 0, start, payments }));
  return solve(futures, ({ calendar, dayCount }) => {
    const unit = running(dayCount, everyMonth(calendar, start, 1, payments));
    return { fixedAt: NOTHING, unitAt: (_, d) => unit[d], fullyChecked: start + payments <= calendar.months.length };
  }, request);
}

/** A new bill that never ends. It is judged on the months of the forecast only. */
export function findMaximumRecurringExpense(futures, { start = 0, day = 1, ...request }) {
  return solve(futures, ({ calendar, dayCount }) => {
    const unit = running(dayCount, everyMonth(calendar, start, day));
    return { fixedAt: NOTHING, unitAt: (_, d) => unit[d] };
  }, request);
}

/** The highest monthly salary before deductions, with the employer's Social Security on top. */
export function findMaximumSalary(futures, { start = 0, salaryDay = 5, socialSecurityRate = 14.25, ...request }) {
  const toSalary = cost => {
    let low = 0;
    let high = cost + 1;
    while (high - low > 1) {
      const middle = Math.floor((low + high) / 2);
      if (employmentCost(middle, socialSecurityRate) <= cost) low = middle; else high = middle;
    }
    return low;
  };
  return findMaximumRecurringExpense(futures, { ...request, start, day: salaryDay, toOwner: toSalary, fromOwner: salary => employmentCost(salary, socialSecurityRate) });
}

/**
 * How much of its sales the shop can hand over now and be paid for later.
 * The cash is missing from the sale until the customer pays, and some customers pay late or never.
 */
export function findMaximumCustomerCredit(futures, { saleDay = 0, daysToPay = 30, ...request }) {
  const lucky = new Map();
  return solve(futures, set => {
    if (!lucky.has(set)) {
      const { late, returned } = set.source.options.checkRisk ?? CHECK_RISK;
      const random = randomSource((set.source.options.seed ?? 2027) + 7919);
      lucky.set(set, Int32Array.from({ length: set.runs }, () => {
        const luck = random.uniform();
        const delay = 7 + Math.floor(random.uniform() * 24);
        return luck < returned ? set.dayCount : saleDay + daysToPay + (luck < returned + late ? delay : 0);
      }));
    }
    const paidOn = lucky.get(set);
    return { fixedAt: NOTHING, unitAt: (run, d) => (d >= saleDay && d < paidOn[run] ? 1 : 0), fullyChecked: saleDay + daysToPay + 30 < set.dayCount };
  }, request);
}
