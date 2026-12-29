/** The first date wins when several days have the same minimum cash balance. */
export function summarizeRisk(dailyBalances, safetyLimit) {
  if (!dailyBalances.length) throw new RangeError('the forecast must contain days');
  let lowestDay = dailyBalances[0];
  let firstUnsafeDay = null;
  const monthly = new Map();

  for (const day of dailyBalances) {
    if (day.balance < lowestDay.balance) lowestDay = day;
    if (firstUnsafeDay === null && day.balance < safetyLimit) firstUnsafeDay = day;
    const month = day.date.slice(0, 7);
    const existing = monthly.get(month);
    if (!existing) {
      monthly.set(month, { month, lowestBalance: day.balance, lowestDate: day.date, closingBalance: day.balance });
    } else {
      if (day.balance < existing.lowestBalance) {
        existing.lowestBalance = day.balance;
        existing.lowestDate = day.date;
      }
      existing.closingBalance = day.balance;
    }
  }

  const shortfall = Math.max(0, safetyLimit - lowestDay.balance);
  if (!Number.isSafeInteger(shortfall)) throw new RangeError('shortfall exceeds integer precision');

  return {
    lowestDay: { ...lowestDay },
    firstUnsafeDay: firstUnsafeDay ? { ...firstUnsafeDay } : null,
    shortfall,
    isSafe: firstUnsafeDay === null,
    monthly: [...monthly.values()],
  };
}
