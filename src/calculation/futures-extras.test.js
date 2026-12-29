import assert from 'node:assert/strict';
import test from 'node:test';
import { createPitchBakery } from '../demo/pitch-bakery.js';
import { toForecastInput } from '../screens/try-decision/forecast-input.js';
import { backtestShop, reportCard } from './backtest.js';
import { calibrate } from './calibrate.js';
import { createCheckLuck, normalShareBelow } from './customer-checks.js';
import { CHECK_RISK, NO_CHECK_RISK, SWINGS, countingRange, findBestPlan, measurePlan, simulateFutures } from './futures.js';
import { FuturesInputError, warningsFor } from './futures-input.js';
import { buildPlans, paymentSchedule, totalCost } from './plans.js';
import { randomSource } from './random.js';
import { riskRange } from './risk-range.js';
import { islamicOccasions, seasonFactors } from './season.js';

const bakery = toForecastInput(createPitchBakery('en'));
const price = 4_500_000;
const today4 = { price, start: 0, payments: 4 };
const march4 = { price, start: 2, payments: 4 };
const risk = (options, plan = today4) => measurePlan(simulateFutures(bakery, options), plan).risk;
const near = (actual, expected, within, message) => assert.ok(Math.abs(actual - expected) <= within, `${message ?? ''} ${actual} is not near ${expected}`);
const days = (from, count) => Array.from({ length: count }, (_, i) => new Date(Date.parse(`${from}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10));
const codes = run => { try { run(); } catch (error) { assert.ok(error instanceof FuturesInputError, error.stack); return error.problems.map(p => `${p.field}:${p.code}`); } return []; };

// Learning from history
function madeUpSales({ from = '2026-01-01', count = 365, daySwing = 0.3, monthSwing = 0, weekday = [1, 1, 1, 1, 1, 1, 1], seed = 5 }) {
  const random = randomSource(seed);
  let month = '';
  let level = 1;
  return days(from, count).map(date => {
    if (date.slice(0, 7) !== month) { month = date.slice(0, 7); level = Math.exp(monthSwing * random.normal() - monthSwing ** 2 / 2); }
    const usual = 200_000 * weekday[new Date(`${date}T00:00:00Z`).getUTCDay()];
    return { date, amount: Math.round(usual * level * Math.exp(daySwing * random.normal() - daySwing ** 2 / 2)) };
  });
}

test('it learns the daily swing, and tells steady shops from jumpy ones', () => {
  near(calibrate({ sales: madeUpSales({ daySwing: 0.12 }) }).options.swing.day, 0.12, 0.02);
  near(calibrate({ sales: madeUpSales({ daySwing: 0.4 }) }).options.swing.day, 0.4, 0.04);
  assert.ok(calibrate({ sales: madeUpSales({ monthSwing: 0.3 }) }).options.swing.month > calibrate({ sales: madeUpSales({}) }).options.swing.month);
});

test('it learns busy weekdays, and a closed day has no sales', () => {
  const { weekday } = calibrate({ sales: madeUpSales({ weekday: [1, 1, 1, 1, 1.5, 0, 1] }) }).options.season;
  assert.equal(weekday[5], 0);
  assert.ok(weekday[4] > 1.5 && weekday[1] < 1.3);
  near(weekday.reduce((a, b) => a + b) / 7, 1, 1e-9);
});

test('it learns Ramadan from last year', () => {
  const periods = islamicOccasions('2026-01-01', '2026-12-31').filter(({ id }) => id === 'ramadan');
  const sales = madeUpSales({ daySwing: 0.1 }).map(day => (day.date >= periods[0].from && day.date <= periods[0].to ? { ...day, amount: day.amount * 1.4 } : day));
  const { periodFactors } = calibrate({ sales, periods });
  assert.ok(periodFactors.ramadan > 1.25 && periodFactors.ramadan < 1.42, String(periodFactors.ramadan));
});

test('a few checks barely move the estimate, many do, and money still on its way is not judged', () => {
  const list = (count, arrived) => Array.from({ length: count }, () => ({ due: '2026-03-01', arrived }));
  near(calibrate({ checks: list(1, null), asOf: '2026-09-01' }).options.checkRisk.returned, 0.061, 0.002);
  assert.ok(calibrate({ checks: list(200, null), asOf: '2026-09-01' }).options.checkRisk.returned > 0.8);
  const waiting = calibrate({ checks: list(5, null), asOf: '2026-03-10' });
  assert.equal(waiting.evidence.checks, 0);
  near(waiting.options.checkRisk.returned, CHECK_RISK.returned, 1e-9);
});

test('with too little history it says so and keeps the starting estimates', () => {
  const learned = calibrate({ sales: madeUpSales({ count: 10 }) });
  assert.equal(learned.confidence, 'estimates-only');
  assert.deepEqual(learned.options.swing, SWINGS.normal);
});

test('it refuses broken history', () => {
  assert.throws(() => calibrate({ sales: [{ date: '2026-01-01', amount: -5 }] }), /not valid/);
  assert.throws(() => calibrate({ sales: [{ date: '2026-01-01', amount: 1 }, { date: '2026-01-01', amount: 2 }] }), /two sales totals/);
});

// Seasons
test('Ramadan and Eid dates are right for 2027', () => {
  assert.deepEqual(islamicOccasions('2027-01-01', '2027-12-31'), [
    { id: 'ramadan', from: '2027-02-08', to: '2027-03-08' },
    { id: 'eid-al-fitr', from: '2027-03-09', to: '2027-03-11' },
    { id: 'eid-al-adha', from: '2027-05-16', to: '2027-05-19' },
  ]);
});

test('a weekday pattern moves sales around without adding any', () => {
  const factors = seasonFactors(days('2027-01-03', 28), { weekday: [2, 1, 1, 1, 3, 0, 1] });
  near(factors.reduce((a, b) => a + b) / 28, 1, 1e-9);
});

test('a weak Ramadan raises the risk and a strong one lowers it', () => {
  const ramadan = factor => ({ season: { periods: [{ from: '2027-02-08', to: '2027-03-08', factor }] } });
  assert.ok(risk(ramadan(0.8)) > risk({}) + 0.1);
  assert.ok(risk(ramadan(1.2)) < risk({}) - 0.05);
});

// Linked check failures
test('linking checks keeps each check exactly as risky, but failures bunch together', () => {
  const checks = Array.from({ length: 6 }, (_, i) => ({ id: String(i), counterparty: 'Market' }));
  const random = randomSource(3);
  const luck = createCheckLuck(checks, { sameCustomer: 0.6 }, random);
  let lost = 0;
  let twoOrMore = 0;
  const runs = 20_000;
  for (let run = 0; run < runs; run++) {
    luck.startFuture();
    const count = checks.filter(check => luck.luckFor(check, 0) < 0.1).length;
    lost += count;
    if (count >= 2) twoOrMore++;
  }
  near(lost / (runs * 6), 0.1, 0.006);
  assert.ok(twoOrMore / runs > 0.114 + 0.02); // 0.114 is the share if checks failed independently.
  near(normalShareBelow(1.96), 0.975, 0.0001);
});

test('customers paying late in bad months makes the March plan riskier', () => {
  assert.ok(risk({ checkLink: { badMonth: 0.2 } }, march4) > risk({}, march4));
});

// Financing
test('the default offers give the same 19 plans as before', () => {
  const { results, notFullyChecked, best } = findBestPlan(simulateFutures(bakery), { price });
  assert.equal(results.length, 19);
  assert.equal(results.length + notFullyChecked.length, 30);
  assert.deepEqual([best.plan.start, best.plan.payments], [2, 4]);
});

test('interest matches the standard loan formula, and the debt ends at zero', () => {
  // 10,000 at 12% a year over 12 months, first payment after one month: the textbook answer is 888.49.
  const schedule = paymentSchedule({ price: 10_000_000, start: 0, payments: 12, yearlyRate: 0.12, graceMonths: 1 });
  near(schedule[0].amount, 888.49, 0.01);
  let debt = 10_000;
  for (const { amount } of schedule) debt = debt * 1.01 - amount;
  near(debt, 0, 1e-6);
});

test('down payment, fee, setup cost and slower payments land in the right months', () => {
  const plan = { price: 4_000_000, start: 1, payments: 2, downPayment: 0.25, fee: 0.1, setupCost: 50_000, everyMonths: 2 };
  assert.deepEqual(paymentSchedule(plan).map(({ month, amount }) => [month, Math.round(amount)]), [[1, 1_050], [2, 1_650], [4, 1_650]]);
  assert.equal(Math.round(totalCost(plan)), 4_350);
  assert.equal(totalCost({ price: 4_000_000, start: 0, payments: 1, fee: 0.1 }), 4_000);
});

test('a loan that outlives the forecast is shown but never recommended', () => {
  const found = findBestPlan(simulateFutures(bakery), { price, offers: [{ id: 'bank', payments: 24, yearlyRate: 0.1, graceMonths: 1 }] });
  assert.equal(found.best, null);
  assert.equal(found.safest, null);
  assert.ok(found.notFullyChecked.every(result => result.owedAfter > 3_000));
});

test('an offer with a price limit is left out when the purchase is too big', () => {
  assert.equal(buildPlans({ price, offers: [{ payments: 4, maxPrice: 1_000_000 }] }, 6).length, 0);
});

// Ranges
test('the counting range matches the known Wilson values', () => {
  const { low, high } = countingRange(10, 100);
  near(low, 0.0552, 0.0005);
  near(high, 0.1744, 0.0005);
  assert.equal(countingRange(0, 100).low, 0);
  assert.ok(countingRange(0, 100).high > 0.03);
});

test('the assumption range holds the answer, and narrows with more history', () => {
  const settings = { draws: 40, runs: 400 };
  const [without] = riskRange(bakery, [today4], {}, settings);
  const [withYear] = riskRange(bakery, [today4], {}, { ...settings, evidence: { days: 365, months: 12, checks: 60 } });
  assert.ok(without.low < 0.23 && without.high > 0.23);
  assert.ok(withYear.high - withYear.low < without.high - without.low);
});

// Backtesting
test('a backtest never sees the future', () => {
  const sales = madeUpSales({ count: 365 });
  const shop = { safetyLimit: 1_000_000, startingBalance: 3_000_000, sales, plans: [null],
    bills: [{ name: 'Bills', direction: 'out', amount: 5_800_000, frequency: 'monthly', day: 15 }] };
  const first = backtestShop(shop, { runs: 200 })[0];
  const changed = sales.map(day => (day.date >= '2026-05-01' ? { ...day, amount: 0 } : day));
  const second = backtestShop({ ...shop, sales: changed }, { runs: 200 })[0];
  assert.equal(first.said, second.said);
  assert.equal(second.happened, true);
});

test('the report card counts wrong safe calls', () => {
  const record = (said, happened) => ({ said, happened, oneLineSaidSafe: true, insideRange: true });
  const card = reportCard([record(0.05, false), record(0.05, true), record(0.95, true), record(0.95, true)]);
  assert.equal(card.safeCalls, 2);
  assert.equal(card.safeCallsWrong, 0.5);
  assert.equal(card.oneLineSafeCallsWrong, 0.75);
});

// Wrong and unusual input
test('wrong input stops with the field and the reason', () => {
  const change = changes => () => simulateFutures({ ...bakery, ...changes }, { runs: 1 });
  assert.deepEqual(codes(change({ startingBalance: NaN })), ['startingBalance:not-whole-fils']);
  assert.deepEqual(codes(change({ firstMonth: '2027-13' })), ['firstMonth:not-a-month']);
  assert.deepEqual(codes(change({ regularItems: [{ amount: -1, direction: 'up', frequency: 'monthly', day: 32 }] })),
    ['regularItems[0].amount:not-whole-fils', 'regularItems[0].direction:not-in-or-out', 'regularItems[0].day:not-a-day-of-month']);
  assert.deepEqual(codes(change({ checks: [{ id: 'a', amount: 1, direction: 'in', date: '2027-02-30' }] })), ['checks[0].date:not-a-real-date']);
  const option = options => () => simulateFutures(bakery, options);
  assert.deepEqual(codes(option({ runs: 1e9 })), ['runs:not-1-to-20000']);
  assert.deepEqual(codes(option({ checkRisk: { late: 0.8, returned: 0.5 } })), ['checkRisk:adds-up-to-more-than-1']);
  assert.deepEqual(codes(option({ checkLink: { badMonth: 0.7, sameCustomer: 0.7 } })), ['checkLink:adds-up-to-more-than-1']);
  assert.deepEqual(codes(option({ bouncedCheckId: 'nothing' })), ['bouncedCheckId:not-an-incoming-check']);
  const futures = simulateFutures(bakery, { runs: 1 });
  assert.deepEqual(codes(() => findBestPlan(futures, { price: Infinity })), ['purchase.price:not-whole-fils']);
  assert.deepEqual(codes(() => findBestPlan(futures, { price }, 0)), ['riskLimit:not-between-0-and-1']);
  assert.deepEqual(codes(() => findBestPlan(futures, { price, offers: [{ payments: 0 }] })), ['offers[0].payments:not-1-to-120']);
  assert.deepEqual(codes(() => measurePlan(futures, { price, start: 0, payments: 4, fee: 0.1, yearlyRate: 0.1 })), ['plan:fee-and-interest-together']);
});

test('a bill on the 31st is paid on the last day of short months, leap years included', () => {
  const only = firstMonth => simulateFutures({ startingBalance: 9_000_000, safetyLimit: 0, firstMonth, checks: [],
    regularItems: [{ direction: 'out', amount: 1_000_000, frequency: 'monthly', day: 31 }] }, { runs: 1, swing: SWINGS.none, checkRisk: NO_CHECK_RISK });
  for (const [first, last] of [['2027-02', '2027-02-28'], ['2028-02', '2028-02-29']]) {
    const { cash, calendar } = only(first);
    const at = calendar.dates.indexOf(last);
    assert.deepEqual([cash[at - 1], cash[at]], [9_000, 8_000]);
  }
});

test('an empty shop, a free purchase and a shop already in trouble all get a sensible answer', () => {
  const empty = { startingBalance: 0, safetyLimit: 0, firstMonth: '2027-01', regularItems: [], checks: [] };
  assert.equal(measurePlan(simulateFutures(empty, { runs: 10 }), null).risk, 0);
  assert.deepEqual(warningsFor(empty), ['no-income', 'no-costs']);
  assert.equal(risk({}, { price: 0, start: 0, payments: 1 }), risk({}, null));
  const poor = { ...bakery, startingBalance: 1_000_000 };
  assert.equal(findBestPlan(simulateFutures(poor), { price }).status, 'already-at-risk');
  assert.ok(warningsFor(poor).includes('starts-below-limit'));
});
