import { CHECK_RISK, SWINGS, paidSoFar, simulateFutures } from './futures.js';
import { costGroupOf, checkGroupOf } from './cost-groups.js';
import { futuresWithGrowth } from './investment-returns.js';
import { randomSource } from './random.js';

// Explains a risk by changing one thing at a time and counting again with the same dice.
//
// Two kinds of test, never mixed up:
//   removed   the worry is taken away completely (what if checks were never late?)
//   step      a real cost or cushion is moved by the same 10% (what if rent were 10% lower?)
// Tests overlap, so their effects do not add up to 100%, and are never shown as shares.
// The Shapley contributions do add up: together they explain the risk that uncertainty and the purchase create.

const STEP = 0.10;
const Z95 = 1.96;

function failures(futures, plan) {
  const { cash, runs, dayCount, safetyLimit } = futures;
  const paid = paidSoFar(futures, plan);
  const failed = new Uint8Array(runs);
  for (let run = 0; run < runs; run++) {
    for (let d = 0, i = run * dayCount; d < dayCount; d++, i++) {
      if (cash[i] - paid[d] < safetyLimit - 1e-3) { failed[run] = 1; break; }
    }
  }
  return failed;
}
const share = flags => flags.reduce((sum, value) => sum + value, 0) / flags.length;

// Both counts come from the same futures, so only the futures that changed side matter.
function pairedDifference(before, after) {
  const n = before.length;
  let sum = 0;
  let squares = 0;
  for (let i = 0; i < n; i++) { const change = before[i] - after[i]; sum += change; squares += change * change; }
  const mean = sum / n;
  const error = Math.sqrt(Math.max(0, squares / n - mean * mean) / n);
  return { mean, low: mean - Z95 * error, high: mean + Z95 * error };
}

function largestCustomer(business, months) {
  const totals = new Map();
  for (const check of business.checks ?? []) {
    if (check.direction === 'in' && months.includes(check.date.slice(0, 7))) totals.set(check.counterparty, (totals.get(check.counterparty) ?? 0) + check.amount);
  }
  const [top] = [...totals].sort((a, b) => b[1] - a[1]);
  return top ? { name: top[0], amount: top[1] } : null;
}

const ACTIONS = {
  'revenue-volatility': 'steadier-sales', 'monthly-revenue': 'plan-for-slow-month', 'late-checks': 'collect-earlier',
  'returned-checks': 'verify-customers', 'customer-concentration': 'spread-customers', salaries: 'review-hours', rent: 'renegotiate-rent',
  supplier: 'ask-supplier-terms', utilities: 'cut-utilities', purchase: 'change-payment-plan', 'financing-costs': 'cheaper-financing',
  season: 'prepare-for-season', 'unexpected-expense': 'keep-emergency-cash', 'starting-cash': 'add-cash',
};

/**
 * plan null explains the shop without a purchase. shapleyRuns: futures per combination.
 * With up to 6 worries every combination is tried. With more, random orders are sampled.
 */
