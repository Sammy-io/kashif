import test from 'node:test';
import assert from 'node:assert/strict';
import { createAmmanBakery } from '../../demo/amman-bakery.js';
import { createDecisionDraft, validateDecisions } from './decision-draft.js';
import { forecastBusiness, saferPlansFor } from './forecast-input.js';
import { describeAdvice } from './safer-plan-labels.js';
import { tryDecisionWords } from './try-decision-words.js';

const visible = (value) =>
  JSON.parse(JSON.stringify(value).replace(/[\u2066\u2069]/g, '').replaceAll('\u00a0', ' '));
const wordsIn = (language) =>
  Object.fromEntries(Object.entries(tryDecisionWords).map(([key, word]) => [key, word[language]]));

function card({ language = 'en', loadedIn = language, change = {}, buy = {}, hire = false, bounce = false } = {}) {
  const demo = createAmmanBakery(loadedIn);
  const draft = createDecisionDraft(demo, loadedIn);
  Object.assign(draft.buy, { enabled: true }, buy);
  draft.hire.enabled = hire;
  draft.bounce.enabled = bounce;
  const business = { ...demo, ...change };
  const { decisions, rate } = validateDecisions(business, draft);
  const advice = saferPlansFor(business, decisions, rate);
  return visible(describeAdvice({ advice, business, purchaseMonth: draft.buy.month, words: wordsIn(language), language }));
}

test('Oven in January: March is the headline, with both reasons and the 3 parts', () => {
  assert.deepEqual(card(), {
    heading: 'Wait until March, the first safe month',
    message: null,
    whyNot: 'Why not January? On 15 January, Flour supplier (3,600 JOD) leaves you with 900 JOD, below your safety limit.',
    wait: {
      title: 'Wait until March, the first safe month',
      why: 'Why March? You would start it with 11,150 JOD, and no day in the 6 months drops below your limit.',
      lowestDay: 'Lowest day: 15 March, with 2,050 JOD.',
    },
    parts: {
      intro: 'Or start in January:',
      title: 'Pay 1,500 JOD a month for 3 months',
      lowestDay: 'Lowest day: 15 March, with 2,050 JOD.',
    },
  });
});

test('Demo names follow the language on screen, not the one it was loaded in', () => {
  const arabic = card({ language: 'ar', loadedIn: 'en' });
  assert.match(arabic.whyNot, /مورّد الطحين \(3,600 دينار\)/);
  assert.match(arabic.heading, /آذار/);
  assert.doesNotMatch(JSON.stringify(Object.values(arabic.wait)), /[A-Za-z]/);
});

test('The first safe month is the first: buying a month earlier still fails', () => {
  const buyIn = (month) => [{ kind: 'buy', enabled: true, name: 'Oven', price: 4_500_000, month, paymentMode: 'once' }];
  assert.equal(forecastBusiness(createAmmanBakery('en'), buyIn('2027-02')).isSafe, false);
  assert.equal(forecastBusiness(createAmmanBakery('en'), buyIn('2027-03')).isSafe, true);
});

test('A bounced check or a new worker leaves no safe month, and says so', () => {
  for (const other of [{ bounce: true }, { hire: true }]) {
    const result = card(other);
    assert.equal(result.heading, 'No safe month found in the next 6 months');
    assert.match(result.message, /Neither plan is safe/);
    assert.match(result.whyNot, /^Why not January\?/);
    assert.equal(result.wait ?? result.parts, null);
  }
});

test('The reason can be the purchase itself or the new salary', () => {
  assert.match(card({ buy: { price: '9000' } }).whyNot, /On 1 January, Oven \(9,000 JOD\) leaves/);
  assert.match(
    card({ hire: true, buy: { price: '100' }, change: { cashAtStart: 9_000_000, regularItems: [], checks: [], safetyLimit: 8_700_000 } }).message,
    /Even without this purchase/,
  );
});

test('No card when the purchase is safe, switched off or not filled in', () => {
  assert.equal(card({ buy: { month: '2027-03' } }), null);
  assert.equal(card({ buy: { enabled: false } }), null);
  assert.equal(card({ buy: { price: '' } }), null);
});

test('A business already short is told so before any plan', () => {
  const result = card({ change: { cashAtStart: 5_000_000 } });
  assert.equal(result.message, 'Even without this purchase, on 15 January you would have 400 JOD, below your safety limit.');
  assert.equal(result.whyNot ?? result.wait ?? result.parts, null);
});

test('Parts that do not divide evenly are not shown as exact', () => {
  assert.equal(card({ buy: { price: '4000' } }).parts.title, 'Pay about 1,334 JOD a month for 3 months');
});

test('Waiting with a purchase already in 3 parts says it stays in parts', () => {
  const result = card({ buy: { price: '5100', paymentMode: 'installments' } });
  assert.equal(result.heading, 'Wait until February, the first safe month to pay in 3 parts');
  assert.equal(result.parts, null);
});
