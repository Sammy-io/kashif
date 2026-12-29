import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateForecast } from './forecast.js';
import { buildPayments, employmentCost, forecastDates } from './payments.js';

const jod = amount => Math.round(amount * 1000);
const displayJod = amount => Math.round(amount / 1000);
const months = ['01', '02', '03', '04', '05', '06'];

function bakery() {
  return {
    startingBalance: jod(10000),
    safetyLimit: jod(2000),
    firstMonth: '2027-01',
    employerSocialSecurityRate: 14.25,
    salaryDay: 5,
    regularItems: [
      { name: 'Counter sales', direction: 'in', amount: jod(150), frequency: 'daily' },
      { name: 'Rent', direction: 'out', amount: jod(900), frequency: 'monthly', day: 1 },
      { name: 'Salaries', direction: 'out', amount: jod(1700), frequency: 'monthly', day: 5 },
      { name: 'Electricity and gas', direction: 'out', amount: jod(650), frequency: 'monthly', day: 10 },
    ],
    checks: months.flatMap(month => [
      { id: `supermarket-${month}`, counterparty: 'Supermarket', direction: 'in', amount: jod(3000), date: `2027-${month}-25` },
      { id: `flour-${month}`, counterparty: 'Flour supplier', direction: 'out', amount: jod(3600), date: `2027-${month}-15` },
    ]),
  };
}

const oven = { kind: 'buy', enabled: true, name: 'Oven', price: jod(4500), month: '2027-01', paymentMode: 'once' };
const worker = { kind: 'hire', enabled: true, salary: jod(350), firstSalaryMonth: '2027-01' };
const bounce = { kind: 'bounce', enabled: true, checkId: 'supermarket-01' };

const correctAnswers = [
  ['Nothing', [], '2027-01-15', 5400, true],
  ['Oven in January', [oven], '2027-01-15', 900, false],
  ['Oven in March', [{ ...oven, month: '2027-03' }], '2027-03-15', 2050, true],
  ['Oven in 3 parts', [{ ...oven, paymentMode: 'installments' }], '2027-03-15', 2050, true],
  ['Worker', [worker], '2027-01-15', 5000, true],
  ['January check bounces', [bounce], '2027-02-15', 3200, true],
  ['Worker + check bounces', [worker, bounce], '2027-03-15', 2350, true],
  ['Oven + check bounces', [oven, bounce], '2027-02-15', -1300, false],
  ['Oven + worker', [oven, worker], '2027-01-15', 500, false],
  ['All three', [oven, worker, bounce], '2027-03-15', -2150, false],
];

for (const [name, decisions, date, balance, safe] of correctAnswers) {
  test(`Correct answers: ${name}`, () => {
    const result = calculateForecast(bakery(), decisions);
    assert.equal(result.lowestDay.date, date);
    assert.equal(displayJod(result.lowestDay.balance), balance);
    assert.equal(result.isSafe, safe);
    assert.equal(result.firstUnsafeDay === null, safe);
    assert.equal(result.monthly.length, 6);
  });
}

test('All four documented month-by-month rows', () => {
  const baseline = calculateForecast(bakery());
  const purchase = calculateForecast(bakery(), [oven]);
  assert.deepEqual(baseline.monthly.map(m => displayJod(m.lowestBalance)), [5400, 6200, 6550, 7350, 8000, 8800]);
  assert.deepEqual(baseline.monthly.map(m => displayJod(m.closingBalance)), [10800, 11150, 11950, 12600, 13400, 14050]);
  assert.deepEqual(purchase.monthly.map(m => displayJod(m.lowestBalance)), [900, 1700, 2050, 2850, 3500, 4300]);
  assert.deepEqual(purchase.monthly.map(m => displayJod(m.closingBalance)), [6300, 6650, 7450, 8100, 8900, 9550]);
});

function freezeDeep(value) {
  if (value && typeof value === 'object') {
    Object.freeze(value);
    for (const child of Object.values(value)) freezeDeep(child);
  }
  return value;
}

test('Decisions never mutate the business or each other', () => {
  const business = freezeDeep(bakery());
  const decisions = freezeDeep([oven, worker, bounce]);
  const before = structuredClone(business);
  const beforeDecisions = structuredClone(decisions);
  calculateForecast(business, decisions);
  assert.deepEqual(business, before);
  assert.deepEqual(decisions, beforeDecisions);
  assert.equal(calculateForecast(business).lowestDay.balance, jod(5400));
});

