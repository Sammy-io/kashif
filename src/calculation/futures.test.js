import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateForecast } from './forecast.js';
import { CHECK_RISK, NO_CHECK_RISK, SWINGS, findBestPlan, measurePlan, simulateFutures } from './futures.js';

const jod = amount => amount * 1000;
const months = ['2027-01', '2027-02', '2027-03', '2027-04', '2027-05', '2027-06'];

function bakery({ sales, market, salaries, power, flour }) {
  return {
    startingBalance: jod(10_000), safetyLimit: jod(2_000), firstMonth: '2027-01',
    regularItems: [
      { name: 'Counter sales', direction: 'in', amount: jod(sales), frequency: 'daily' },
      { name: 'Rent', direction: 'out', amount: jod(900), frequency: 'monthly', day: 1 },
      { name: 'Salaries', direction: 'out', amount: jod(salaries), frequency: 'monthly', day: 5 },
      { name: 'Electricity and gas', direction: 'out', amount: jod(power), frequency: 'monthly', day: 10, varies: true },
    ],
    checks: months.flatMap(month => [
      { id: `flour-${month}`, counterparty: 'Flour', direction: 'out', amount: jod(flour), date: `${month}-15` },
      { id: `market-${month}`, counterparty: 'Supermarket', direction: 'in', amount: jod(market), date: `${month}-25` },
    ]),
  };
}
const oldDemo = bakery({ sales: 150, market: 3_000, salaries: 1_700, power: 650, flour: 3_600 });
const stageDemo = bakery({ sales: 230, market: 3_100, salaries: 2_200, power: 1_000, flour: 4_300 });
const oven = (start, payments) => ({ price: jod(4_500), start, payments });
const percent = result => Math.round(result.risk * 100);
const certain = { runs: 1, swing: SWINGS.none, checkRisk: NO_CHECK_RISK };

test('with all randomness off, it matches the existing forecast to the dinar', () => {
  const futures = simulateFutures(oldDemo, certain);
  const buy = (month, paymentMode) => [{ kind: 'buy', enabled: true, name: 'Oven', price: jod(4_500), month, paymentMode }];
  const cases = [
    [null, []], [oven(0, 1), buy('2027-01', 'once')], [oven(2, 1), buy('2027-03', 'once')], [oven(0, 3), buy('2027-01', 'installments')],
  ];
  for (const [plan, decisions] of cases) {
    assert.equal(measurePlan(futures, plan).typicalLow * 1000, calculateForecast(oldDemo, decisions).lowestDay.balance);
  }
});

test('it gives the numbers used on stage', () => {
  const futures = simulateFutures(stageDemo);
  assert.equal(measurePlan(futures, oven(0, 1)).failed, 4987);
  assert.equal(percent(measurePlan(futures, oven(0, 4))), 23);
  assert.equal(percent(measurePlan(futures, oven(2, 4))), 7);
  assert.equal(measurePlan(futures, oven(0, 1)).mostDangerousDate, '2027-01-15');
  const { best, results } = findBestPlan(futures, { price: jod(4_500) });
  assert.equal(results.length, 19);
  assert.deepEqual([best.plan.start, best.plan.payments], [2, 4]);
});

test('it refuses when no plan is safe enough', () => {
  assert.equal(findBestPlan(simulateFutures(stageDemo), { price: jod(7_000) }).best, null);
});

test('the old safe plans fail in about 65 of 100 futures', () => {
  const futures = simulateFutures(oldDemo);
  assert.deepEqual([percent(measurePlan(futures, oven(2, 1))), percent(measurePlan(futures, oven(0, 3)))], [64, 66]);
});

test('the same numbers always give the same answer, and the input is never changed', () => {
  const before = JSON.stringify(stageDemo);
  const first = measurePlan(simulateFutures(stageDemo), oven(0, 4)).failed;
  assert.equal(measurePlan(simulateFutures(stageDemo), oven(0, 4)).failed, first);
  assert.equal(JSON.stringify(stageDemo), before);
});

test('a different seed moves the answer by no more than about two points', () => {
  const risks = [1, 2, 3, 4, 5].map(seed => measurePlan(simulateFutures(stageDemo, { seed }), oven(0, 4)).risk);
  assert.ok(Math.max(...risks) - Math.min(...risks) < 0.03);
});

test('more danger never lowers the risk', () => {
  const risk = options => measurePlan(simulateFutures(stageDemo, options), oven(0, 4)).risk;
  assert.ok(risk({ bouncedCheckId: 'market-2027-01' }) > risk({}));
  assert.ok(risk({ salesFactor: 0.9 }) > risk({}));
  assert.ok(risk({ checkRisk: { ...CHECK_RISK, late: 0.4 } }) > risk({}));
});
