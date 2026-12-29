import { buildPayments, forecastDates } from './payments.js';
import { summarizeRisk } from './risk.js';

/**
 * The public calculation entry point. See payments.js for the input contract.
 * Returns dailyBalances [{date,balance}], lowestDay {date,balance},
 * firstUnsafeDay {date,balance}|null, shortfall, isSafe, and monthly
 * [{month,lowestBalance,lowestDate,closingBalance}]. Money is integer fils.
 */
export function calculateForecast(business, decisions = []) {
  const payments = buildPayments(business, decisions);
  const dates = forecastDates(business.firstMonth);
  const dailyBalances = [];
  let balance = BigInt(business.startingBalance);
  let paymentIndex = 0;

  // Net all same-date payments before testing the closing balance.
  for (const date of dates) {
    while (paymentIndex < payments.length && payments[paymentIndex].date === date) {
      const payment = payments[paymentIndex++];
      const amount = BigInt(payment.amount);
      balance += payment.direction === 'in' ? amount : -amount;
    }
    const value = Number(balance);
    if (!Number.isSafeInteger(value)) throw new RangeError('cash balance exceeds integer precision');
    dailyBalances.push({ date, balance: value });
  }

  return { dailyBalances, ...summarizeRisk(dailyBalances, business.safetyLimit) };
}