export function explainRisk(shop, plan, { riskLimit = 0.10, shapleyRuns = 2000, permutations = 40, seed = 5, growth } = {}) {
  const earning = set => (plan ? futuresWithGrowth(set, growth, plan.start) : set);
  const futures = earning(shop);
  const { business, options } = futures.source;
  const swing = options.swing ?? SWINGS.normal;
  const checkRisk = options.checkRisk ?? CHECK_RISK;
  const factors = options.costFactors ?? {};
  const again = (changes, more = {}) => earning(simulateFutures({ ...business, ...more }, { ...options, runs: futures.runs, ...changes }));
  const before = failures(futures, plan);
  const baselineRisk = share(before);
  const customer = largestCustomer(business, futures.calendar.months);
  const outgoing = [...(business.regularItems ?? []).filter(item => item.direction === 'out').map(costGroupOf),
    ...(business.checks ?? []).filter(check => check.direction === 'out').map(checkGroupOf)];
  const cheaper = group => () => failures(again({ costFactors: { ...factors, [group]: (factors[group] ?? factors.all ?? 1) * (1 - STEP) } }), plan);
  const monthlyBills = (business.regularItems ?? []).filter(item => item.direction === 'out').reduce((sum, item) => sum + item.amount * (item.frequency === 'daily' ? 30 : 1), 0) +
    (business.checks ?? []).filter(check => check.direction === 'out').reduce((sum, check) => sum + check.amount, 0) / futures.calendar.months.length;
  const surprise = Math.round(monthlyBills * STEP);
  const hasFinancing = plan && ((plan.fee ?? 0) > 0 || (plan.yearlyRate ?? 0) > 0 || (plan.setupCost ?? 0) > 0);
  const hasSeason = Boolean(options.season?.weekday || options.season?.periods?.length);
  const hasChecks = customer !== null;

  // [id, kind, applies, count again, extra facts]
  const tests = [
    ['revenue-volatility', 'removed', swing.day > 0, () => failures(again({ swing: { ...swing, day: 0 } }), plan)],
    ['monthly-revenue', 'removed', swing.month > 0 || swing.level > 0, () => failures(again({ swing: { ...swing, month: 0, level: 0 } }), plan)],
    ['late-checks', 'removed', hasChecks && checkRisk.late > 0, () => failures(again({ checkRisk: { ...checkRisk, late: 0 }, overdueRisk: checkRisk }), plan)],
    ['returned-checks', 'removed', hasChecks && checkRisk.returned > 0, () => failures(again({ checkRisk: { ...checkRisk, returned: 0 } }), plan)],
    ['customer-concentration', 'removed', hasChecks, () => failures(again({ reliableCustomers: [...(options.reliableCustomers ?? []), customer.name] }), plan), { customer: customer?.name }],
    ['season', 'removed', hasSeason, () => failures(again({ season: undefined }), plan)],
    ['purchase', 'removed', plan !== null, () => failures(shop, null), { isDecision: true }],
    ['financing-costs', 'removed', hasFinancing, () => failures(futures, { ...plan, fee: 0, yearlyRate: 0, setupCost: 0 })],
    ...['salaries', 'rent', 'supplier', 'utilities'].map(group => [group, 'step', outgoing.includes(group), cheaper(group)]),
    ['unexpected-expense', 'step', surprise > 0, () => failures({ ...futures, safetyLimit: futures.safetyLimit + surprise / 1000 }, plan), { amount: surprise, adverse: true }],
    ['starting-cash', 'step', business.startingBalance > 0, () => failures(again({}, { startingBalance: Math.round(business.startingBalance * (1 + STEP)) }), plan), { amount: Math.round(business.startingBalance * STEP) }],
  ].filter(([, , applies]) => applies);

  const shapley = shapleyContributions({ business, options, plan, earning, swing, checkRisk, hasSeason, hasChecks, shapleyRuns, permutations, seed });
  const rankedDrivers = tests.map(([id, kind, , count, facts = {}]) => {
    // An adverse test adds a problem, so its effect is measured the other way round.
    const { mean, low, high } = facts.adverse ? pairedDifference(count(), before) : pairedDifference(before, count());
    const clear = low > 0 || high < 0;
    const size = Math.abs(mean);
    return {
      id, kind, impactPercentagePoints: mean * 100, range: { low: low * 100, high: high * 100 },
      contribution: shapley.byDriver[id] === undefined ? null : shapley.byDriver[id] * 100,
      // Compared with what the owner accepts: more than the whole limit is high, more than a quarter is medium.
      severity: !clear ? 'none' : size >= riskLimit ? 'high' : size >= riskLimit / 4 ? 'medium' : 'low',
      direction: !clear ? 'no-clear-effect' : mean > 0 ? 'raises-risk' : 'lowers-risk',
      suggestedAction: clear && mean > 0 ? ACTIONS[id] : null, ...facts,
    };
  }).sort((a, b) => Math.abs(b.impactPercentagePoints) - Math.abs(a.impactPercentagePoints));

  // Pairs that hurt more (or less) together than the two effects added up.
  const pairs = shapley.pairs.map(({ a, b, value }) => ({ drivers: [a, b], percentagePoints: value * 100 }))
    .sort((x, y) => Math.abs(y.percentagePoints) - Math.abs(x.percentagePoints)).slice(0, 3);
  return {
    baselineRisk, rankedDrivers,
    // The purchase is the question, not the cause, so the main driver is looked for among the rest.
    primaryRiskDriver: rankedDrivers.find(driver => !driver.isDecision && !driver.adverse && driver.direction === 'raises-risk')?.id ?? null,
    interactionEffects: pairs,
    attributionUncertainty: { method: shapley.method, combinations: shapley.combinations, standardError: shapley.standardError, riskWithoutWorries: shapley.start, riskExplained: shapley.end },
  };
}

