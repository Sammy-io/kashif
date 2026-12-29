import assert from 'node:assert/strict';
import test from 'node:test';
import { createAmmanBakery } from '../demo/amman-bakery.js';
import { createPitchBakery } from '../demo/pitch-bakery.js';
import { toForecastInput } from '../screens/try-decision/forecast-input.js';
import * as afford from './affordability.js';
import { buildCandidates, assumptionRanges, plansFor } from './candidates.js';
import { costGroupOf } from './cost-groups.js';
import { analyseDecision } from './decision-insights.js';
import { FuturesInputError } from './futures-input.js';
import { measurePlan, simulateFutures } from './futures.js';
import { planMetrics } from './plan-metrics.js';
import { employmentCost } from './payments.js';
import { reverseStress } from './reverse-stress.js';
import { explainRisk, sampleShapley } from './risk-drivers.js';
import { recommendPlan, verifyBorderline } from './robust-optimizer.js';
import { largestAcceptable, searchThreshold } from './threshold.js';

const stage = toForecastInput(createPitchBakery('en'));
const oldDemo = toForecastInput(createAmmanBakery('en'));
const price = 4_500_000;
const LIMIT = 0.10;
const futures = simulateFutures(stage);
const oldFutures = simulateFutures(oldDemo);
const today = { price, start: 0, payments: 1 };
const today4 = { price, start: 0, payments: 4 };
const march4 = { price, start: 2, payments: 4 };
const purchase = { price };
const ranges = assumptionRanges(futures, plansFor(futures, purchase));
const candidates = buildCandidates(futures, purchase, { ranges });
const near = (actual, expected, within) => assert.ok(Math.abs(actual - expected) <= within, `${actual} is not near ${expected}`);
const withStart = extra => ({ ...stage, startingBalance: stage.startingBalance + extra });

// Affordability
test('the maximum purchase is exact: it fits, and one fils more does not', () => {
  for (const plan of [today, today4, march4, { ...today4, fee: 0.08 }, { ...today4, downPayment: 0.25, payments: 3, setupCost: 50_000 }, { ...today4, yearlyRate: 0.12 }]) {
    const { maximumAffordableAmount: most, verified, riskAtMaximum } = afford.findMaximumPurchase(futures, { plan, riskLimit: LIMIT });
    assert.ok(verified);
    assert.ok(measurePlan(futures, { ...plan, price: most }).risk <= LIMIT);
    assert.ok(measurePlan(futures, { ...plan, price: most + 1000 }).risk > LIMIT);
    near(measurePlan(futures, { ...plan, price: most }).risk, riskAtMaximum, 0.0005);
  }
});

test('it reports the request, the gap and the extra cash, and that cash really is enough', () => {
  const result = afford.findMaximumPurchase(futures, { plan: today4, requestedAmount: price, riskLimit: LIMIT });
  assert.equal(result.status, 'partly-affordable');
  assert.equal(result.difference, result.maximumAffordableAmount - price);
  assert.equal(result.estimatedRisk, measurePlan(futures, today4).risk);
  assert.equal(result.baselineRisk, measurePlan(futures, null).risk);
  assert.equal(result.bindingConstraint.type, 'safety-limit');
  assert.ok(measurePlan(simulateFutures(withStart(result.additionalReserveRequired + 10)), today4).risk <= LIMIT);
  assert.ok(measurePlan(simulateFutures(withStart(result.additionalReserveRequired - 2000)), today4).risk > LIMIT);
  const { low, high } = result.uncertaintyRange.sampling;
  assert.ok(low < result.maximumAffordableAmount && high > result.maximumAffordableAmount);
});

test('more risk accepted never means less money, and more payments never less than one', () => {
  const most = (riskLimit, plan = today4) => afford.findMaximumPurchase(futures, { plan, riskLimit }).maximumAffordableAmount;
  const steps = [0.02, 0.05, 0.1, 0.2, 0.4].map(limit => most(limit));
  assert.deepEqual(steps, [...steps].sort((a, b) => a - b));
  assert.ok(most(LIMIT, today4) >= most(LIMIT, today));
});

