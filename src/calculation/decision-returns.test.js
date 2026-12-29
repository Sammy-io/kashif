import assert from 'node:assert/strict';
import test from 'node:test';
import { createAmmanBakery } from '../demo/amman-bakery.js';
import { createPitchBakery } from '../demo/pitch-bakery.js';
import { toForecastInput } from '../screens/try-decision/forecast-input.js';
import { buildCandidates, assumptionRanges, plansFor } from './candidates.js';
import { measurePlan, simulateFutures } from './futures.js';
import { futuresWithGrowth, growthLuck, investmentReturns } from './investment-returns.js';
import { OBJECTIVES, balancedScore, compareAlternatives, dominates, paretoFrontier } from './pareto-optimizer.js';
import { planStatus } from './robust-optimizer.js';

const stage = toForecastInput(createPitchBakery('en'));
const oldDemo = toForecastInput(createAmmanBakery('en'));
const price = 4_500_000;
const LIMIT = 0.10;
const futures = simulateFutures(stage);
const oldFutures = simulateFutures(oldDemo);
const purchase = { price };
const ranges = assumptionRanges(futures, plansFor(futures, purchase));
const candidates = buildCandidates(futures, purchase, { ranges });
const near = (actual, expected, within) => assert.ok(Math.abs(actual - expected) <= within, `${actual} is not near ${expected}`);
const withStart = extra => ({ ...stage, startingBalance: stage.startingBalance + extra });

// Returns
const machine = { price: 12_000_000, start: 0, payments: 1 };
const sure = { monthlySavings: 1_000_000, usefulLifeMonths: 24 };

test('ROI, payback and NPV match the textbook', () => {
  const plain = investmentReturns(machine, sure, { runs: 10 });
  assert.deepEqual([plain.expectedProfit, plain.roi, plain.paybackMonths, plain.npv].map(value => Math.round(value * 1e6) / 1e6), [12_000, 1, 12, 12_000]);
  const discounted = investmentReturns(machine, { ...sure, yearlyDiscountRate: 0.12 }, { runs: 10 });
  const rate = 1.12 ** (1 / 12) - 1;
  const annuity = 1000 * (1 - (1 + rate) ** -24) / rate * (1 + rate);
  near(discounted.npv, annuity - 12_000, 1e-6);
  assert.ok(discounted.discountedPaybackMonths > 12);
});

test('margin, running costs, residual value and break-even are counted once', () => {
  const growth = { extraMonthlyRevenue: 2_000_000, grossMargin: 0.5, variableCostRate: 0.1, maintenanceMonthly: 100_000, extraMonthlyCosts: 100_000, installationCost: 600_000, residualValue: 1_000_000, usefulLifeMonths: 24, pricePerUnit: 500 };
  const result = investmentReturns(machine, growth, { runs: 10 });
  near(result.expectedProfit, 24 * (2000 * 0.4 - 200) + 1000 - 12_600, 1e-6);
  const even = investmentReturns(machine, { ...growth, extraMonthlyRevenue: Math.round(result.breakEvenMonthlyRevenue * 1000) }, { runs: 10 });
  near(even.expectedProfit, 0, 0.05);
  near(result.breakEvenUnitsPerMonth, result.breakEvenMonthlyRevenue / 0.5, 1e-9);
  near(result.netCashByMonth.reduce((sum, value) => sum + value, 0), result.expectedProfit, 1e-6);
});

test('interest is a cost once, and the price is not charged twice', () => {
  const loan = investmentReturns({ ...machine, payments: 12, yearlyRate: 0.12, graceMonths: 1 }, sure, { runs: 10 });
  near(loan.financingCost, 888.488 * 1.2 * 12 - 12_000, 0.05);
  near(loan.expectedProfit, 24_000 - 12_000 - loan.financingCost, 1e-6);
});

test('a purchase that never earns its price says so, and no benefit is never invented', () => {
  const bad = investmentReturns(machine, { monthlySavings: 100_000, usefulLifeMonths: 24 }, { runs: 10 });
  assert.deepEqual([bad.status, bad.paybackMonths, bad.chanceToRecover], ['loses-money', null, 0]);
  assert.equal(investmentReturns(machine, {}, { runs: 10 }).status, 'no-growth-information');
  assert.throws(() => investmentReturns(machine, { grossMargin: 40 }), /growth.grossMargin/);
});