function shapleyContributions({ business, options, plan, earning, swing, checkRisk, hasSeason, hasChecks, shapleyRuns, permutations, seed }) {
  const players = [
    swing.day > 0 && 'revenue-volatility', (swing.month > 0 || swing.level > 0) && 'monthly-revenue',
    hasChecks && checkRisk.late > 0 && 'late-checks', hasChecks && checkRisk.returned > 0 && 'returned-checks',
    hasSeason && 'season', plan && 'purchase',
  ].filter(Boolean);
  const worlds = new Map();
  const values = new Map();
  const valueOf = mask => {
    if (values.has(mask)) return values.get(mask);
    const on = id => { const i = players.indexOf(id); return i >= 0 && (mask & (1 << i)) !== 0; };
    const luck = players.reduce((bits, id, i) => (id !== 'purchase' && mask & (1 << i) ? bits | (1 << i) : bits), 0);
    if (!worlds.has(luck)) {
      worlds.set(luck, simulateFutures(business, {
        ...options, runs: shapleyRuns,
        swing: { ...swing, day: on('revenue-volatility') ? swing.day : 0, ...(on('monthly-revenue') ? {} : { month: 0, level: 0 }) },
        checkRisk: { late: on('late-checks') ? checkRisk.late : 0, returned: on('returned-checks') ? checkRisk.returned : 0 },
        // A check that is already overdue stays doubtful until non-payment itself is taken away.
        overdueRisk: { late: checkRisk.late, returned: on('returned-checks') ? checkRisk.returned : 0 },
        season: on('season') ? options.season : undefined,
      }));
    }
    const value = share(on('purchase') ? failures(earning(worlds.get(luck)), plan) : failures(worlds.get(luck), null));
    values.set(mask, value);
    return value;
  };
  const n = players.length;
  const all = (1 << n) - 1;
  const byDriver = Object.fromEntries(players.map(id => [id, 0]));
  let standardError = null;
  const exact = n <= 6;
  if (exact) {
    const factorial = [1];
    for (let i = 1; i <= n; i++) factorial.push(factorial[i - 1] * i);
    players.forEach((id, i) => {
      for (let mask = 0; mask <= all; mask++) {
        if (mask & (1 << i)) continue;
        const size = mask.toString(2).replaceAll('0', '').length;
        byDriver[id] += (factorial[size] * factorial[n - size - 1] / factorial[n]) * (valueOf(mask | (1 << i)) - valueOf(mask));
      }
    });
  } else ({ standardError } = sampleShapley(players, valueOf, permutations, seed, byDriver));
  const pairs = [];
  for (let i = 0; i < n; i++) for (let k = i + 1; k < n; k++) {
    pairs.push({ a: players[i], b: players[k], value: valueOf(all) - valueOf(all & ~(1 << i)) - valueOf(all & ~(1 << k)) + valueOf(all & ~(1 << i) & ~(1 << k)) });
  }
  return { byDriver, pairs, start: valueOf(0), end: valueOf(all), method: exact ? 'exact' : 'sampled', combinations: values.size, standardError };
}

/** Shapley values from random orders. Each order adds the worries one by one and credits each with the change. */
export function sampleShapley(players, valueOf, permutations, seed, into = Object.fromEntries(players.map(id => [id, 0]))) {
  const random = randomSource(seed);
  const squares = players.map(() => 0);
  for (let p = 0; p < permutations; p++) {
    const order = players.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) { const k = Math.floor(random.uniform() * (i + 1)); [order[i], order[k]] = [order[k], order[i]]; }
    let mask = 0;
    let last = valueOf(0);
    for (const i of order) {
      mask |= 1 << i;
      const next = valueOf(mask);
      into[players[i]] += (next - last) / permutations;
      squares[i] += (next - last) ** 2 / permutations;
      last = next;
    }
  }
  const standardError = Object.fromEntries(players.map((id, i) => [id, Math.sqrt(Math.max(0, squares[i] - into[id] ** 2) / permutations)]));
  return { byDriver: into, standardError };
}
