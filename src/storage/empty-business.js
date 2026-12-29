import { addMonths, currentMonth } from '../dates/months.js';

// The one shape every part of Kashif shares. It follows data-model.md.
//
// Business
//   cashAtStart         whole fils, or null until the owner enters it
//   safetyLimit         whole fils, or null until the owner enters it
//   firstMonth          "2027-01"
//   socialSecurityRate  hundredths of a percent, so 1425 means 14.25%
//   salaryDay           1 to 31
//   regularItems        [{ id, name, direction, amount, howOften, dayOfMonth }]
//   checks              [{ id, who, direction, amount, date }]
//
// direction   "in" or "out"
// amount      whole fils, always above 0
// howOften    "every-day" or "once-a-month"
// dayOfMonth  1 to 31, or null when howOften is "every-day"
// date        "2027-01-15"
// demoName    only on untouched demo lines, so their names can follow the language
export function createEmptyBusiness() {
  return {
    cashAtStart: null,
    safetyLimit: null,
    firstMonth: addMonths(currentMonth(), 1),
    socialSecurityRate: 1425,
    salaryDay: 5,
    regularItems: [],
    checks: [],
  };
}

export function hasNumbers(business) {
  return (
    business.cashAtStart !== null ||
    business.safetyLimit !== null ||
    business.regularItems.length > 0 ||
    business.checks.length > 0
  );
}
