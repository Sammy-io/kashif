const NOTICEABLE = 0.1; // A smaller gap is normal rounding by the owner.
const isDailySale = item => item.direction === 'in' && item.howOften === 'every-day';

/**
 * Compares the sales the owner typed with the average in the shop's records.
 * null when there is nothing to compare or the gap is small.
 * factor: what the typed sales are multiplied by. The lower number wins, because "safe" must not rest on hope.
 */
export function salesGap(business, learned) {
  const typed = business.regularItems.filter(isDailySale).reduce((sum, item) => sum + item.amount, 0);
  const real = learned?.averageDailySales;
  if (!typed || !real || Math.abs(real - typed) <= typed * NOTICEABLE) return null;
  return { typed, real, factor: Math.min(1, real / typed) };
}
