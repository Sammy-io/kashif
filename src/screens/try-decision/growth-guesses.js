import { GROWTH_GUESSES } from '../../calculation/calibrate-growth.js';
import { parseDinars, toLatinDigits } from '../../money/money.js';

export const START_GUESSES = { years: '5', ramp: '3', disappoint: String(GROWTH_GUESSES.underperformChance * 100) };

const wholeNumber = (text, low, high) => {
  const clean = toLatinDigits(text);
  const value = Number(clean);
  return /^\d+$/.test(clean) && value >= low && value <= high ? value : null;
};

/** The owner's guesses, or null when one of them is not a sensible number. */
export function readGuesses({ years, ramp, disappoint }) {
  const read = { years: wholeNumber(years, 1, 30), ramp: wholeNumber(ramp, 0, 60), disappoint: wholeNumber(disappoint, 0, 100) };
  if (Object.values(read).includes(null)) return null;
  return { ...GROWTH_GUESSES, usefulLifeMonths: read.years * 12, rampMonths: read.ramp, underperformChance: read.disappoint / 100 };
}

/** null: not enough information to talk about return, so none is claimed. */
export function readGrowth(extraSales, margin, guesses) {
  const sales = parseDinars(extraSales).fils;
  const kept = parseDinars(margin).fils;
  const read = readGuesses(guesses);
  if (!sales || !kept || kept > 100_000 || !read) return null;
  return { ...read, extraMonthlyRevenue: sales, grossMargin: kept / 100_000 };
}
