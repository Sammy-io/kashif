import assert from 'node:assert/strict';
import test from 'node:test';
import { createPitchBakery } from '../demo/pitch-bakery.js';
import { toForecastInput } from '../screens/try-decision/forecast-input.js';
import { backtestShop, reportCard } from './backtest.js';
import { GROWTH_GUESSES, calibrateGrowth } from './calibrate-growth.js';
import { assumptionRanges, buildCandidates, plansFor } from './candidates.js';
import { NO_CHECK_RISK, SWINGS, findBestPlan, measurePlan, simulateFutures } from './futures.js';
import { repeatMonthlyChecks } from './longer-forecast.js';
import { arrivalDay, neverComes, overdueChecks } from './overdue-checks.js';
import { compareAlternatives } from './pareto-optimizer.js';
import { randomSource } from './random.js';
import { reverseStress } from './reverse-stress.js';
import { explainRisk } from './risk-drivers.js';
import { recommendPlan } from './robust-optimizer.js';
import { learnFromHistory } from './shop-history.js';

const bakery = toForecastInput(createPitchBakery('en'));
const price = 4_500_000;
const near = (actual, expected, within) => assert.ok(Math.abs(actual - expected) <= within, `${actual} is not near ${expected}`);
const days = (from, count) => Array.from({ length: count }, (_, i) => new Date(Date.parse(`${from}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10));
const certain = { runs: 1, swing: SWINGS.none, checkRisk: NO_CHECK_RISK };
const quiet = { startingBalance: 5_000_000, safetyLimit: 0, firstMonth: '2027-01', regularItems: [], checks: [] };
const overdue = (date, extra = {}) => ({ id: 'old', counterparty: 'Shop', direction: 'in', amount: 1_000_000, date, outstanding: true, ...extra });

// 1. One rule for "holds even if we are unlucky"
test('careful advice and careful comparison always accept the same plans', () => {
  const futures = simulateFutures(bakery);
  const plans = plansFor(futures, { price });
  for (const seed of [1, 2, 3, 4, 5]) {
    const ranges = assumptionRanges(futures, plans, undefined, { draws: 30, runs: 500, seed });
    const candidates = buildCandidates(futures, { price }, { ranges });
    const advice = recommendPlan(futures, { price }, { profile: 'conservative', candidates, ranges });
    const choices = compareAlternatives(futures, candidates, { requireRobust: true });
    assert.equal(choices.status === 'found', advice.recommended !== null, `seed ${seed}`);
  }
  // The case that used to disagree: the high end is fine, but only because few sets were tried.
  const shaky = buildCandidates(futures, { price }, {}).map(candidate => ({ ...candidate, assumptionRange: { low: 0.01, high: 0.08, highBound: 0.13 } }));
  assert.equal(compareAlternatives(futures, shaky, { requireRobust: true }).status, 'no-feasible-plan');
});

// 2 and 3. Backtesting
const steadyShop = ({ checks = [], count = 365, ...more } = {}) => ({ id: 'a', safetyLimit: 1_000_000, startingBalance: 3_000_000, plans: [null], checks,
  sales: days('2026-01-01', count).map(date => ({ date, amount: 200_000 })), bills: [{ name: 'Bills', direction: 'out', amount: 6_000_000, frequency: 'monthly', day: 28 }], ...more });

test('a backtest looks six months ahead, the same as the app', () => {
  assert.equal(backtestShop(steadyShop(), { runs: 50 }).length, 3); // 12 months, 4 to learn from, 6 to check.
  assert.equal(backtestShop(steadyShop({ count: 273 }), { runs: 50 }).length, 0); // 9 months are not enough.
  assert.equal(backtestShop(steadyShop(), { runs: 50, horizonMonths: 3 }).length, 6);
});

test('a check due before the test date still counts, in the forecast and in the real record', () => {
  const check = arrived => ({ id: 'c', counterparty: 'Shop', direction: 'in', amount: 4_000_000, date: '2026-04-20', arrived });
  // Costs of 2,500 on 20 May break the limit unless this check has come.
  const run = arrived => backtestShop(steadyShop({ checks: [check(arrived)], startingBalance: 1_500_000, bills: [{ name: 'Big', direction: 'out', amount: 6_000_000, frequency: 'monthly', day: 20 }] }), { runs: 2000 })[0];
  assert.equal(run('2026-05-05').happened, false);
  assert.equal(run(null).happened, true);
  assert.equal(run('2026-05-05').said, run(null).said); // It must not know which one happened.
  const without = backtestShop(steadyShop({ startingBalance: 1_500_000, bills: [{ name: 'Big', direction: 'out', amount: 6_000_000, frequency: 'monthly', day: 20 }] }), { runs: 2000 })[0];
  assert.ok(run(null).said < without.said - 0.3, 'money on its way lowers the risk');
  assert.equal(run('2026-04-20').said, without.said); // Already paid: it is inside the cash.
});

test('an overdue check follows Bayes: the longer the wait, the less likely it comes', () => {
  const risk = { late: 0.15, returned: 0.03 };
  const at = date => overdueChecks([overdue(date)], '2027-01-01')[0];
  near(neverComes(at('2026-12-30'), risk), 0.03 / 0.18, 1e-12);
  near(neverComes(at('2026-12-12'), risk), 0.03 / (0.03 + 0.15 * 11 / 24), 1e-12); // 20 days: 20 to 30 are left.
  assert.equal(neverComes(at('2026-11-20'), risk), 1);
  assert.deepEqual([arrivalDay(at('2026-12-12'), 0), arrivalDay(at('2026-12-12'), 0.999)], [0, 10]);
  const { cash, runs, dayCount } = simulateFutures({ ...quiet, checks: [overdue('2026-12-12')] }, { runs: 20_000 });
  let missing = 0;
  for (let run = 0; run < runs; run++) if (cash[run * dayCount + dayCount - 1] < 5_500) missing++;
  near(missing / runs, neverComes(at('2026-12-12'), risk), 0.01);
});

test('an overdue check changes no other luck, and an old check without the mark is ignored', () => {
  const plain = simulateFutures(bakery, { runs: 300 });
  const unmarked = simulateFutures({ ...bakery, checks: [...bakery.checks, overdue('2026-12-12', { outstanding: undefined })] }, { runs: 300 });
  assert.deepEqual(unmarked.cash, plain.cash);
  const marked = simulateFutures({ ...bakery, checks: [...bakery.checks, overdue('2026-12-12')] }, { runs: 300 });
  for (let i = 0; i < plain.cash.length; i++) { const gap = marked.cash[i] - plain.cash[i]; assert.ok(gap < 0.01 || Math.abs(gap - 1000) < 0.01); }
});

test('stress tests and risk drivers understand overdue checks', () => {
  const futures = simulateFutures({ ...bakery, checks: [...bakery.checks, overdue('2026-12-12')] });
  const plan = { price, start: 2, payments: 4 };
  assert.ok(reverseStress(futures, plan).results.every(result => result.verified));
  const late = explainRisk(futures, plan, { shapleyRuns: 300 }).rankedDrivers.find(({ id }) => id === 'late-checks');
  assert.ok(late.impactPercentagePoints > 0, 'checks that are never late must not make things worse');
});

test('the report card counts shops, not forecasts, and never calls made-up shops proof', () => {
  const records = (shopCount, wrong, extra = {}) => Array.from({ length: shopCount }, (_, s) => Array.from({ length: 5 }, () => ({ shop: s, said: 0.05, happened: wrong(s), oneLineSaidSafe: true, insideRange: true, ...extra }))).flat();
  assert.equal(reportCard(records(40, () => false)).proof, 'promise-kept');
  assert.equal(reportCard(records(40, s => s % 2 === 0)).proof, 'promise-broken');
  assert.equal(reportCard(records(40, s => s % 10 === 0)).proof, 'not-clear-yet');
  assert.equal(reportCard(records(5, () => false)).proof, 'too-few-shops');
  assert.equal(reportCard(records(40, () => false, { madeUp: true })).proof, 'made-up-shops');
  // Five forecasts from one unlucky shop are one piece of bad luck, so the range is wide.
  const { low, high } = reportCard(records(40, s => s % 10 === 0)).safeCallsWrongRange;
  assert.ok(high - low > 0.12);
});

// 4. History reaches the decision
function history(daySwing, { from = '2026-01-01', count = 365, checks = [] } = {}) {
  const random = randomSource(9);
  return { sales: days(from, count).map(date => ({ date, amount: Math.round(230_000 * Math.exp(daySwing * random.normal() - daySwing ** 2 / 2)) })), checks };
}

test('two shops with the same average but different swings get different risks', () => {
  const risk = swing => { const { options } = learnFromHistory(history(swing), '2027-01', 6); return measurePlan(simulateFutures(bakery, options), { price, start: 0, payments: 4 }).risk; };
  assert.ok(risk(0.7) > risk(0.05) + 0.03);
});

test('it learns Ramadan from last year and places it on this year’s dates', () => {
  const past = history(0.05);
  past.sales = past.sales.map(day => (day.date >= '2026-02-18' && day.date <= '2026-03-19' ? { ...day, amount: Math.round(day.amount * 0.6) } : day));
  const ramadan = learnFromHistory(past, '2027-01', 6).options.season.periods.find(({ id }) => id === 'ramadan');
  assert.deepEqual([ramadan.from, ramadan.to], ['2027-02-08', '2027-03-08']);
  assert.ok(ramadan.factor > 0.6 && ramadan.factor < 0.75, String(ramadan.factor));
});

test('it uses only what was known when the forecast starts', () => {
  assert.equal(learnFromHistory(null, '2027-01', 6), null);
  assert.equal(learnFromHistory(history(0.2, { from: '2027-02-01', count: 60 }), '2027-01', 6), null);
  const checks = [{ due: '2026-12-20', amount: 900_000, arrived: '2027-01-09' }, { due: '2026-10-01', amount: 900_000, arrived: null }, { due: '2026-11-01', amount: 900_000, arrived: '2026-11-01' }];
  const learned = learnFromHistory(history(0.2, { checks }), '2027-01', 6);
  assert.deepEqual(learned.overdue.map(({ date, outstanding }) => [date, outstanding]), [['2026-12-20', true]]);
  assert.equal(learned.checksUsed, 2);
});

// 5. Growth guesses
test('growth learning starts at our guesses and moves with real purchases', () => {
  const { purchases, confidence, ...start } = calibrateGrowth([]);
  assert.deepEqual([purchases, confidence], [0, 'estimates-only']);
  for (const [key, value] of Object.entries(start)) near(value, GROWTH_GUESSES[key], 1e-12);
  const random = randomSource(4);
  const outcomes = Array.from({ length: 2000 }, () => ({ expected: 100_000, actual: Math.round(100_000 * (random.uniform() < 0.4 ? 0.3 : Math.exp(0.08 * random.normal()))) }));
  const learned = calibrateGrowth(outcomes);
  near(learned.underperformChance, 0.4, 0.03);
  near(learned.underperformShare, 0.3, 0.01);
  near(learned.benefitSwing, 0.08, 0.02);
  assert.throws(() => calibrateGrowth([{ expected: 0, actual: 5 }]), /expected above 0/);
});

// 6. Looking a year ahead
test('a year ahead repeats monthly checks, invents nothing else, and leaves six months untouched', () => {
  const once = { id: 'once', counterparty: 'Wedding', direction: 'in', amount: 700_000, date: '2027-03-10' };
  const { checks, repeated } = repeatMonthlyChecks([...bakery.checks, once], '2027-01', 12);
  assert.equal(repeated.length, 2);
  assert.equal(checks.length, bakery.checks.length + 1 + 12);
  assert.equal(checks.filter(({ counterparty }) => counterparty === 'Wedding').length, 1);
  assert.equal(new Set(checks.map(({ id }) => id)).size, checks.length);
  const six = repeatMonthlyChecks(bakery.checks, '2027-01', 6);
  assert.deepEqual([six.checks, six.repeated], [bakery.checks, []]);
  assert.deepEqual(simulateFutures({ ...bakery, monthsAhead: 6 }, { runs: 50 }).cash, simulateFutures(bakery, { runs: 50 }).cash);
});

test('a year ahead adds up exactly when nothing is uncertain', () => {
  const { cash, calendar } = simulateFutures({ ...quiet, monthsAhead: 12, regularItems: [{ direction: 'in', amount: 10_000, frequency: 'daily' }, { direction: 'out', amount: 100_000, frequency: 'monthly', day: 31 }] }, certain);
  assert.equal(calendar.dates.length, 365);
  near(cash.at(-1), 5_000 + 365 * 10 - 12 * 100, 0.01);
});

test('a year ahead can finish checking long plans, but never suggests waiting longer', () => {
  const { checks } = repeatMonthlyChecks(bakery.checks, '2027-01', 12);
  const year = findBestPlan(simulateFutures({ ...bakery, checks, monthsAhead: 12 }, { runs: 500 }), { price });
  const long = year.results.filter(({ plan }) => plan.payments === 12);
  assert.deepEqual(long.map(({ plan }) => plan.start), [0]);
  assert.ok(Math.max(...year.results.map(({ plan }) => plan.start)) === 5);
  assert.ok(findBestPlan(simulateFutures(bakery, { runs: 500 }), { price }).results.every(({ plan }) => plan.payments < 12));
  assert.throws(() => simulateFutures({ ...bakery, monthsAhead: 13 }), /monthsAhead/);
});
