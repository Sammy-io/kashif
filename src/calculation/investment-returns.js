import { FuturesInputError } from './futures-input.js';
import { paymentSchedule } from './plans.js';
import { randomSource } from './random.js';

// Is the purchase worth it? Kept apart from "can the shop survive it?", because a profitable
// machine can still empty the till in month two.
//
// Money in is in fils, results are in dinars. Nothing is assumed about the benefit: with no
// benefit entered, the answer is "not enough information", never a made-up return.

const FILS = 1000;
const DAYS_IN_MONTH = 30;
const GROWTH_SEED = 104_729; // Its own dice, so adding a benefit never changes the shop's own luck.

export const NO_GROWTH = {
  extraDailyRevenue: 0, extraMonthlyRevenue: 0, // fils
  grossMargin: 1, // Share of each extra sale left after ingredients or stock.
  variableCostRate: 0, // Other costs that grow with sales, as a share of extra sales.
  monthlySavings: 0, // Productivity: costs the purchase removes each month.
  extraMonthlyCosts: 0, maintenanceMonthly: 0, installationCost: 0,
  startDelayDays: 0, // Days from the first payment until it earns anything.
  rampMonths: 0, // Months of steady growth until the full benefit.
  usefulLifeMonths: 60, residualValue: 0, yearlyDiscountRate: 0,
  benefitSwing: 0, // How uncertain the size of the benefit is. 0.3 is about plus or minus 30%.
  underperformChance: 0, underperformShare: 0.5, // The chance it disappoints, and the share of the benefit left then.
  pricePerUnit: null, // For break-even in units sold.
};

export function growthProblems(growth) {
  const problems = [];
  const need = (ok, field, code) => { if (!ok) problems.push({ field: `growth.${field}`, code }); };
  const isFils = value => Number.isSafeInteger(value) && value >= 0;
  const between = (value, low, high) => typeof value === 'number' && value >= low && value <= high;
  for (const field of ['extraDailyRevenue', 'extraMonthlyRevenue', 'monthlySavings', 'extraMonthlyCosts', 'maintenanceMonthly', 'installationCost', 'residualValue']) need(isFils(growth[field]), field, 'not-whole-fils');
  for (const field of ['grossMargin', 'variableCostRate', 'underperformChance', 'underperformShare']) need(between(growth[field], 0, 1), field, 'not-a-share');
  need(between(growth.yearlyDiscountRate, 0, 5), 'yearlyDiscountRate', 'not-0-to-5');
  need(between(growth.benefitSwing, 0, 1.5), 'benefitSwing', 'not-0-to-1.5');
  need(Number.isInteger(growth.startDelayDays) && between(growth.startDelayDays, 0, 3650), 'startDelayDays', 'not-days');
  need(between(growth.rampMonths, 0, 120), 'rampMonths', 'not-0-to-120');
  need(Number.isInteger(growth.usefulLifeMonths) && between(growth.usefulLifeMonths, 1, 600), 'usefulLifeMonths', 'not-1-to-600');
  need(growth.pricePerUnit === null || (isFils(growth.pricePerUnit) && growth.pricePerUnit > 0), 'pricePerUnit', 'not-whole-fils');
  return problems;
}

function complete(growth) {
  const full = { ...NO_GROWTH, ...growth };
  const problems = growthProblems(full);
  if (problems.length) throw new FuturesInputError(problems);
  return full;
}

export const hasGrowth = growth => Boolean(growth) &&
  ['extraDailyRevenue', 'extraMonthlyRevenue', 'monthlySavings'].some(field => (growth[field] ?? 0) > 0);

// The part of the full benefit reached this many days after it starts working.
const ramp = (growth, days) => (days < 0 ? 0 : growth.rampMonths > 0 ? Math.min(1, (days + 1) / (growth.rampMonths * DAYS_IN_MONTH)) : 1);
const monthlyRevenue = growth => (growth.extraDailyRevenue * DAYS_IN_MONTH + growth.extraMonthlyRevenue) / FILS;
const keptShare = growth => growth.grossMargin - growth.variableCostRate;
const monthlyBenefit = growth => monthlyRevenue(growth) * keptShare(growth) + growth.monthlySavings / FILS;
const monthlyCosts = growth => (growth.extraMonthlyCosts + growth.maintenanceMonthly) / FILS;

