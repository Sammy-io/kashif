import { addMonths } from '../../dates/months.js';
import { parseDinars } from '../../money/money.js';

const FORECAST_MONTHS = 6;

const problemWords = {
  notANumber: 'amountDigits',
  tooManyDecimals: 'amountDecimals',
  tooLarge: 'amountTooLarge',
};

// Returns { fils } or { error }, where error is a key in my-money-words.js.
export function checkAmount(text, allowZero) {
  const { fils, problem } = parseDinars(text);
  if (problem === 'empty' || (fils === 0 && !allowZero)) {
    return { error: allowZero ? 'amountZeroOrMore' : 'amountAboveZero' };
  }
  return problem ? { error: problemWords[problem] } : { fils };
}

// A half-typed year such as 0002 is a real date to the browser, but never the one on a check.
export function isCheckDate(date) {
  return /^2\d{3}-\d{2}-\d{2}$/.test(date);
}

export function isCompleteItem(item) {
  return item.name.trim() !== '' && item.amount !== null;
}

export function isCompleteCheck(check) {
  return check.who.trim() !== '' && check.amount !== null && isCheckDate(check.date);
}

export function isOutsideForecast(date, firstMonth) {
  const month = date.slice(0, 7);
  return month < firstMonth || month >= addMonths(firstMonth, FORECAST_MONTHS);
}