test('Oven risk reports the actual first breach, date and exact shortfall', () => {
  const result = calculateForecast(bakery(), [oven]);
  assert.deepEqual(result.firstUnsafeDay, { date: '2027-01-15', balance: jod(900) });
  assert.equal(result.shortfall, jod(1100));
});

test('Safety boundary: exactly on the limit is safe, one fils below is not', () => {
  const business = { startingBalance: 2000, safetyLimit: 2000, firstMonth: '2027-01', regularItems: [], checks: [] };
  assert.equal(calculateForecast(business).isSafe, true);
  const result = calculateForecast({ ...business, startingBalance: 1999 });
  assert.equal(result.isSafe, false);
  assert.equal(result.shortfall, 1);
  assert.equal(result.firstUnsafeDay.date, '2027-01-01');
});

test('Daily items include Fridays, leap days and the full six months', () => {
  const dates = forecastDates('2028-01');
  assert.equal(dates.length, 182);
  assert.equal(dates.at(-1), '2028-06-30');
  assert.ok(dates.includes('2028-02-29'));
  const business = { ...bakery(), firstMonth: '2028-01', checks: [], regularItems: [
    { name: 'Daily sales', direction: 'in', amount: 1, frequency: 'daily' },
    { name: 'Monthly bill', direction: 'out', amount: 2, frequency: 'monthly', day: 31 },
  ] };
  const payments = buildPayments(business);
  assert.equal(payments.filter(p => p.description === 'Daily sales').length, 182);
  assert.ok(payments.some(p => p.description === 'Daily sales' && p.date === '2028-01-07'));
  assert.ok(payments.some(p => p.description === 'Monthly bill' && p.date === '2028-02-29'));
  assert.ok(payments.some(p => p.description === 'Monthly bill' && p.date === '2028-04-30'));
});

test('End-of-day balance nets all payments, not temporary same-day ordering', () => {
  const business = { startingBalance: 1000, safetyLimit: 1000, firstMonth: '2027-01', regularItems: [
    { name: 'Expense', direction: 'out', amount: 500, frequency: 'daily' },
    { name: 'Income', direction: 'in', amount: 500, frequency: 'daily' },
  ], checks: [] };
  assert.equal(calculateForecast(business).isSafe, true);
});

test('Purchase remainders go in the last installment, even with one fils', () => {
  const payments = buildPayments(bakery(), [{ ...oven, price: 1000, paymentMode: 'installments' }]).filter(p => p.source === 'buy');
  assert.deepEqual(payments.map(p => p.amount), [333, 333, 334]);
  assert.deepEqual(payments.map(p => p.date), ['2027-01-01', '2027-02-01', '2027-03-01']);
});

test('Hiring adds only employer Social Security and supports different rates', () => {
  assert.equal(employmentCost(jod(350)), 399875);
  assert.equal(employmentCost(jod(350), 10), 385000);
  assert.equal(employmentCost(1, 14.25), 1);
  assert.equal(calculateForecast(bakery(), [worker]).lowestDay.balance, 5000125);
});

test('Disabled decisions do not modify the baseline', () => {
  const business = bakery();
  assert.deepEqual(calculateForecast(business, [oven, worker, bounce].map(d => ({ ...d, enabled: false }))), calculateForecast(business));
});

test('Bad dates, negative or fractional fils, duplicate IDs and outgoing bounces are rejected', () => {
  assert.throws(() => calculateForecast({ ...bakery(), firstMonth: '2027-13' }), RangeError);
  assert.throws(() => calculateForecast({ ...bakery(), startingBalance: 0.5 }), RangeError);
  assert.throws(() => calculateForecast({ ...bakery(), safetyLimit: -1 }), RangeError);
  assert.throws(() => calculateForecast(bakery(), [{ ...bounce, checkId: 'flour-01' }]), RangeError);
  assert.throws(() => calculateForecast(bakery(), [{ ...bounce, checkId: 'missing' }]), RangeError);
  assert.throws(() => calculateForecast(bakery(), [oven, oven]), RangeError);
  const business = bakery();
  assert.throws(() => calculateForecast({ ...business, checks: [...business.checks, business.checks[0]] }), RangeError);
  assert.throws(() => calculateForecast({ ...business, checks: [{ ...business.checks[0], date: '2027-02-30' }] }), RangeError);
});