/** One multiplier per future: how well the purchase turns out. The chance of underperforming lowers the average on purpose. */
export function growthLuck(growthInput, runs, seed = 2027) {
  const growth = complete(growthInput);
  const random = randomSource(seed + GROWTH_SEED);
  return Float64Array.from({ length: runs }, () => {
    const size = Math.exp(growth.benefitSwing * random.normal() - growth.benefitSwing ** 2 / 2);
    return random.uniform() < growth.underperformChance ? size * growth.underperformShare : size;
  });
}

const prepared = new WeakMap();

/**
 * The same futures with the purchase's own income and running costs added from its start month.
 * The purchase price is NOT in here: the payment plan already takes it out.
 */
export function futuresWithGrowth(futures, growthInput, start) {
  if (!hasGrowth(growthInput) && !(growthInput?.extraMonthlyCosts || growthInput?.maintenanceMonthly || growthInput?.installationCost)) return futures;
  const growth = complete(growthInput);
  const key = `${start}|${JSON.stringify(growth)}`;
  if (!prepared.has(futures)) prepared.set(futures, new Map());
  const store = prepared.get(futures);
  if (store.has(key)) return store.get(key);

  const { cash, runs, dayCount, calendar } = futures;
  const first = calendar.monthStart[start];
  const benefit = new Float64Array(dayCount);
  const costs = new Float64Array(dayCount);
  for (let d = first; d < dayCount; d++) {
    benefit[d] = (monthlyBenefit(growth) / DAYS_IN_MONTH) * ramp(growth, d - first - growth.startDelayDays);
    costs[d] = d >= first + growth.startDelayDays ? monthlyCosts(growth) / DAYS_IN_MONTH : 0;
  }
  costs[first] += growth.installationCost / FILS;
  for (let d = 1; d < dayCount; d++) { benefit[d] += benefit[d - 1]; costs[d] += costs[d - 1]; }
  const luck = growthLuck(growth, runs, futures.source.options.seed);
  const changed = new Float32Array(cash.length);
  for (let run = 0; run < runs; run++) {
    for (let d = 0, i = run * dayCount; d < dayCount; d++, i++) changed[i] = cash[i] + luck[run] * benefit[d] - costs[d];
  }
  const result = { ...futures, cash: changed };
  store.set(key, result);
  return result;
}

/**
 * Profitability of one plan over the purchase's useful life, against not buying at all.
 * Financing counts once: the payments already hold the price and any interest.
 */
