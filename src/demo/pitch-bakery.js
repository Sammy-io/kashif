import { createAmmanBakery } from './amman-bakery.js';

// The numbers used on stage. The older demo stays as it is, because 15 tests rely on it.
const DAILY_SALES = 230_000;
const MONTHLY = { rent: 900_000, salaries: 2_200_000, electricityAndGas: 1_000_000 };
const CHECKS = { flourSupplier: 4_300_000, supermarket: 3_100_000 };

export function createPitchBakery(language) {
  const bakery = createAmmanBakery(language);
  return {
    ...bakery,
    regularItems: bakery.regularItems.map(item => ({
      ...item,
      amount: item.demoName === 'counterSales' ? DAILY_SALES : MONTHLY[item.demoName],
      // Bills that change from month to month. Rent and salaries do not.
      varies: item.demoName === 'electricityAndGas',
    })),
    checks: bakery.checks.map(check => ({ ...check, amount: CHECKS[check.demoName] })),
  };
}
