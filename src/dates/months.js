// Months are kept as "2027-01" and dates as "2027-01-15": plain text sorts in date order
// and never shifts by a day because of a time zone.

const locales = { ar: 'ar-JO-u-nu-latn', en: 'en-GB' };

export function addMonths(month, count) {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Date(Date.UTC(year, monthNumber - 1 + count, 1)).toISOString().slice(0, 7);
}

export function currentMonth() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
}

function format(month, language, options) {
  return new Intl.DateTimeFormat(locales[language], { ...options, timeZone: 'UTC' }).format(
    new Date(`${month}-01T00:00:00Z`),
  );
}

export function monthLabel(month, language) {
  return format(month, language, { month: 'long', year: 'numeric' });
}

export function firstDayLabel(month, language) {
  return format(month, language, { day: 'numeric', month: 'long' });
}
