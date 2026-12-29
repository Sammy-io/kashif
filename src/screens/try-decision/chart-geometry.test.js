import test from 'node:test';
import assert from 'node:assert/strict';
import { createAmmanBakery } from '../../demo/amman-bakery.js';
import { chartSpace, layOutChart, splitAtLimit } from './chart-geometry.js';
import { forecastBusiness } from './forecast-input.js';

const width = 1000;

function layOut(business, isRightToLeft = false) {
  const { dailyBalances, lowestDay } = forecastBusiness(business);
  const { safetyLimit } = business;
  return layOutChart({ dailyBalances, lowestDay, safetyLimit, width, isRightToLeft });
}

test('The demo is one unbroken safe line', () => {
  const { lineParts, lowest } = layOut(createAmmanBakery('en'));
  assert.equal(lineParts.length, 1);
  assert.equal(lineParts[0].isBelow, false);
  assert.equal(lowest.isBelow, false);
});

test('A line that dips under the limit is cut where it crosses', () => {
  const parts = splitAtLimit([3000, 1000, 3000], 2000);
  assert.deepEqual(parts.map((part) => part.isBelow), [false, true, false]);
  assert.deepEqual(parts[1].points, [
    { day: 0.5, fils: 2000 },
    { day: 1, fils: 1000 },
    { day: 1.5, fils: 2000 },
  ]);
});

test('Exactly on the limit is safe, one fils below is not', () => {
  assert.deepEqual(splitAtLimit([2000, 2000], 2000).map((part) => part.isBelow), [false]);
  assert.deepEqual(splitAtLimit([1999, 1999], 2000).map((part) => part.isBelow), [true]);
});

test('Arabic is the mirror image of English', () => {
  const english = layOut(createAmmanBakery('en'));
  const arabic = layOut(createAmmanBakery('ar'), true);
  assert.ok(english.lowest.x < width / 2);
  assert.ok(Math.abs(english.lowest.x + arabic.lowest.x - width) < 1e-9);
  assert.ok(arabic.months[0].startX > arabic.months[5].startX);
  assert.equal(arabic.lowest.y, english.lowest.y);
});

test('Negative balances stay inside the drawing, under the zero line', () => {
  const { lowest, zero } = layOut({ ...createAmmanBakery('en'), cashAtStart: 0 });
  assert.ok(lowest.y > zero.y);
  assert.ok(lowest.labelY < chartSpace.height - chartSpace.monthNames);
});

test('No money at all still gives real positions', () => {
  const business = { ...createAmmanBakery('en'), cashAtStart: 0, safetyLimit: 0, regularItems: [], checks: [] };
  const { limit, lineParts } = layOut(business);
  assert.ok(Number.isFinite(limit.y));
  assert.ok(!lineParts[0].path.includes('NaN'));
});

test('The limit label moves away when the line runs near the limit', () => {
  const business = { ...createAmmanBakery('en'), cashAtStart: 3_300_000 };
  const { limit } = layOut(business);
  assert.ok(limit.label.y > limit.y);
});