test('salary, installment, bill and customer credit limits hold at the edge', () => {
  const salary = afford.findMaximumSalary(futures, { riskLimit: LIMIT });
  const wage = amount => simulateFutures({ ...stage, checks: [...stage.checks, ...futures.calendar.months.map(month => ({ id: `w${month}`, counterparty: 'w', direction: 'out', amount: employmentCost(amount), date: `${month}-05` }))] });
  assert.ok(measurePlan(wage(salary.maximumAffordableAmount), null).risk <= LIMIT);
  assert.ok(measurePlan(wage(salary.maximumAffordableAmount + 1000), null).risk > LIMIT);

  const installment = afford.findMaximumInstallment(futures, { payments: 4, riskLimit: LIMIT }).maximumAffordableAmount;
  near(installment * 4, afford.findMaximumPurchase(futures, { plan: today4, riskLimit: LIMIT }).maximumAffordableAmount, 4);
  const bill = afford.findMaximumRecurringExpense(futures, { riskLimit: LIMIT }).maximumAffordableAmount;
  assert.ok(bill < installment);
  const credit = days => afford.findMaximumCustomerCredit(futures, { daysToPay: days, riskLimit: LIMIT });
  assert.ok(credit(30).verified && credit(30).maximumAffordableAmount >= credit(90).maximumAffordableAmount);
});

test('a shop already at risk can afford nothing, and is told the cash it needs', () => {
  const poor = simulateFutures({ ...stage, startingBalance: 3_000_000 });
  const result = afford.findMaximumPurchase(poor, { plan: today, requestedAmount: price, riskLimit: LIMIT });
  assert.equal(result.status, 'already-at-risk');
  assert.equal(result.maximumAffordableAmount, 0);
  assert.ok(result.additionalReserveRequired > price);
  assert.equal(afford.findMinimumReserve(futures, null, LIMIT), 0);
});

test('offer limits, loans that outlive the forecast and wrong requests are handled', () => {
  assert.equal(afford.findMaximumPurchase(futures, { plan: { ...today, maxPrice: 500_000 } }).bindingConstraint.type, 'offer-limit');
  assert.equal(afford.findMaximumPurchase(futures, { plan: { price, start: 0, payments: 12 } }).status, 'incomplete-horizon');
  assert.throws(() => afford.findMaximumPurchase(futures, { plan: today, requestedAmount: 1.5 }), FuturesInputError);
  assert.throws(() => afford.findMaximumPurchase(futures, { plan: today, riskLimit: 1 }), FuturesInputError);
});

// Search
test('the money search converges to a whole step, and says when nothing or everything fits', () => {
  const sorted = Float64Array.from([1.0005, 2, 3, 4]);
  assert.deepEqual(largestAcceptable(sorted, 0), { value: 1, steps: 1000, capped: false });
  assert.equal(largestAcceptable(sorted, 1).value, 2);
  assert.equal(largestAcceptable(sorted, 4, { cap: 50 }).capped, true);
  assert.equal(largestAcceptable(Float64Array.from([-Infinity, 5]), 0), null);
});

test('it uses binary search when risk only rises, and scans for the first break when it does not', () => {
  const run = (risk, high = 100) => searchThreshold(x => ({ failed: risk(x) * 1000, runs: 1000 }), { high, precision: 0.1, maxEvaluations: 200, isAcceptable: r => r.failed / r.runs <= LIMIT });
  const rising = run(x => x / 100);
  assert.deepEqual([rising.status, rising.method, rising.converged], ['found', 'binary', true]);
  near(rising.value, 10, 0.11);
  assert.ok(rising.evaluations < 25);
  // Dangerous between 30 and 40, calm again after that, dangerous from 80.
  const bumpy = run(x => (x > 30 && x < 40) || x > 80 ? 0.5 : 0.01);
  assert.equal(bumpy.method, 'scan');
  near(bumpy.value, 30, 0.2);
  assert.equal(run(() => 0.02).status, 'not-reached');
  assert.equal(run(() => 0.5).status, 'already-over');
});

// Breaking points
test('each breaking point holds just before it and fails just after it', () => {
  const { results, status } = reverseStress(futures, march4, LIMIT);
  assert.equal(status, 'inside-limit');
  const at = id => results.find(result => result.id === id).value;
  const risk = options => measurePlan(simulateFutures(stage, options), march4).risk;
  const tests = {
    'revenue-decrease': [x => ({ salesFactor: 1 - x }), 0.001], 'expense-increase': [x => ({ costFactors: { all: 1 + x } }), 0.001],
    'supplier-increase': [x => ({ costFactors: { supplier: 1 + x } }), 0.001], 'payment-delay': [x => ({ extraCheckDelay: Math.round(x) }), 1],
    'check-failure': [x => ({ checkRisk: { late: 0.15, returned: x } }), 0.001],
  };
  for (const [id, [options, step]] of Object.entries(tests)) {
    assert.ok(risk(options(at(id))) <= LIMIT + 0.0003, `${id} fails too early`);
    assert.ok(risk(options(at(id) + step)) > LIMIT - 0.0003, `${id} stops too early`);
  }
  assert.ok(results.every(result => result.verified && result.range.low <= result.value && result.range.high >= result.value));
});

