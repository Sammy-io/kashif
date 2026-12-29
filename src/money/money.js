// Money is kept as whole fils so sums stay exact. 1 JOD = 1,000 fils.
const FILS_PER_DINAR = 1000;
const MAX_DINAR_DIGITS = 9;

// Phones in Jordan often type Arabic digits and separators.
export function toLatinDigits(text) {
  return text
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/٫/g, '.')
    .replace(/[٬،]/g, ',')
    .replace(/[\s\u200e\u200f]/g, '');
}

// Returns { fils } or { problem }. Reads the digits as text because 0.1 + 0.2 style
// decimal errors must never reach the saved amount.
export function parseDinars(text) {
  const clean = toLatinDigits(text);
  if (clean === '') return { problem: 'empty' };

  // A comma is only accepted between thousands: "4,5" could mean 45 or 4.5, so we ask again.
  const match = clean.match(/^(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d*))?$/);
  if (!match) return { problem: 'notANumber' };

  const dinars = match[1].replaceAll(',', '').replace(/^0+(?=\d)/, '');
  const fils = match[2] ?? '';
  if (fils.length > 3) return { problem: 'tooManyDecimals' };
  if (dinars.length > MAX_DINAR_DIGITS) return { problem: 'tooLarge' };

  return { fils: Number(dinars) * FILS_PER_DINAR + Number(fils.padEnd(3, '0')) };
}

// For reading: "4,500". Digits are 0-9 in both languages.
export function formatWholeDinars(fils) {
  return Math.round(fils / FILS_PER_DINAR).toLocaleString('en-US');
}

// For editing: the exact amount, so rounding on screen never changes what is saved.
export function toEditableDinars(fils) {
  const dinars = Math.floor(fils / FILS_PER_DINAR);
  const rest = String(fils % FILS_PER_DINAR).padStart(3, '0').replace(/0+$/, '');
  return rest ? `${dinars}.${rest}` : String(dinars);
}