export function investmentReturns(plan, growthInput, { runs = 5000, seed = 2027 } = {}) {
  const growth = complete(growthInput);
  const life = growth.usefulLifeMonths;
  const schedule = paymentSchedule(plan);
  const horizon = Math.max(plan.start + life, ...schedule.map(({ month }) => month)) + 1;
  const outflow = new Float64Array(horizon);
  const benefit = new Float64Array(horizon);
  for (const { month, amount } of schedule) outflow[month] += amount;
  outflow[plan.start] += growth.installationCost / FILS;
  let effectiveMonths = 0;
  for (let m = 0; m < life; m++) {
    let working = 0;
    let reached = 0;
    for (let day = 0; day < DAYS_IN_MONTH; day++) {
      const since = m * DAYS_IN_MONTH + day - growth.startDelayDays;
      if (since >= 0) working += 1 / DAYS_IN_MONTH;
      reached += ramp(growth, since) / DAYS_IN_MONTH;
    }
    effectiveMonths += reached;
    benefit[plan.start + m] += monthlyBenefit(growth) * reached;
    outflow[plan.start + m] += monthlyCosts(growth) * working;
  }
  const residual = growth.residualValue / FILS;
  const discount = Array.from({ length: horizon }, (_, m) => (1 + growth.yearlyDiscountRate) ** (-m / 12));
  const sum = (list, weight = () => 1) => list.reduce((total, value, m) => total + value * weight(m), 0);
  const end = plan.start + life;
  const totals = {
    cost: sum(outflow), costToday: sum(outflow, m => discount[m]),
    benefit: sum(benefit), benefitToday: sum(benefit, m => discount[m]),
    residual, residualToday: residual * discount[end],
  };
  const invested = schedule.reduce((total, { amount }) => total + amount, 0) + growth.installationCost / FILS;
  const profitAt = luck => totals.benefit * luck + totals.residual - totals.cost;
  const npvAt = luck => totals.benefitToday * luck + totals.residualToday - totals.costToday;

  // Months until the benefits have covered every dinar put in, including payments still to come.
  const paybackAt = (luck, weight) => {
    const price = schedule.reduce((total, { month, amount }) => total + amount * weight(month), 0) + (growth.installationCost / FILS) * weight(plan.start);
    if (price <= 0) return 0;
    let earned = 0;
    for (let m = plan.start; m < end; m++) {
      const running = outflow[m] - schedule.filter(({ month }) => month === m).reduce((t, { amount }) => t + amount, 0) - (m === plan.start ? growth.installationCost / FILS : 0);
      const net = (benefit[m] * luck - running) * weight(m);
      if (net > 0 && earned + net >= price - 1e-9) return m - plan.start + (price - earned) / net;
      earned += net;
    }
    return null;
  };

  const luck = growthLuck(growth, runs, seed);
  const averageLuck = sum(Array.from(luck)) / runs;
  const sorted = Float64Array.from(luck).sort();
  const scenario = (id, value) => ({ id, benefitShare: value, profit: profitAt(value), npv: npvAt(value), paybackMonths: paybackAt(value, () => 1) });
  const runningTotal = totals.cost - invested;
  const price = plan.price / FILS;
  const financingCost = schedule.reduce((total, { amount }) => total + amount, 0) - price;
  // Break-even: the full monthly revenue at which the whole life earns exactly nothing.
  const kept = keptShare(growth);
  const neededFromSales = invested + runningTotal - residual - (growth.monthlySavings / FILS) * effectiveMonths;
  const breakEvenRevenue = neededFromSales <= 0 ? 0 : kept > 0 && effectiveMonths > 0 ? neededFromSales / (kept * effectiveMonths) : null;
  const informed = hasGrowth(growth);
  const chanceToRecover = luck.filter(value => profitAt(value) >= 0).length / runs;
  const expectedProfit = profitAt(averageLuck);
  const paybackMonths = paybackAt(averageLuck, () => 1);

  return {
    status: !informed ? 'no-growth-information' : expectedProfit < 0 ? 'loses-money' : chanceToRecover < 0.5 ? 'unlikely-to-pay-back' : 'profitable',
    evaluatedMonths: life, assumptions: growth,
    invested, financingCost,
    roi: invested > 0 ? expectedProfit / invested : null,
    expectedProfit, npv: npvAt(averageLuck),
    paybackMonths, discountedPaybackMonths: paybackAt(averageLuck, m => discount[m] / discount[plan.start]),
    breakEvenMonthlyRevenue: breakEvenRevenue,
    breakEvenUnitsPerMonth: breakEvenRevenue === null || growth.pricePerUnit === null ? null : breakEvenRevenue / (growth.pricePerUnit / FILS),
    netCashByMonth: Array.from(outflow, (out, m) => benefit[m] * averageLuck - out + (m === end ? residual : 0)),
    chanceToRecover, chanceOfPositiveNpv: luck.filter(value => npvAt(value) > 0).length / runs,
    scenarios: [scenario('expected', averageLuck), scenario('weak', sorted[Math.floor(runs * 0.25)]), scenario('bad', sorted[Math.floor(runs * 0.05)]), scenario('half', averageLuck / 2)],
    // Net earnings given up by starting later instead of now, in today's money.
    costOfWaiting: Array.from({ length: plan.start }, (_, m) => {
      const early = benefit[plan.start + Math.min(m, life - 1)] * averageLuck - monthlyCosts(growth);
      return early * discount[m];
    }).reduce((total, value) => total + value, 0),
  };
}