test('a stronger shop has more room, a shop at risk has none, and no checks means no check risk', () => {
  const room = plan => reverseStress(futures, plan, LIMIT).results[0].value;
  assert.ok(room(null) > room(march4));
  const broken = reverseStress(futures, today4, LIMIT);
  assert.equal(broken.status, 'already-at-risk');
  assert.ok(broken.minimumReserve > 0 && broken.results.every(result => result.status === 'already-at-risk'));
  const cashOnly = simulateFutures({ startingBalance: 90_000_000, safetyLimit: 0, firstMonth: '2027-01', regularItems: [{ name: 'Rent', direction: 'out', amount: 1_000_000, frequency: 'monthly', day: 1 }], checks: [] }, { runs: 200 });
  const byId = Object.fromEntries(reverseStress(cashOnly, null, LIMIT).results.map(result => [result.id, result.status]));
  assert.deepEqual([byId['revenue-decrease'], byId['payment-delay'], byId['expense-increase']], ['not-reached', 'not-reached', 'not-reached']);
});

// Metrics
test('plan metrics match a case worked out by hand', () => {
  // Six days, limit 5. Cash: 10, 4, 3, 6, 2, 8. Lowest 2, gap 3, three days below, back after two days, fall of 8.
  const small = { cash: Float32Array.from([10, 4, 3, 6, 2, 8]), runs: 1, dayCount: 6, safetyLimit: 5, calendar: { dates: ['a', 'b', 'c', 'd', 'e', 'f'], months: [], monthStart: [] } };
  const m = planMetrics(small, null);
  assert.deepEqual([m.expectedShortfall, m.cvarShortfall, m.daysBelow, m.recoveryDays, m.drawdown.typical, m.notRecovered], [3, 3, 3, 2, 8, 0]);
});

// Recommendation
test('no profile ever recommends a plan outside its own rule', () => {
  for (const profile of ['conservative', 'balanced', 'growth']) {
    for (const [set, list, itsRanges] of [[futures, candidates, ranges], [oldFutures, undefined, null]]) {
      const { recommended, status } = recommendPlan(set, purchase, { profile, riskLimit: LIMIT, candidates: list, ranges: itsRanges });
      if (!recommended) { assert.ok(!['recommended', 'conditional'].includes(status)); continue; }
      assert.ok(recommended.risk <= LIMIT && recommended.fullyChecked);
      if (profile === 'conservative') assert.ok(recommended.assumptionRange.high <= LIMIT);
    }
  }
});

test('the stage bakery: careful says no, balanced and growth say yes with a warning', () => {
  const ask = profile => recommendPlan(futures, purchase, { profile, riskLimit: LIMIT, candidates, ranges });
  assert.deepEqual([ask('conservative').status, ask('conservative').recommended], ['no-feasible-plan', null]);
  assert.equal(ask('balanced').status, 'conditional');
  assert.equal(ask('growth').status, 'conditional');
  assert.deepEqual([ask('growth').recommended.plan.start, ask('growth').recommended.plan.payments], [2, 4]);
});

test('a clean "recommended" does not depend on which assumptions happened to be drawn', () => {
  // 400 sets of assumptions put the unlucky end of the safest plan near 12.5%, so careful must say no.
  for (const seed of [1, 2, 3, 4, 5]) {
    const few = assumptionRanges(futures, plansFor(futures, purchase), undefined, { draws: 30, runs: 500, seed });
    assert.equal(recommendPlan(futures, purchase, { profile: 'conservative', riskLimit: LIMIT, ranges: few }).status, 'no-feasible-plan', `seed ${seed}`);
  }
  // A shop with plenty of cash still gets a clean yes, so careful is not simply always no.
  const rich = simulateFutures(withStart(8_000_000));
  const itsRanges = assumptionRanges(rich, plansFor(rich, purchase), undefined, { draws: 30, runs: 500 });
  assert.equal(recommendPlan(rich, purchase, { profile: 'conservative', riskLimit: LIMIT, ranges: itsRanges }).status, 'recommended');
});

test('nothing safe means no advice, even though a least risky plan exists', () => {
  const result = recommendPlan(oldFutures, purchase, { riskLimit: LIMIT });
  assert.equal(result.status, 'no-feasible-plan');
  assert.equal(result.recommended, null);
  assert.ok(result.leastRisky.risk > LIMIT);
  const poor = simulateFutures({ ...stage, startingBalance: 1_000_000 });
  assert.equal(recommendPlan(poor, purchase, { riskLimit: LIMIT }).status, 'already-at-risk');
  assert.equal(recommendPlan(futures, { price, offers: [{ payments: 24 }] }, { riskLimit: LIMIT }).status, 'incomplete-horizon');
});

