import assert from 'node:assert/strict';
import test from 'node:test';
import { toBacktestChecks } from '../history/records-file.js';
import { backtestShop, incompleteMonths, reportCard } from './backtest.js';

const days = (from, count) => Array.from({ length: count }, (_, i) => new Date(Date.parse(`${from}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10));
const shop = changes => ({ id: 'a', safetyLimit: 1_000_000, startingBalance: 3_000_000, plans: [null], checks: [],
  sales: days('2026-01-01', 365).map(date => ({ date, amount: 200_000 })), bills: [{ name: 'Bills', direction: 'out', amount: 6_000_000, frequency: 'monthly', day: 28 }], ...changes });
const check = (date, changes = {}) => ({ id: `c-${date}`, counterparty: 'Shop', direction: 'in', amount: 9_000_000, date, arrived: date, ...changes });
const run = (changes, options) => backtestShop(shop(changes), { runs: 400, ...options });
// Bills of 7,500 against sales of 6,000 a month: this shop needs help from May.
const poor = { startingBalance: 2_000_000, bills: [{ name: 'Bills', direction: 'out', amount: 7_500_000, frequency: 'monthly', day: 28 }] };

// Leakage
test('a check written after the test date never reaches the forecast', () => {
  const without = run(poor)[0];
  assert.ok(without.said > 0.9);
  for (const issued of ['2026-05-02', '2026-05-01', undefined]) {
    const later = run({ ...poor, checks: [check('2026-05-20', { issued })] })[0];
    assert.equal(later.said, without.said, `issued ${issued}`);
  }
  assert.equal(run({ ...poor, checks: [check('2026-05-20', { issued: '2026-05-02' })] })[0].happened, false, 'the real record still has it');
});

test('a check already in the drawer on the test date is used', () => {
  // The money covers six months, so only this check can break it: 3% never come, and 15% come late, almost all after the 28th.
  const { said } = run({ ...poor, checks: [check('2026-05-20', { issued: '2026-04-11', amount: 60_000_000 })] }, { runs: 4000, learn: false })[0];
  assert.ok(Math.abs(said - (0.03 + 0.15 * 23 / 24)) < 0.03, String(said));
});

test('changing anything after the test date never changes the forecast', () => {
  const past = ['2026-01-20', '2026-02-20', '2026-03-20', '2026-04-20'].map(date => check(date, { amount: 2_000_000, issued: '2026-01-02' }));
  const future = amount => ['2026-05-20', '2026-06-20', '2026-09-20'].map(date => check(date, { amount, direction: amount % 2 ? 'out' : 'in' }));
  const said = [0, 5_000_000, 5_000_001].map(amount => run({ ...poor, checks: [...past, ...(amount ? future(amount) : [])] })[0].said);
  assert.equal(new Set(said).size, 1);
});

test('checks that already came every month are expected to continue, from the past alone', () => {
  const monthly = ['2026-02-20', '2026-03-20', '2026-04-20'].map(date => check(date, { amount: 2_000_000 }));
  assert.ok(run({ ...poor, checks: monthly })[0].said < run(poor)[0].said - 0.3);
  // Twice is not a habit.
  assert.equal(run({ ...poor, checks: monthly.slice(1) })[0].said, run(poor)[0].said);
});

// Payments after the window
const long = { price: 12_000_000, start: 0, payments: 12 };

test('a plan with payments after the window is not scored, and the report says how many', () => {
  const [record] = run({ plans: [long] });
  assert.deepEqual([record.status, record.said, record.happened, record.owedAfter], ['incomplete-horizon', null, null, 6_000]);
  const mixed = run({ plans: [long, { price: 100_000, start: 0, payments: 1 }] });
  const card = reportCard(mixed);
  assert.deepEqual([card.forecasts, card.incomplete], [mixed.length / 2, mixed.length / 2]);
  assert.deepEqual(reportCard(mixed), { ...reportCard(mixed.filter(({ status }) => status === 'complete')), incomplete: card.incomplete });
  const nothing = reportCard(run({ plans: [long] }));
  assert.deepEqual([nothing.forecasts, nothing.error, nothing.proof], [0, null, 'no-safe-calls']);
});

test('the same plan is scored when the window is long enough', () => {
  const sales = days('2026-01-01', 730).map(date => ({ date, amount: 200_000 }));
  const [record] = run({ sales, plans: [long] }, { horizonMonths: 12 });
  assert.deepEqual([record.status, record.happened], ['complete', true]);
  assert.ok(record.said > 0.9);
});

// Proof
const calls = (shops, { safe = () => true, wrong = () => false, each = 5, ...extra } = {}) => Array.from({ length: shops }, (_, s) => Array.from({ length: each },
  () => ({ shop: s, status: 'complete', said: safe(s) ? 0.05 : 0.8, happened: safe(s) ? wrong(s) : true, oneLineSaidSafe: true, insideRange: true, ...extra }))).flat();
const proof = (...args) => reportCard(calls(...args)).proof;

test('one safe call without a mistake proves nothing', () => {
  const card = reportCard(calls(20, { safe: s => s === 0, each: 1 }));
  assert.deepEqual([card.safeCalls, card.shopsWithSafeCalls, card.proof], [1, 1, 'too-few-shops']);
  assert.ok(card.safeCallsWrongRange.high > 0.9);
});

test('no mistakes in 28 shops could still be luck, and in 29 it could not', () => {
  // If "safe" really failed 10 times in 100, 28 clean shops would happen 5.2% of the time, and 29 only 4.7%.
  assert.ok(0.9 ** 28 > 0.05 && 0.9 ** 29 < 0.05);
  assert.deepEqual([proof(28), proof(29)], ['too-few-shops', 'promise-kept']);
  // More forecasts from the same shops, or shops that never got a safe call, do not help.
  assert.equal(proof(28, { each: 500 }), 'too-few-shops');
  assert.equal(proof(500, { safe: s => s < 28 }), 'too-few-shops');
});

test('mistakes raise the number of shops needed', () => {
  assert.deepEqual([proof(45, { wrong: s => s === 0 }), proof(46, { wrong: s => s === 0 })], ['not-clear-yet', 'promise-kept']);
  assert.equal(proof(200, { wrong: s => s % 12 === 0 }), 'not-clear-yet');
});

test('a broken promise is reported early, and made-up shops never count', () => {
  assert.equal(proof(6, { wrong: () => true }), 'promise-broken');
  assert.equal(proof(1, { wrong: () => true, each: 50 }), 'too-few-shops');
  assert.equal(proof(100, { madeUp: true }), 'made-up-shops');
  assert.equal(proof(100, { safe: () => false }), 'no-safe-calls');
});

// Missing records
const without = month => days('2026-01-01', 730).filter(date => !date.startsWith(month)).map(date => ({ date, amount: 210_000 }));

test('a missing month is never read as a month without sales', () => {
  const full = run({ sales: without('none') });
  assert.ok(full.every(({ happened }) => happened === false));
  const gap = run({ sales: without('2026-08') });
  assert.ok(gap.length > 0 && gap.every(({ happened }) => happened === false));
  // A forecast needs 4 full months before it and 6 after it, side by side: nothing may touch August 2026.
  assert.deepEqual([gap[0].origin, gap.length], ['2027-01-01', 7]);
  assert.deepEqual(incompleteMonths(without('2026-08')), ['2026-08']);
});

test('one missing day also makes a month unusable, but a day with zero sales is a real record', () => {
  const sales = without('none');
  assert.deepEqual(incompleteMonths(sales.filter(({ date }) => date !== '2026-08-10')), ['2026-08']);
  const closed = sales.map(day => (day.date === '2026-08-10' ? { ...day, amount: 0 } : day));
  assert.deepEqual(incompleteMonths(closed), []);
  assert.equal(run({ sales: closed }).length, run({ sales }).length);
});

// Who wrote the check
test('checks from different customers are not one loyal customer', () => {
  const rows = names => ['2026-02-20', '2026-03-20', '2026-04-20'].map((due, i) => ({ due, amount: 2_000_000, arrived: due, ...(names[i] ? { customer: names[i] } : {}) }));
  const said = names => run({ ...poor, checks: toBacktestChecks(rows(names)) })[0].said;
  const nobody = run(poor)[0].said;
  assert.equal(said(['Ahmad', 'Basma', 'Khaled']), nobody);
  assert.equal(said([]), nobody, 'without names, nothing is assumed');
  assert.ok(said(['Supermarket', ' supermarket', 'Supermarket']) < nobody - 0.3);
});

test('a shop that was closed so far is not forecast until it has sales to learn from', () => {
  const sales = without('none').map(day => (day.date < '2026-07-01' ? { ...day, amount: 0 } : day));
  assert.equal(run({ sales })[0].origin, '2026-08-01');
});
