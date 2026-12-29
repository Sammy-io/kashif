import { calculateForecast } from './forecast.js';
import { forecastMonths } from './payments.js';

/**
 * Reuses the forecast engine to find safe alternatives for an enabled purchase.
 * Returns { status, originalResult, withoutPurchaseResult, plans }.
 * status: 'not-needed' | 'baseline-unsafe' | 'no-safe-plan' | 'available'.
 * Each plan has { kind, decision, decisions, result, installmentAmounts? }.
 * kind: 'wait' or 'installments'. Amounts are integer fils; months are YYYY-MM.
 * The UI translates statuses and labels; this function does not modify inputs.
 */
export function findSaferPlans(business, decisions = []) {
  const originalResult = calculateForecast(business, decisions);
  const purchaseIndex = decisions.findIndex(decision => decision.kind === 'buy' && decision.enabled);
  const response = { status: 'not-needed', originalResult, withoutPurchaseResult: null, plans: [] };

  // A safe purchase (or no purchase) does not need a warning or alternatives.
  if (purchaseIndex === -1 || originalResult.isSafe) return response;

  const purchase = decisions[purchaseIndex];
  const withoutPurchase = decisions.map((decision, index) =>
    index === purchaseIndex ? { ...decision, enabled: false } : { ...decision }
  );
  response.withoutPurchaseResult = calculateForecast(business, withoutPurchase);

  // Removing the purchase cannot fix a shortage caused by other obligations.
  if (!response.withoutPurchaseResult.isSafe) {
    return { ...response, status: 'baseline-unsafe' };
  }

  const months = forecastMonths(business.firstMonth);
  const chosenMonthIndex = months.indexOf(purchase.month);
  const plans = [];

  function testPlan(kind, changes) {
    const changedPurchase = { ...purchase, ...changes };
    const candidateDecisions = decisions.map((decision, index) =>
      index === purchaseIndex ? changedPurchase : { ...decision }
    );
    const result = calculateForecast(business, candidateDecisions);
    if (!result.isSafe) return null;

    const plan = { kind, decision: { ...changedPurchase }, decisions: candidateDecisions, result };
    if (changedPurchase.paymentMode === 'installments') {
      const first = Math.floor(changedPurchase.price / 3);
      plan.installmentAmounts = [first, first, changedPurchase.price - first * 2];
    }
    return plan;
  }

  // Find the earliest later month, not just the month with the highest balance.
  for (let i = chosenMonthIndex + 1; i < months.length; i++) {
    // Do not suggest splitting a payment if any part falls outside the forecast.
    if (purchase.paymentMode === 'installments' && months.length - i < 3) break;
    const plan = testPlan('wait', { month: months[i] });
    if (plan) {
      plans.push(plan);
      break;
    }
  }

  // Test installments in the original month only, and do not duplicate a plan
  // if the user is already paying in three parts.
  if (purchase.paymentMode !== 'installments' && months.length - chosenMonthIndex >= 3) {
    const plan = testPlan('installments', { paymentMode: 'installments' });
    if (plan) plans.push(plan);
  }

  return { ...response, status: plans.length ? 'available' : 'no-safe-plan', plans };
}
