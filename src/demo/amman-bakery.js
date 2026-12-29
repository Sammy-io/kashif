import { ammanBakeryNames } from './amman-bakery-names.js';

// Example numbers from data-model.md, not from a real bakery. Amounts are in fils.
// If one changes, both answer tables in data-model.md must be worked out again.
const months = ['2027-01', '2027-02', '2027-03', '2027-04', '2027-05', '2027-06'];

export function createAmmanBakery(language) {
  const nameOf = (demoName) => ammanBakeryNames[demoName][language];

  const item = (demoName, direction, amount, howOften, dayOfMonth) => ({
    id: `demo-${demoName}`,
    name: nameOf(demoName),
    direction,
    amount,
    howOften,
    dayOfMonth,
    demoName,
  });

  const check = (demoName, direction, amount, date) => ({
    id: `demo-${demoName}-${date}`,
    who: nameOf(demoName),
    direction,
    amount,
    date,
    demoName,
  });

  return {
    cashAtStart: 10_000_000,
    safetyLimit: 2_000_000,
    firstMonth: months[0],
    socialSecurityRate: 1425,
    salaryDay: 5,
    regularItems: [
      item('counterSales', 'in', 150_000, 'every-day', null),
      item('rent', 'out', 900_000, 'once-a-month', 1),
      item('salaries', 'out', 1_700_000, 'once-a-month', 5),
      item('electricityAndGas', 'out', 650_000, 'once-a-month', 10),
    ],
    checks: months.flatMap((month) => [
      check('flourSupplier', 'out', 3_600_000, `${month}-15`),
      check('supermarket', 'in', 3_000_000, `${month}-25`),
    ]),
  };
}

// An untouched demo can be loaded again without asking. An edited one is the owner's work.
export function isUntouchedDemo(business) {
  const text = JSON.stringify(business);
  return ['ar', 'en'].some((language) => text === JSON.stringify(createAmmanBakery(language)));
}
