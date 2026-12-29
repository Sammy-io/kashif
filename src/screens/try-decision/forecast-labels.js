import { firstDayLabel } from '../../dates/months.js';
import { formatWholeDinars } from '../../money/money.js';

const FILS_PER_DINAR = 1000;

// Invisible marks that keep "-1,300" from turning into "1,300-" inside Arabic text.
const LEFT_TO_RIGHT_START = '\u2066';
const LEFT_TO_RIGHT_END = '\u2069';

const isolate = (text) => `${LEFT_TO_RIGHT_START}${text}${LEFT_TO_RIGHT_END}`;

// Balances round down and limits and shortfalls round up. Rounding to the nearest dinar
// could show 1,999.600 as 2,000: the same as the limit, yet not safe.
export function dinarsRoundedDown(fils) {
  return isolate(formatWholeDinars(Math.floor(fils / FILS_PER_DINAR) * FILS_PER_DINAR));
}

export function dinarsRoundedUp(fils) {
  return isolate(formatWholeDinars(Math.ceil(fils / FILS_PER_DINAR) * FILS_PER_DINAR));
}

// "1 January" without its day, so month names come from the same place as on My money.
export function monthName(month, language) {
  return firstDayLabel(month, language).replace(/^1\s+/, '');
}

// The space does not break, so "15" and "January" stay on one line.
export function dayLabel(date, language) {
  return `${Number(date.slice(8))}\u00a0${monthName(date.slice(0, 7), language)}`;
}

export function fillWords(text, values) {
  return text.replace(/\{(\w+)\}/g, (placeholder, name) => {
    if (!Object.hasOwn(values, name)) throw new Error(`Nothing to put in ${placeholder}`);
    return values[name];
  });
}
