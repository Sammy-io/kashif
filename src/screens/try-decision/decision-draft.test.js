import test from 'node:test';
import assert from 'node:assert/strict';
import { createAmmanBakery } from '../../demo/amman-bakery.js';
import { createDecisionDraft, incomingChecks, isDecisionDraft, parseEmployerRate, validateDecisions } from './decision-draft.js';
import { forecastBusiness } from './forecast-input.js';
import { layOutChart } from './chart-geometry.js';

const bakery = () => createAmmanBakery('en');

function resultFor(business, draft) {
  const validation = validateDecisions(business, draft);
  return { ...validation, result: forecastBusiness(business, validation.decisions, validation.rate) };
}

test('Switching on the three demo choices produces all ten documented outcomes', () => {
  const business = bakery();
  const cases = [
    [false, false, false, '2027-01', 'once', 5400, '2027-01-15'],
    [true, false, false, '2027-01', 'once', 900, '2027-01-15'],
    [true, false, false, '2027-03', 'once', 2050, '2027-03-15'],
    [true, false, false, '2027-01', 'installments', 2050, '2027-03-15'],
    [false, true, false, '2027-01', 'once', 5000, '2027-01-15'],
    [false, false, true, '2027-01', 'once', 3200, '2027-02-15'],
    [false, true, true, '2027-01', 'once', 2350, '2027-03-15'],
    [true, false, true, '2027-01', 'once', -1300, '2027-02-15'],
    [true, true, false, '2027-01', 'once', 500, '2027-01-15'],
    [true, true, true, '2027-01', 'once', -2150, '2027-03-15'],
  ];
  for (const [buy, hire, bounce, month, paymentMode, low, date] of cases) {
    const draft = createDecisionDraft(business, 'en');
    Object.assign(draft.buy, { enabled: buy, month, paymentMode });
    draft.hire.enabled = hire;
    draft.bounce.enabled = bounce;
    const { errors, result } = resultFor(business, draft);
    assert.deepEqual(errors, {});
    assert.equal(Math.round(result.lowestDay.balance / 1000), low);
    assert.equal(result.lowestDay.date, date);
  }
});

test('Invalid purchase is not counted; other valid decisions still work', () => {
  const business = bakery();
  const draft = createDecisionDraft(business, 'en');
  Object.assign(draft.buy, { enabled: true, price: 'wrong' });
  draft.bounce.enabled = true;
  const { decisions, errors, result } = resultFor(business, draft);
  assert.equal(errors.price, 'notANumber');
  assert.deepEqual(decisions.map(decision => decision.kind), ['bounce']);
  assert.equal(result.lowestDay.balance, 3_200_000);
});

test('Hiring uses employer cost and editable rate without mutating business', () => {
  const business = bakery();
  const original = structuredClone(business);
  const draft = createDecisionDraft(business, 'en');
  draft.hire.enabled = true;
  assert.equal(resultFor(business, draft).monthlyCost, 399875);
  draft.hire.rate = '10';
  assert.equal(resultFor(business, draft).monthlyCost, 385000);
  assert.deepEqual(business, original);
  assert.equal(parseEmployerRate('١٤٫٢٥'), 14.25);
  for (const invalid of ['', '-1', '101', '14.123', '14x']) assert.equal(parseEmployerRate(invalid), null);
});

test('Only incoming checks in the forecast may be selected', () => {
  const business = bakery();
  const draft = createDecisionDraft(business, 'en');
  assert.equal(incomingChecks(business).length, 6);
  assert.equal(incomingChecks(business)[0].date, '2027-01-25');
  draft.bounce.enabled = true;
  draft.bounce.checkId = business.checks.find(check => check.direction === 'out').id;
  const { errors, decisions } = validateDecisions(business, draft);
  assert.equal(errors.checkId, 'chooseCheck');
  assert.deepEqual(decisions, []);
});

test('Saved decision drafts accept raw strings but reject corrupted shape', () => {
  const draft = createDecisionDraft(bakery(), 'en');
  assert.equal(isDecisionDraft(draft), true);
  assert.equal(isDecisionDraft({ ...draft, buy: { ...draft.buy, enabled: 'true' } }), false);
  assert.equal(isDecisionDraft(null), false);
});

test('Overlay uses the same scale for both lines and mirrors in Arabic', () => {
  const business = bakery();
  const draft = createDecisionDraft(business, 'en');
  draft.buy.enabled = true;
  const { result } = resultFor(business, draft);
  const baseline = forecastBusiness(business);
  const layout = layOutChart({ dailyBalances: result.dailyBalances, lowestDay: result.lowestDay,
    baselineBalances: baseline.dailyBalances, safetyLimit: business.safetyLimit, width: 350, isRightToLeft: false });
  const arabic = layOutChart({ dailyBalances: result.dailyBalances, lowestDay: result.lowestDay,
    baselineBalances: baseline.dailyBalances, safetyLimit: business.safetyLimit, width: 350, isRightToLeft: true });
  assert.ok(layout.baselinePath.startsWith('M'));
  assert.notEqual(layout.baselinePath, layout.lineParts[0].path);
  assert.ok(layout.lineParts.some(part => part.isBelow));
  assert.equal(layout.lowest.y, arabic.lowest.y);
  assert.ok(Math.abs(layout.lowest.x + arabic.lowest.x - 350) < 1e-9);
  assert.ok(!layout.baselinePath.includes('NaN'));
});
