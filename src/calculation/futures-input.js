import { COST_GROUPS } from './cost-groups.js';
import { forecastDates } from './payments.js';

// Checks everything before the engine starts. A wrong number must stop with a clear reason,
// because a random simulation will happily turn nonsense into a confident-looking risk.

export class FuturesInputError extends RangeError {
  constructor(problems) {
    super(problems.map(({ field, code }) => `${field}: ${code}`).join('; '));
    this.name = 'FuturesInputError';
    this.problems = problems;
  }
}

const isFils = value => Number.isSafeInteger(value) && value >= 0;
const isWhole = (value, low, high) => Number.isInteger(value) && value >= low && value <= high;
const isBetween = (value, low, high) => typeof value === 'number' && value >= low && value <= high;
const isDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;

function collector() {
  const problems = [];
  return { problems, need: (ok, field, code) => { if (!ok) problems.push({ field, code }); return ok; } };
}

export function businessProblems(business) {
  const { problems, need } = collector();
  if (!need(business && typeof business === 'object', 'business', 'missing')) return problems;
  need(isFils(business.startingBalance), 'startingBalance', 'not-whole-fils');
  need(isFils(business.safetyLimit), 'safetyLimit', 'not-whole-fils');
  need(/^\d{4}-(0[1-9]|1[0-2])$/.test(business.firstMonth ?? ''), 'firstMonth', 'not-a-month');

  if (business.monthsAhead !== undefined) need(isWhole(business.monthsAhead, 1, 12), 'monthsAhead', 'not-1-to-12');

  const items = business.regularItems ?? [];
  if (need(Array.isArray(items), 'regularItems', 'not-a-list')) items.forEach((item, i) => {
    const at = `regularItems[${i}]`;
    need(isFils(item?.amount), `${at}.amount`, 'not-whole-fils');
    need(['in', 'out'].includes(item?.direction), `${at}.direction`, 'not-in-or-out');
    need(['daily', 'monthly'].includes(item?.frequency), `${at}.frequency`, 'not-daily-or-monthly');
    if (item?.frequency === 'monthly') need(isWhole(item.day, 1, 31), `${at}.day`, 'not-a-day-of-month');
  });

  const checks = business.checks ?? [];
  const ids = new Set();
  if (need(Array.isArray(checks), 'checks', 'not-a-list')) checks.forEach((check, i) => {
    const at = `checks[${i}]`;
    need(check?.id && !ids.has(check.id), `${at}.id`, 'missing-or-repeated');
    ids.add(check?.id);
    need(isFils(check?.amount), `${at}.amount`, 'not-whole-fils');
    need(['in', 'out'].includes(check?.direction), `${at}.direction`, 'not-in-or-out');
    need(isDate(check?.date), `${at}.date`, 'not-a-real-date');
  });
  return problems;
}

