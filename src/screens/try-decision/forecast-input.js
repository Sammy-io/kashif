import { calculateForecast } from '../../calculation/forecast.js';
import { purchasePlans } from '../../calculation/comparison.js';
import { cashAtStartOf, explainFirstUnsafeDay } from '../../calculation/purchase-reasons.js';

// The saved business and the calculation use different names for the same facts.
// This is the only place that translates between them.
export function toForecastInput(business) {
  return {
    startingBalance: business.cashAtStart,
    safetyLimit: business.safetyLimit,
    firstMonth: business.firstMonth,
    // Saved as hundredths of a percent (1425), calculated as a percent (14.25).
    employerSocialSecurityRate: business.socialSecurityRate / 100,
    salaryDay: business.salaryDay,
    regularItems: business.regularItems.map((item) => ({
      name: item.name,
      direction: item.direction,
      amount: item.amount,
      frequency: item.howOften === 'every-day' ? 'daily' : 'monthly',
      day: item.dayOfMonth,
      varies: item.varies === true,
    })),
    checks: business.checks.map((check) => ({
      id: check.id,
      counterparty: check.who,
      direction: check.direction,
      amount: check.amount,
      date: check.date,
    })),
  };
}

// Zero is a real answer to "Cash I have now", so only null means "not entered yet".
export function canForecast(business) {
  return business.cashAtStart !== null && business.safetyLimit !== null;
}

function inputWithRate(business, employerRate) {
  const input = toForecastInput(business);
  if (employerRate !== undefined) input.employerSocialSecurityRate = employerRate;
  return input;
}

export function forecastBusiness(business, decisions = [], employerRate) {
  return calculateForecast(inputWithRate(business, employerRate), decisions);
}

export function saferPlansFor(business, decisions, employerRate) {
  const input = inputWithRate(business, employerRate);
  const advice = purchasePlans(input, decisions);
  if (!advice) return null;
  const wait = advice.plans.find(plan => plan.kind === 'wait');
  return {
    ...advice,
    failure: advice.status === 'not-needed' ? null : explainFirstUnsafeDay(input, decisions, advice.originalResult),
    cashWhenWaitEnds: wait ? cashAtStartOf(wait.decision.month, advice.withoutPurchaseResult) : null,
  };
}
