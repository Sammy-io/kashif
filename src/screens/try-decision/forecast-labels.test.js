import test from 'node:test';
import assert from 'node:assert/strict';
import { createAmmanBakery } from '../../demo/amman-bakery.js';
import { forecastBusiness, toForecastInput } from './forecast-input.js';
import { dayLabel, dinarsRoundedDown, dinarsRoundedUp, fillWords } from './forecast-labels.js';

const visible = (text) => text.replace(/[\u2066\u2069]/g, '').replaceAll('\u00a0', ' ');

test('The saved demo gives the documented answers', () => {
  const result = forecastBusiness(createAmmanBakery('en'));
  assert.equal(result.dailyBalances.length, 181);
  assert.deepEqual(result.lowestDay, { date: '2027-01-15', balance: 5_400_000 });
  assert.deepEqual(
    result.monthly.map((month) => visible(dinarsRoundedDown(month.lowestBalance))),
    ['5,400', '6,200', '6,550', '7,350', '8,000', '8,800'],
  );
});

test('The saved Social Security rate reaches the calculation as a percent', () => {
  assert.equal(toForecastInput(createAmmanBakery('en')).employerSocialSecurityRate, 14.25);
});

test('An amount under the limit never looks equal to it', () => {
  assert.equal(visible(dinarsRoundedDown(1_999_600)), '1,999');
  assert.equal(visible(dinarsRoundedUp(400)), '1');
  assert.equal(visible(dinarsRoundedDown(-1_300_000)), '-1,300');
  assert.equal(visible(dinarsRoundedDown(0)), '0');
});

test('Dates read naturally in both languages', () => {
  assert.equal(visible(dayLabel('2027-01-15', 'en')), '15 January');
  assert.equal(visible(dayLabel('2027-01-15', 'ar')), '15 كانون الثاني');
  assert.equal(visible(dayLabel('2027-02-05', 'ar')), '5 شباط');
});

test('A missing value is reported, not shown as a blank', () => {
  assert.throws(() => fillWords('On {date}', {}), /date/);
});
