// Patterns that repeat: busy weekdays, Ramadan, Eid. A factor of 1.2 means 20% more sales than usual.

const DAY_MS = 86_400_000;
const isoDay = ms => new Date(ms).toISOString().slice(0, 10);
const NO_PATTERN = [1, 1, 1, 1, 1, 1, 1];

/** One multiplier per date, or null when no pattern is set. Weekdays run Sunday to Saturday. */
export function seasonFactors(dates, season) {
  if (!season) return null;
  const week = season.weekday ?? NO_PATTERN;
  // Scaled to average 1, so the pattern moves sales between days without adding any.
  const average = week.reduce((sum, value) => sum + value, 0) / 7;
  const periods = season.periods ?? [];
  return dates.map(date => {
    const usual = week[new Date(`${date}T00:00:00Z`).getUTCDay()] / average;
    return periods.reduce((factor, period) => (date >= period.from && date <= period.to ? factor * period.factor : factor), usual);
  });
}

const HIJRI = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { month: 'numeric', day: 'numeric', timeZone: 'UTC' });
const OCCASIONS = [
  { id: 'ramadan', matches: (month) => month === 9 },
  { id: 'eid-al-fitr', matches: (month, day) => month === 10 && day <= 3 },
  { id: 'eid-al-adha', matches: (month, day) => month === 12 && day >= 10 && day <= 13 },
];

/**
 * Ramadan and Eid dates between two days, from the Umm al-Qura calendar. Moon sighting in Jordan
 * can move them by a day. It gives dates only: how much sales change is the owner's answer.
 */
export function islamicOccasions(from, to) {
  const found = [];
  for (let ms = Date.parse(`${from}T00:00:00Z`); ms <= Date.parse(`${to}T00:00:00Z`); ms += DAY_MS) {
    const parts = Object.fromEntries(HIJRI.formatToParts(new Date(ms)).map(part => [part.type, part.value]));
    for (const { id, matches } of OCCASIONS) {
      if (!matches(Number(parts.month), Number(parts.day))) continue;
      const last = found.findLast(period => period.id === id);
      if (last && Date.parse(`${last.to}T00:00:00Z`) === ms - DAY_MS) last.to = isoDay(ms);
      else found.push({ id, from: isoDay(ms), to: isoDay(ms) });
    }
  }
  return found;
}
