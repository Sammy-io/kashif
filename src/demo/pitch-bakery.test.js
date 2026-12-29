import assert from 'node:assert/strict';
import test from 'node:test';
import { measurePlan, simulateFutures } from '../calculation/futures.js';
import { toForecastInput } from '../screens/try-decision/forecast-input.js';
import { isBusiness } from '../storage/business-storage.js';
import { createPitchBakery } from './pitch-bakery.js';

test('the saved stage demo gives the numbers said on stage: 99, 23 and 7', () => {
  const bakery = createPitchBakery('en');
  assert.ok(isBusiness(bakery));
  const futures = simulateFutures(toForecastInput(bakery));
  const failed = (start, payments) => measurePlan(futures, { price: 4_500_000, start, payments }).failed;
  assert.deepEqual([failed(0, 1), failed(0, 4), failed(2, 4)], [4987, 1137, 357]);
});