test('uncertain growth keeps its average, underperformance lowers it, and waiting has a price', () => {
  const average = growth => growthLuck(growth, 20_000).reduce((sum, value) => sum + value, 0) / 20_000;
  near(average({ benefitSwing: 0.4 }), 1, 0.01);
  near(average({ benefitSwing: 0.4, underperformChance: 0.2, underperformShare: 0.5 }), 0.9, 0.01);
  const wait = start => investmentReturns({ ...machine, start }, sure, { runs: 10 }).costOfWaiting;
  assert.equal(wait(0), 0);
  near(wait(3), 3000, 1e-6);
});

test('benefits enter the same futures after the delay, and never change the shop’s own luck', () => {
  const growth = { extraMonthlyRevenue: 900_000, startDelayDays: 30, installationCost: 200_000 };
  const changed = futuresWithGrowth(futures, growth, 1);
  const difference = date => changed.cash[futures.calendar.dates.indexOf(date)] - futures.cash[futures.calendar.dates.indexOf(date)];
  near(difference('2027-01-31'), 0, 1e-6);
  near(difference('2027-02-20'), -200, 0.01);
  near(difference('2027-04-01'), -200 + 30 * 30, 0.01);
  assert.equal(futuresWithGrowth(futures, growth, 1), changed);
  assert.equal(futuresWithGrowth(futures, undefined, 1), futures);
});

// Alternatives
test('dominance needs equal or better everywhere and better somewhere', () => {
  const objectives = [{ id: 'x', group: 'g', want: 'less', read: c => c.x }, { id: 'y', group: 'h', want: 'more', read: c => c.y }];
  assert.ok(dominates({ x: 1, y: 2 }, { x: 2, y: 2 }, objectives));
  assert.ok(!dominates({ x: 1, y: 2 }, { x: 1, y: 2 }, objectives));
  assert.ok(!dominates({ x: 1, y: 1 }, { x: 2, y: 2 }, objectives));
  const points = [{ x: 1, y: 1 }, { x: 2, y: 2 }, { x: 3, y: 1 }, { x: 2, y: 1 }];
  const { frontier, dominated } = paretoFrontier(points, objectives);
  assert.deepEqual(frontier, points.slice(0, 2));
  assert.equal(dominated.length, 2);
  assert.equal(balancedScore({ x: 1, y: 2 }, [{ x: 1, y: 2 }, { x: 3, y: 1 }], objectives, { g: 1, h: 1 }), 0);
});

test('every named choice is acceptable, on or beaten by the frontier, and explained', () => {
  const result = compareAlternatives(futures, candidates, { riskLimit: LIMIT });
  for (const name of ['safest', 'cheapest', 'earliest', 'balanced', 'withoutFinancing']) {
    assert.ok(result[name].risk <= LIMIT && result[name].fullyChecked, name);
    assert.ok(result.tradeoffs[name]);
  }
  assert.equal(result.safest.risk, Math.min(...result.paretoFrontier.map(({ risk }) => risk)));
  assert.equal(result.earliest.plan.start, Math.min(...result.paretoFrontier.map(({ plan }) => plan.start)));
  for (const a of result.paretoFrontier) for (const b of result.paretoFrontier) assert.ok(!dominates(a, b, OBJECTIVES.slice(0, 7)));
  assert.equal(result.highestReturn, null);
  const { withReserve } = result;
  assert.ok(withReserve.risk > LIMIT);
  assert.ok(measurePlan(simulateFutures(withStart(withReserve.reserve + 10)), withReserve.plan).risk <= LIMIT);
});

test('with nothing acceptable there is no frontier and no forced choice', () => {
  const list = buildCandidates(oldFutures, purchase);
  const result = compareAlternatives(oldFutures, list, { riskLimit: LIMIT });
  assert.equal(result.status, 'no-feasible-plan');
  assert.equal(result.paretoFrontier.length, 0);
  for (const name of ['safest', 'cheapest', 'earliest', 'balanced', 'withoutFinancing']) assert.equal(result[name], null);
  assert.ok(list.filter(c => c.fullyChecked).every(c => planStatus(c, LIMIT) === 'exceeds-risk-limit'));
});
