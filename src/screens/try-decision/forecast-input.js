import { calculateForecast } from '../../calculation/forecast.js';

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

export function forecastBusiness(business, decisions = [], employerRate) {
  const input = toForecastInput(business);
  if (employerRate !== undefined) input.employerSocialSecurityRate = employerRate;
  return calculateForecast(input, decisions);
}