test('a borderline count gets fresh futures, and a hard limit removes plans', () => {
  const edge = afford.findMaximumPurchase(futures, { plan: march4, riskLimit: LIMIT }).maximumAffordableAmount;
  const [candidate] = buildCandidates(futures, { price: edge, offers: [{ payments: 4 }] }).filter(({ plan }) => plan.start === 2);
  const checked = verifyBorderline(futures, candidate, LIMIT);
  assert.ok(checked.batches > 0 && checked.runs === futures.runs * (checked.batches + 1));
  const clear = verifyBorderline(futures, candidates.find(({ plan }) => plan.start === 0 && plan.payments === 1), LIMIT);
  assert.deepEqual([clear.batches, clear.decided], [0, true]);
  assert.equal(recommendPlan(futures, purchase, { riskLimit: LIMIT, candidates, ranges, hardLimits: { maxRanOut: 0 } }).recommended, null);
  assert.throws(() => recommendPlan(futures, purchase, { profile: 'brave' }), FuturesInputError);
});

// Drivers
test('removing a worry is measured on the same futures, and matches a direct count', () => {
  const { baselineRisk, rankedDrivers, primaryRiskDriver } = explainRisk(futures, today4, { shapleyRuns: 500 });
  assert.equal(baselineRisk, measurePlan(futures, today4).risk);
  const late = rankedDrivers.find(({ id }) => id === 'late-checks');
  const without = measurePlan(simulateFutures(stage, { checkRisk: { late: 0, returned: 0.03 } }), today4).risk;
  near(late.impactPercentagePoints, (baselineRisk - without) * 100, 1e-9);
  assert.ok(late.range.low < late.impactPercentagePoints && late.range.high > late.impactPercentagePoints);
  assert.equal(primaryRiskDriver, 'customer-concentration');
  assert.equal(rankedDrivers.find(({ id }) => id === 'customer-concentration').customer, 'Supermarket');
  const sizes = rankedDrivers.map(driver => Math.abs(driver.impactPercentagePoints));
  assert.deepEqual(sizes, [...sizes].sort((a, b) => b - a));
  assert.ok(!rankedDrivers.some(({ id }) => id === 'season' || id === 'financing-costs'));
});

test('Shapley contributions add up exactly to the risk they explain', () => {
  const { rankedDrivers, attributionUncertainty: a } = explainRisk(futures, today4, { shapleyRuns: 500 });
  const total = rankedDrivers.reduce((sum, { contribution }) => sum + (contribution ?? 0), 0);
  near(total, (a.riskExplained - a.riskWithoutWorries) * 100, 1e-9);
  assert.equal(a.method, 'exact');
});

test('sampled Shapley agrees with the known answer, and shares a joint effect equally', () => {
  // a adds 1, b adds 2, and a with c adds 4 more: a gets 3, b gets 2, c gets 2, d gets 0.
  const value = mask => (mask & 1 ? 1 : 0) + (mask & 2 ? 2 : 0) + ((mask & 5) === 5 ? 4 : 0);
  const { byDriver, standardError } = sampleShapley(['a', 'b', 'c', 'd'], value, 4000, 1);
  near(byDriver.a, 3, 0.15);
  near(byDriver.b, 2, 1e-9);
  near(byDriver.c, 2, 0.15);
  assert.equal(byDriver.d, 0);
  assert.ok(standardError.a > 0 && standardError.b < 1e-6);
});

test('cost names are recognised in both languages', () => {
  assert.deepEqual(['Rent', 'الإيجار', 'الرواتب مع الضمان الاجتماعي', 'الكهربا والغاز', 'مورّد الطحين', 'Something'].map(name => costGroupOf({ name })), ['rent', 'rent', 'salaries', 'utilities', 'supplier', 'other']);
});

// Everything together
test('the full analysis is repeatable, complete and quick enough', () => {
  const run = () => JSON.stringify([...analyseDecision(simulateFutures(stage), { chosen: march4, purchase, rangeSettings: { draws: 10, runs: 300 } })].map(([part, result]) => [part, part === 'ranges' ? result.chosen : result]));
  const started = performance.now();
  const first = run();
  assert.ok(performance.now() - started < 30_000);
  assert.equal(run(), first);
  assert.deepEqual([...new Set(JSON.parse(first).map(([part]) => part))], ['affordability', 'returns', 'ranges', 'recommendation', 'alternatives', 'stress', 'drivers']);
});
