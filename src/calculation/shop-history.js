import { calibrate } from './calibrate.js';
import { forecastDates } from './payments.js';
import { islamicOccasions } from './season.js';

const DAY_MS = 86_400_000;
const STILL_POSSIBLE_DAYS = 30; // The same line calibrate() draws between late and lost.

/**
 * Turns the shop's own records into engine settings.
 * history: { sales: [{ date, amount }], checks: [{ due, amount, arrived }] } arrived null = not yet, or never.
 * Only what was known before the forecast starts is used.
 * Returns { options, evidence, confidence, averageDailySales, overdue, daysUsed, checksUsed }, or null without records.
 */
export function learnFromHistory(history, firstMonth, monthsAhead) {
  const start = `${firstMonth}-01`;
  const sales = (history?.sales ?? []).filter(day => day.date < start);
  const checks = (history?.checks ?? []).filter(check => check.due < start)
    .map(check => ({ ...check, arrived: check.arrived && check.arrived < start ? check.arrived : null }));
  if (!sales.length && !checks.length) return null;

  const dates = sales.map(day => day.date).sort();
  const periods = dates.length ? islamicOccasions(dates[0], dates.at(-1)) : [];
  const learned = calibrate({ sales, checks, periods, asOf: start });
  const ahead = forecastDates(firstMonth, monthsAhead);
  const coming = islamicOccasions(ahead[0], ahead.at(-1)).filter(({ id }) => learned.periodFactors[id] !== undefined)
    .map(period => ({ ...period, factor: learned.periodFactors[period.id] }));
  const waited = check => (Date.parse(`${start}T00:00:00Z`) - Date.parse(`${check.due}T00:00:00Z`)) / DAY_MS;
  return {
    options: { ...learned.options, ...(learned.options.season ? { season: { ...learned.options.season, periods: coming } } : {}) },
    evidence: learned.evidence, confidence: learned.confidence, averageDailySales: learned.averageDailySales,
    overdue: checks.filter(check => !check.arrived && waited(check) <= STILL_POSSIBLE_DAYS)
      .map((check, i) => ({ id: `overdue-${i}-${check.due}`, counterparty: 'overdue', direction: 'in', amount: check.amount, date: check.due, outstanding: true })),
    daysUsed: sales.length, checksUsed: learned.evidence.checks,
  };
}
