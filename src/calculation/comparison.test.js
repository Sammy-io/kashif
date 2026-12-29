import test from 'node:test';
import assert from 'node:assert/strict';
import { comparePurchase, comparisonMetrics, purchasePlans } from './comparison.js';
import { createAmmanBakery } from '../demo/amman-bakery.js';
import { toForecastInput } from '../screens/try-decision/forecast-input.js';
import { paymentLabel } from '../screens/compare/compare-format.js';
import { compareWords } from '../screens/compare/compare-words.js';

const input = () => toForecastInput(createAmmanBakery('en'));
const oven = { kind: 'buy', enabled: true, name: 'Oven', price: 4500000, month: '2027-01', paymentMode: 'once' };

test('Documented comparison: 900 JOD in January vs 2,050 JOD in March', () => {
  const c = comparePurchase(input(), [oven], 'wait');
  assert.deepEqual(c.original.metrics.lowestDay, { date: '2027-01-15', balance: 900000 });
  assert.deepEqual(c.alternative.metrics.lowestDay, { date: '2027-03-15', balance: 2050000 });
  assert.equal(c.original.metrics.closingBalance, 9550000);
  assert.ok(c.original.metrics.daysBelow > 0);
  assert.equal(c.alternative.metrics.daysBelow, 0);
  assert.equal(c.alternative.kind, 'wait');
});
test('Selecting installments opens that exact alternative, not the first one', () => {
  const c = comparePurchase(input(), [oven], 'installments');
  assert.equal(c.alternative.kind, 'installments');
  assert.deepEqual(c.alternative.installmentAmounts, [1500000,1500000,1500000]);
  assert.equal(c.alternative.metrics.isSafe, true);
});
test('No safer plan: remove only purchase, not the bounced check', () => {
  const data = input();
  const bounce = { kind: 'bounce', enabled: true, checkId: data.checks.find(c => c.direction === 'in').id };
  const decisions = [oven, bounce];
  const snapshot = JSON.stringify({data,decisions});
  const c = comparePurchase(data, decisions);
  assert.equal(c.status, 'no-safe-plan');
  assert.equal(c.alternative.kind, 'skip');
  assert.deepEqual(c.alternative.decisions[1], bounce);
  assert.equal(c.alternative.metrics.lowestDay.balance, 3200000);
  assert.equal(JSON.stringify({data,decisions}), snapshot);
});
test('Already safe purchase still has not-buying comparison', () => {
  const c = comparePurchase(input(), [{...oven,month:'2027-03'}]);
  assert.equal(c.status,'not-needed');
  assert.equal(c.alternative.kind,'skip');
  assert.equal(c.alternative.metrics.lowestDay.balance,5400000);
});
test('No active purchase returns empty, even with other decisions', () => {
  assert.equal(comparePurchase(input(), []), null);
  assert.equal(purchasePlans(input(), [{...oven,enabled:false}]), null);
});
test('Exact floor is safe, one fils under is counted', () => {
  const result = { lowestDay: {date:'2027-01-02',balance:1999999}, isSafe:false,
    dailyBalances:[{date:'2027-01-01',balance:2000000},{date:'2027-01-02',balance:1999999}] };
  assert.equal(comparisonMetrics(result,2000000).daysBelow,1);
  assert.equal(comparisonMetrics(result,2000000).closingBalance,1999999);
});
test('Alternative stays unsafe when even not buying cannot fix the shortage', () => {
  const data = {...input(), startingBalance:0};
  const c = comparePurchase(data,[oven]);
  assert.equal(c.status,'baseline-unsafe');
  assert.equal(c.alternative.kind,'skip');
  assert.equal(c.alternative.metrics.isSafe,false);
});
test('Custom rate is included consistently in recommendation and comparison', () => {
  const data = {...input(),employerSocialSecurityRate:30};
  const hire = {kind:'hire',enabled:true,salary:350000,firstSalaryMonth:'2027-01'};
  const decisions = [oven,hire];
  const c = comparePurchase(data,decisions);
  assert.deepEqual(c.original.result,purchasePlans(data,decisions).originalResult);
  assert.equal(c.alternative.decisions[1].salary,350000);
});
test('Both languages have real text and exact payment amounts retain fils', () => {
  for(const [key,value] of Object.entries(compareWords)) {
    assert.ok(value.en.length && value.ar.length);
    if (!["periodValue","recordsValue"].includes(key)) assert.ok(/[\u0600-\u06ff]/.test(value.ar), key);
  }
  const words = Object.fromEntries(Object.entries(compareWords).map(([key,value])=>[key,value.en]));
  assert.equal(paymentLabel(words,1500125).replace(/[\u2066\u2069]/g,''),'1,500.125 JOD');
});


