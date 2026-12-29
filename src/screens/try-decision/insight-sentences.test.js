import assert from 'node:assert/strict';
import test from 'node:test';
import { createPitchBakery } from '../../demo/pitch-bakery.js';
import { validateDecisions } from './decision-draft.js';
import { toFuturesRequest } from './futures-request.js';
import { createSentences, outOf100 } from './insight-sentences.js';
import { insightWords } from './insight-words.js';
import { learnFromHistory } from '../../calculation/shop-history.js';
import { readGrowth, readGuesses, START_GUESSES } from './growth-guesses.js';
import { historyWords } from './history-words.js';

const inLanguage = language => Object.fromEntries(Object.entries(insightWords).map(([key, text]) => [key, text[language]]));
const plain = text => text.replace(/[\u2066\u2069\u00a0]/g, '');
const say = language => createSentences({ words: inLanguage(language), language, firstMonth: '2027-01' });
const draft = {
  buy: { enabled: true, name: 'Oven', price: '4500', month: '2027-03', paymentMode: 'installments' },
  hire: { enabled: true, salary: '350', firstSalaryMonth: '2027-02', rate: '14.25' }, bounce: { enabled: true, checkId: 'demo-supermarket-2027-01-25' },
};

test('every word has both languages and the same blanks', () => {
  for (const [key, { en, ar }] of Object.entries({ ...insightWords, ...historyWords })) {
    assert.ok(en && ar, key);
    assert.deepEqual([...en.matchAll(/\{\w+\}/g)].map(String).sort(), [...ar.matchAll(/\{\w+\}/g)].map(String).sort(), key);
  }
});

test('only a real 0 or 100 looks certain', () => {
  assert.deepEqual([0, 0.002, 0.227, 0.997, 1].map(value => plain(outOf100(value))), ['0', '1', '23', '99', '100']);
});

test('sentences are built from the numbers, in both languages', () => {
  assert.equal(plain(say('en').plan({ start: 2, payments: 4, price: 4_500_000 })), 'Start in March, 4 payments of 1,125 JOD');
  assert.equal(plain(say('ar').plan({ start: 2, payments: 4, price: 4_500_000 })), 'ابدأ بشهر آذار، 4 دفعات، كل دفعة 1,125 دينار');
  assert.equal(plain(say('en').stress({ id: 'revenue-decrease', unit: 'share', value: 0.021 })), 'Daily sales fall by more than 2.1%');
  assert.equal(plain(say('en').stress({ id: 'one-time-expense', unit: 'fils', value: 491_865 })), 'A surprise cost of more than 490 JOD');
});

test('a plan that is not acceptable is never worded as advice', () => {
  for (const status of ['no-feasible-plan', 'already-at-risk', 'insufficient-evidence', 'incomplete-horizon']) {
    const text = say('en').advice({ status, recommended: null, reasons: [] });
    assert.ok(text && !/Start in|Buy in/.test(text), status);
  }
});

test('the request carries the purchase, the new worker and the bounced check', () => {
  const business = createPitchBakery('en');
  const request = toFuturesRequest({ business, validation: validateDecisions(business, draft), riskLimit: 0.1, profile: 'balanced', growth: null });
  assert.deepEqual(request.insights.chosen, { price: 4_500_000, start: 2, payments: 3 });
  assert.equal(request.options.bouncedCheckId, 'demo-supermarket-2027-01-25');
  const wages = request.business.checks.filter(check => check.group === 'salaries');
  assert.deepEqual([wages.length, wages[0].date, wages[0].amount], [5, '2027-02-05', 399_875]);
  assert.equal(toFuturesRequest({ business, validation: validateDecisions(business, { ...draft, buy: { ...draft.buy, enabled: false } }), riskLimit: 0.1 }), null);
});

test('past sales change the visible request, and without them nothing changes', () => {
  const business = createPitchBakery('en');
  const ask = { business, validation: validateDecisions(business, draft), riskLimit: 0.1, profile: 'balanced', growth: null };
  const sales = Array.from({ length: 200 }, (_, i) => ({ date: new Date(Date.UTC(2026, 5, 1 + i)).toISOString().slice(0, 10), amount: 230_000 }));
  const learned = learnFromHistory({ sales, checks: [{ due: '2026-12-20', amount: 500_000, arrived: null }] }, '2027-01', 6);
  const request = toFuturesRequest({ ...ask, learned });
  assert.deepEqual(request.options.swing, learned.options.swing);
  assert.equal(request.options.bouncedCheckId, 'demo-supermarket-2027-01-25');
  assert.deepEqual(request.evidence, learned.evidence);
  assert.equal(request.business.checks.filter(check => check.outstanding).length, 1);
  const plainRequest = toFuturesRequest(ask);
  assert.deepEqual([plainRequest.options, plainRequest.evidence, plainRequest.business.monthsAhead], [{ bouncedCheckId: 'demo-supermarket-2027-01-25' }, undefined, 6]);
});

test('a year ahead keeps paying the new worker', () => {
  const business = createPitchBakery('en');
  const request = toFuturesRequest({ business, validation: validateDecisions(business, draft), riskLimit: 0.1, monthsAhead: 12 });
  assert.equal(request.business.checks.filter(check => check.group === 'salaries').length, 11);
  assert.equal(request.repeated.length, 2);
});

test('the owner’s own guesses replace ours, and nonsense is refused', () => {
  assert.deepEqual([readGuesses(START_GUESSES).usefulLifeMonths, readGuesses(START_GUESSES).rampMonths, readGuesses(START_GUESSES).underperformChance], [60, 3, 0.2]);
  assert.equal(readGrowth('600', '40', { years: '٧', ramp: '0', disappoint: '50' }).usefulLifeMonths, 84);
  for (const wrong of [{ years: '0' }, { years: '2.5' }, { ramp: '' }, { disappoint: '101' }]) assert.equal(readGuesses({ ...START_GUESSES, ...wrong }), null);
  assert.equal(readGrowth('', '40', START_GUESSES), null);
});

test('when records and typed sales disagree, the lower one is used and a small gap is left alone', () => {
  const business = createPitchBakery('en'); // Types 230 a day.
  const ask = real => {
    const request = toFuturesRequest({ business, validation: validateDecisions(business, draft), riskLimit: 0.1,
      learned: { options: {}, evidence: {}, overdue: [], averageDailySales: real } });
    return request.business.regularItems.find(item => item.frequency === 'daily').amount;
  };
  assert.deepEqual([180_000, 220_000, 300_000].map(ask), [180_000, 230_000, 230_000]);
  assert.equal(business.regularItems[0].amount, 230_000);
  assert.equal(plain(say('ar').plan({ start: 0, payments: 12, price: 4_500_000 })), 'ابدأ بشهر كانون الثاني، 12 دفعة، كل دفعة 375 دينار');
});