export function optionProblems(options, business) {
  const { problems, need } = collector();
  const { runs, seed, swing, checkRisk, checkLink, season, salesFactor, bouncedCheckId, extraMonthlyCost } = options;
  if (runs !== undefined) need(isWhole(runs, 1, 20_000), 'runs', 'not-1-to-20000');
  if (seed !== undefined) need(Number.isSafeInteger(seed), 'seed', 'not-a-whole-number');
  if (swing) for (const key of ['level', 'month', 'day', 'cost']) need(isBetween(swing[key], 0, 1.5), `swing.${key}`, 'not-0-to-1.5');
  if (checkRisk) {
    const valid = ['late', 'returned'].map(key => need(isBetween(checkRisk[key], 0, 1), `checkRisk.${key}`, 'not-a-share'));
    if (valid.every(Boolean)) need(checkRisk.late + checkRisk.returned <= 1, 'checkRisk', 'adds-up-to-more-than-1');
  }
  if (options.overdueRisk) for (const key of ['late', 'returned']) need(isBetween(options.overdueRisk[key], 0, 1), `overdueRisk.${key}`, 'not-a-share');
  if (checkLink) {
    const { badMonth = 0, sameCustomer = 0 } = checkLink;
    const valid = need(isBetween(badMonth, 0, 1), 'checkLink.badMonth', 'not-a-share') &&
      need(isBetween(sameCustomer, 0, 1), 'checkLink.sameCustomer', 'not-a-share');
    if (valid) need(badMonth + sameCustomer <= 1, 'checkLink', 'adds-up-to-more-than-1');
  }
  if (season?.weekday) need(Array.isArray(season.weekday) && season.weekday.length === 7 &&
    season.weekday.every(value => isBetween(value, 0, 10)) && season.weekday.some(value => value > 0), 'season.weekday', 'not-seven-factors');
  (season?.periods ?? []).forEach((period, i) => {
    need(isDate(period?.from) && isDate(period?.to) && period.from <= period.to, `season.periods[${i}]`, 'not-a-date-range');
    need(isBetween(period?.factor, 0, 10), `season.periods[${i}].factor`, 'not-0-to-10');
  });
  if (salesFactor !== undefined) need(isBetween(salesFactor, 0, 10), 'salesFactor', 'not-0-to-10');
  if (extraMonthlyCost !== undefined) need(isFils(extraMonthlyCost), 'extraMonthlyCost', 'not-whole-fils');
  for (const [group, factor] of Object.entries(options.costFactors ?? {})) {
    need(group === 'all' || COST_GROUPS.includes(group), `costFactors.${group}`, 'not-a-cost-group');
    need(isBetween(factor, 0, 100), `costFactors.${group}`, 'not-0-to-100');
  }
  if (options.extraCheckDelay !== undefined) need(isWhole(options.extraCheckDelay, 0, 400), 'extraCheckDelay', 'not-0-to-400');
  if (options.reliableCustomers !== undefined) need(Array.isArray(options.reliableCustomers), 'reliableCustomers', 'not-a-list');
  if (bouncedCheckId !== undefined) need((business.checks ?? []).some(check => check.id === bouncedCheckId && check.direction === 'in'),
    'bouncedCheckId', 'not-an-incoming-check');
  return problems;
}

export function planProblems(plan, field = 'plan') {
  const { problems, need } = collector();
  if (!need(plan && typeof plan === 'object', field, 'missing')) return problems;
  if ('price' in plan) need(isFils(plan.price), `${field}.price`, 'not-whole-fils');
  if ('start' in plan) need(isWhole(plan.start, 0, 11), `${field}.start`, 'not-a-start-month');
  need(isWhole(plan.payments, 1, 120), `${field}.payments`, 'not-1-to-120');
  if (plan.downPayment !== undefined) need(isBetween(plan.downPayment, 0, 0.99), `${field}.downPayment`, 'not-below-1');
  if (plan.fee !== undefined) need(isBetween(plan.fee, 0, 2), `${field}.fee`, 'not-0-to-2');
  if (plan.yearlyRate !== undefined) need(isBetween(plan.yearlyRate, 0, 2), `${field}.yearlyRate`, 'not-0-to-2');
  need(!(plan.fee > 0 && plan.yearlyRate > 0), field, 'fee-and-interest-together');
  if (plan.setupCost !== undefined) need(isFils(plan.setupCost), `${field}.setupCost`, 'not-whole-fils');
  if (plan.everyMonths !== undefined) need(isWhole(plan.everyMonths, 1, 12), `${field}.everyMonths`, 'not-1-to-12');
  if (plan.graceMonths !== undefined) need(isWhole(plan.graceMonths, 0, 12), `${field}.graceMonths`, 'not-0-to-12');
  return problems;
}

export function stopIfWrong(problems) {
  if (problems.length) throw new FuturesInputError(problems);
}

/** Not mistakes, but the owner should hear about them before trusting the answer. */
export function warningsFor(business) {
  const dates = forecastDates(business.firstMonth, business.monthsAhead);
  const items = business.regularItems ?? [];
  const checks = business.checks ?? [];
  const inside = check => check.date >= dates[0] && check.date <= dates.at(-1);
  const warnings = [];
  if (business.startingBalance < business.safetyLimit) warnings.push('starts-below-limit');
  if (!items.some(item => item.direction === 'in' && item.amount > 0) &&
      !checks.some(check => check.direction === 'in' && inside(check))) warnings.push('no-income');
  if (!items.some(item => item.direction === 'out' && item.amount > 0) &&
      !checks.some(check => check.direction === 'out' && inside(check))) warnings.push('no-costs');
  if (checks.some(check => !inside(check) && !check.outstanding)) warnings.push('checks-outside-forecast');
  return warnings;
}
