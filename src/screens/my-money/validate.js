import { addMonths } from '../../dates/months.js';
import { isCalendarDate } from '../../dates/valid-date.js';
import { parseDinars } from '../../money/money.js';

const FORECAST_MONTHS = 6;

const problemWords = {
  notANumber: 'amountDigits',
  tooManyDecimals: 'amountDecimals',
  tooLarge: 'amountTooLarge',
};

// Returns { fils } or { error }, where error is a key in my-money-words.js.
export function checkAmount(text, allowZero) {
  if (/^\s*[-\u2212]/.test(text)) return { error: allowZero ? 'amountZeroOrMore' : 'amountAboveZero' };
  const { fils, problem } = parseDinars(text);
  if (problem === 'empty' || (fils === 0 && !allowZero)) {
    return { error: allowZero ? 'amountZeroOrMore' : 'amountAboveZero' };
  }
  return problem ? { error: problemWords[problem] } : { fils };
}

// A half-typed year such as 0002 is a real date to the browser, but never the one on a check.
export function isCheckDate(date) {
  return /^2\d{3}-/.test(date) && isCalendarDate(date);
}

export function isCompleteItem(item) {
  return item.name.trim() !== '' && Number.isSafeInteger(item.amount) && item.amount > 0;
}

export function isCompleteCheck(check) {
  return check.who.trim() !== '' && Number.isSafeInteger(check.amount) && check.amount > 0 && isCheckDate(check.date);
}

export function isOutsideForecast(date, firstMonth) {
  const month = date.slice(0, 7);
  return month < firstMonth || month >= addMonths(firstMonth, FORECAST_MONTHS);
}

