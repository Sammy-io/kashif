import test from 'node:test';
import assert from 'node:assert/strict';
import { findSaferPlans } from './safer-plans.js';
import { calculateForecast } from './forecast.js';

const jod = amount => Math.round(amount * 1000);
const months = ['01', '02', '03', '04', '05', '06'];
const oven = { kind: 'buy', enabled: true, name: 'Oven', price: jod(4500), month: '2027-01', paymentMode: 'once' };
const worker = { kind: 'hire', enabled: true, salary: jod(350), firstSalaryMonth: '2027-01' };
const bounce = { kind: 'bounce', enabled: true, checkId: 'supermarket-01' };

function bakery() {
  return {
    startingBalance: jod(10000), safetyLimit: jod(2000), firstMonth: '2027-01',
    employerSocialSecurityRate: 14.25, salaryDay: 5,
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

function emptyBusiness(overrides = {}) {
  return { startingBalance: jod(2000), safetyLimit: jod(1000), firstMonth: '2027-01', regularItems: [], checks: [], ...overrides };
}

test('Bakery: wait until March and pay 1,500 JOD in three parts', () => {
  const business = bakery();
  const response = findSaferPlans(business, [oven]);
  assert.equal(response.status, 'available');
  assert.equal(response.originalResult.lowestDay.balance, jod(900));
  assert.equal(response.withoutPurchaseResult.lowestDay.balance, jod(5400));
  assert.deepEqual(response.plans.map(p => p.kind), ['wait', 'installments']);
  const [wait, installments] = response.plans;
  assert.equal(wait.decision.month, '2027-03');
  assert.equal(wait.decision.paymentMode, 'once');
  assert.equal(wait.result.lowestDay.balance, jod(2050));
  assert.equal(wait.result.lowestDay.date, '2027-03-15');
  assert.equal(installments.decision.month, '2027-01');
  assert.equal(installments.decision.paymentMode, 'installments');
  assert.deepEqual(installments.installmentAmounts, [jod(1500), jod(1500), jod(1500)]);
  assert.equal(installments.result.lowestDay.balance, jod(2050));
  for (const plan of response.plans) {
    assert.deepEqual(plan.result, calculateForecast(business, plan.decisions));
    assert.ok(plan.result.dailyBalances.every(day => day.balance >= business.safetyLimit));
  }
});

test('Bakery: delaying by one month is not enough; earliest safe month wins', () => {
  const business = bakery();
  assert.equal(calculateForecast(business, [{ ...oven, month: '2027-02' }]).isSafe, false);
  assert.equal(findSaferPlans(business, [oven]).plans[0].decision.month, '2027-03');
});

test('Oven plus bounced check: no safe plan', () => {
  const response = findSaferPlans(bakery(), [oven, bounce]);
  assert.equal(response.status, 'no-safe-plan');
  assert.deepEqual(response.plans, []);
  assert.equal(response.withoutPurchaseResult.isSafe, true);
});

test('Oven plus worker: no safe plan', () => {
  const response = findSaferPlans(bakery(), [oven, worker]);
  assert.equal(response.status, 'no-safe-plan');
  assert.deepEqual(response.plans, []);
});

test('Safe purchase, no purchase and disabled purchase need no card', () => {
  const business = bakery();
  for (const decisions of [[{ ...oven, month: '2027-03' }], [], [worker], [{ ...oven, enabled: false }]]) {
    const response = findSaferPlans(business, decisions);
    assert.equal(response.status, 'not-needed');
    assert.deepEqual(response.plans, []);
    assert.equal(response.withoutPurchaseResult, null);
  }
});

test('Business already unsafe without buying has a separate status', () => {
  const business = emptyBusiness({ startingBalance: jod(999) });
  const response = findSaferPlans(business, [oven]);
  assert.equal(response.status, 'baseline-unsafe');
  assert.equal(response.withoutPurchaseResult.isSafe, false);
  assert.deepEqual(response.plans, []);
});

test('Unsafe baseline without an active purchase does not show purchase recommendations', () => {
  const business = emptyBusiness({ startingBalance: jod(999) });
  assert.equal(findSaferPlans(business, []).status, 'not-needed');
});

test('Fewer than three months remain: never suggest incomplete installments', () => {
  const business = emptyBusiness({ checks: [
    { id: 'June-receipt', counterparty: 'Customer', direction: 'in', amount: jod(1000), date: '2027-06-01' },
  ] });
  const purchase = { ...oven, price: jod(1600), month: '2027-05' };
  const response = findSaferPlans(business, [purchase]);
  assert.equal(response.status, 'available');
  assert.deepEqual(response.plans.map(p => p.kind), ['wait']);
  assert.equal(response.plans[0].decision.month, '2027-06');
  assert.equal(findSaferPlans(emptyBusiness(), [{ ...purchase, month: '2027-06' }]).status, 'no-safe-plan');
});

test('Installments as original payment mode are not offered a second time', () => {
  const business = emptyBusiness({ checks: [
    { id: 'receipt', counterparty: 'Customer', direction: 'in', amount: jod(2000), date: '2027-03-01' },
  ] });
  const purchase = { ...oven, price: jod(2400), paymentMode: 'installments' };
  const response = findSaferPlans(business, [purchase]);
  assert.equal(response.status, 'available');
  assert.deepEqual(response.plans.map(p => p.kind), ['wait']);
  assert.equal(response.plans[0].decision.month, '2027-02');
  assert.equal(response.plans[0].decision.paymentMode, 'installments');
});

test('Delaying an installment purchase cannot hide payments beyond the horizon', () => {
  const business = emptyBusiness({ checks: [
    { id: 'receipt', counterparty: 'Customer', direction: 'in', amount: jod(3000), date: '2027-06-01' },
  ] });
  const purchase = { ...oven, price: jod(2400), month: '2027-04', paymentMode: 'installments' };
  const response = findSaferPlans(business, [purchase]);
  assert.equal(response.status, 'no-safe-plan');
  assert.deepEqual(response.plans, []);
});

test('One fils below the reserve is rejected; exactly on the reserve is accepted', () => {
  const business = emptyBusiness({ checks: [
    { id: 'receipt', counterparty: 'Customer', direction: 'in', amount: 1, date: '2027-02-01' },
  ] });
  const purchase = { ...oven, price: jod(1000) + 1 };
  const response = findSaferPlans(business, [purchase]);
  assert.equal(response.originalResult.lowestDay.balance, jod(1000) - 1);
  assert.equal(response.plans[0].decision.month, '2027-02');
  assert.equal(response.plans[0].result.lowestDay.balance, jod(1000));
  assert.ok(response.plans.every(plan => plan.result.isSafe));
});

test('Remainders in installments stay exact and other enabled decisions remain on', () => {
  const business = emptyBusiness({ startingBalance: jod(6000), checks: [
    { id: 'receipt', counterparty: 'Customer', direction: 'in', amount: jod(3000), date: '2027-02-01' },
  ] });
  const purchase = { ...oven, price: jod(5200) + 1 };
  const response = findSaferPlans(business, [purchase, worker]);
  assert.equal(response.status, 'available');
  const split = response.plans.find(plan => plan.kind === 'installments');
  assert.ok(split);
  assert.equal(split.installmentAmounts.reduce((sum, amount) => sum + amount, 0), purchase.price);
  assert.deepEqual(split.decisions[1], worker);
  assert.deepEqual(split.result, calculateForecast(business, split.decisions));
});

function freezeDeep(value) {
  if (value && typeof value === 'object') {
    Object.freeze(value);
    for (const child of Object.values(value)) freezeDeep(child);
  }
  return value;
}

test('The engine leaves all inputs unchanged and returns independent decisions', () => {
  const business = freezeDeep(bakery());
  const decisions = freezeDeep([oven, { ...worker, enabled: false }]);
  const businessBefore = structuredClone(business);
  const decisionsBefore = structuredClone(decisions);
  const response = findSaferPlans(business, decisions);
  assert.equal(response.status, 'available');
  assert.deepEqual(business, businessBefore);
  assert.deepEqual(decisions, decisionsBefore);
  response.plans[0].decisions[1].enabled = true;
  assert.equal(decisions[1].enabled, false);
  assert.equal(response.plans[1].decisions[1].enabled, false);
});
