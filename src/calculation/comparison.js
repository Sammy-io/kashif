import { calculateForecast } from './forecast.js';
import { findSaferPlans } from './safer-plans.js';

export function purchasePlans(input, decisions) {
  const purchase = decisions.find(d => d.kind === 'buy' && d.enabled);
  return purchase ? { purchase, ...findSaferPlans(input, decisions) } : null;
}

export function comparisonMetrics(result, safetyLimit) {
  return {
    lowestDay: result.lowestDay,
    isSafe: result.isSafe,
    daysBelow: result.dailyBalances.filter(day => day.balance < safetyLimit).length,
    closingBalance: result.dailyBalances.at(-1).balance,
  };
}

// A fallback removes only the purchase: hiring and bounced checks stay in both options.
export function comparePurchase(input, decisions, preferredKind) {
  const response = purchasePlans(input, decisions);
  if (!response) return null;
  const chosen = response.plans.find(plan => plan.kind === preferredKind) ?? response.plans[0];
  const without = decisions.map(d => d.kind === 'buy' ? { ...d, enabled: false } : d);
  const alternative = chosen ?? {
    kind: 'skip', decision: null, decisions: without,
    result: response.withoutPurchaseResult ?? calculateForecast(input, without),
  };
  const original = { kind: 'original', decision: response.purchase, decisions, result: response.originalResult };
  return {
    status: response.status,
    original: { ...original, metrics: comparisonMetrics(original.result, input.safetyLimit) },
    alternative: { ...alternative, metrics: comparisonMetrics(alternative.result, input.safetyLimit) },
  };
}

