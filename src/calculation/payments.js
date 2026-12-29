const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_MONTH = /^\d{4}-\d{2}$/;
const DIRECTIONS = new Set(['in', 'out']);
const DAY_MS = 86_400_000;

function text(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new TypeError(`${label} is required`);
  return value;
}

export function assertFils(value, label) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label} must be a nonnegative safe integer in fils`);
  }
  return value;
}

function dateMs(value, label) {
  if (typeof value !== 'string' || !ISO_DATE.test(value)) {
    throw new RangeError(`${label} must be YYYY-MM-DD`);
  }
  const ms = Date.parse(`${value}T00:00:00Z`);
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== value) {
    throw new RangeError(`${label} is not a valid date`);
  }
  return ms;
}

function monthMs(value, label) {
  if (typeof value !== 'string' || !ISO_MONTH.test(value)) {
    throw new RangeError(`${label} must be YYYY-MM`);
  }
  return dateMs(`${value}-01`, label);
}

function iso(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

function addMonths(month, count) {
  const date = new Date(monthMs(month, 'month'));
  date.setUTCMonth(date.getUTCMonth() + count);
  return iso(date.getTime()).slice(0, 7);
}

function dayNumber(value, label) {
  if (!Number.isInteger(value) || value < 1 || value > 31) {
    throw new RangeError(`${label} must be an integer from 1 to 31`);
  }
  return value;
}

function dayInMonth(month, day) {
  const lastDay = new Date(monthMs(addMonths(month, 1), 'month') - DAY_MS).getUTCDate();
  return `${month}-${String(Math.min(day, lastDay)).padStart(2, '0')}`;
}

function checkDirection(direction) {
  if (!DIRECTIONS.has(direction)) throw new RangeError('direction must be in or out');
  return direction;
}

function inForecastMonth(month, months, label) {
  monthMs(month, label);
  if (!months.includes(month)) throw new RangeError(`${label} is outside the forecast`);
  return month;
}

export const FORECAST_MONTHS = 6;

export function forecastMonths(firstMonth, count = FORECAST_MONTHS) {
  monthMs(firstMonth, 'firstMonth');
  return Array.from({ length: count }, (_, index) => addMonths(firstMonth, index));
}

export function forecastDates(firstMonth, count = FORECAST_MONTHS) {
  const start = monthMs(firstMonth, 'firstMonth');
  const end = monthMs(addMonths(firstMonth, count), 'end month');
  const dates = [];
  for (let day = start; day < end; day += DAY_MS) dates.push(iso(day));
  return dates;
}

// Rate is a percentage (14.25 means 14.25%), with at most two decimal places.
export function employmentCost(salary, employerSocialSecurityRate = 14.25) {
  assertFils(salary, 'salary');
  const scaledRate = employerSocialSecurityRate * 100;
  const basisPoints = Math.round(scaledRate);
  if (typeof employerSocialSecurityRate !== 'number' || !Number.isFinite(scaledRate) ||
      scaledRate < 0 || scaledRate > 10_000 || Math.abs(scaledRate - basisPoints) > 1e-8) {
    throw new RangeError('employerSocialSecurityRate must be 0–100 with at most two decimals');
  }
  // Round the employer contribution to the nearest fils, not the nearest dinar.
  const contribution = (BigInt(salary) * BigInt(basisPoints) + 5_000n) / 10_000n;
  return assertFils(Number(BigInt(salary) + contribution), 'employment cost');
}

/**
 * Business: { startingBalance, safetyLimit, firstMonth, monthsAhead? (6), employerSocialSecurityRate?,
 *   salaryDay?, regularItems: [{name,direction,amount,frequency,day?}],
 *   checks: [{id,counterparty,direction,amount,date}] }
 * Decision: {kind:'buy',enabled,name,price,month,paymentMode:'once'|'installments'} |
 *   {kind:'hire',enabled,salary,firstSalaryMonth} |
 *   {kind:'bounce',enabled,checkId}. All money amounts are integer fils.
 * Each returned payment is a new object; inputs are never edited.
 */
export function buildPayments(business, decisions = []) {
  if (!business || typeof business !== 'object') throw new TypeError('business is required');
  assertFils(business.startingBalance, 'startingBalance');
  assertFils(business.safetyLimit, 'safetyLimit');
  const months = forecastMonths(business.firstMonth, business.monthsAhead);
  const dates = forecastDates(business.firstMonth, business.monthsAhead);
  const start = dates[0];
  const end = dates.at(-1);
  const items = business.regularItems ?? [];
  const checks = business.checks ?? [];
  if (!Array.isArray(items) || !Array.isArray(checks) || !Array.isArray(decisions)) {
    throw new TypeError('regularItems, checks and decisions must be arrays');
  }
  const enabled = new Map();
  for (const decision of decisions) {
    if (!decision || !['buy', 'hire', 'bounce'].includes(decision.kind) ||
        typeof decision.enabled !== 'boolean') throw new TypeError('invalid decision');
    if (!decision.enabled) continue;
    if (enabled.has(decision.kind)) throw new RangeError('only one enabled decision of each kind');
    enabled.set(decision.kind, decision);
  }

  const payments = [];
  function add(date, amount, direction, description, source, sourceId) {
    if (date < start || date > end) return;
    payments.push({ date, amount, direction, description, source, ...(sourceId === undefined ? {} : {sourceId}) });
  }

  for (const item of items) {
    const name = text(item.name, 'regular item name');
    const amount = assertFils(item.amount, 'regular item amount');
    const direction = checkDirection(item.direction);
    if (item.frequency === 'daily') {
      for (const date of dates) add(date, amount, direction, name, 'regular');
    } else if (item.frequency === 'monthly') {
      const day = dayNumber(item.day, 'regular item day');
      for (const month of months) add(dayInMonth(month, day), amount, direction, name, 'regular');
    } else {
      throw new RangeError('frequency must be daily or monthly');
    }
  }

  const bounce = enabled.get('bounce');
  const checkIds = new Set();
  let bouncedCheckFound = false;
  for (const check of checks) {
    const id = text(check.id, 'check id');
    if (checkIds.has(id)) throw new RangeError('duplicate check id');
    checkIds.add(id);
    const counterparty = text(check.counterparty, 'check counterparty');
    const amount = assertFils(check.amount, 'check amount');
    const direction = checkDirection(check.direction);
    dateMs(check.date, 'check date');
    if (bounce?.checkId === id) {
      if (direction !== 'in') throw new RangeError('only an incoming check can bounce');
      bouncedCheckFound = true;
      continue;
    }
    add(check.date, amount, direction, counterparty, 'check', id);
  }
  if (bounce && !bouncedCheckFound) throw new RangeError('bounced check does not exist');

  const buy = enabled.get('buy');
  if (buy) {
    const month = inForecastMonth(buy.month, months, 'purchase month');
    const price = assertFils(buy.price, 'purchase price');
    const name = text(buy.name, 'purchase name');
    if (buy.paymentMode === 'once') {
      add(`${month}-01`, price, 'out', name, 'buy');
    } else if (buy.paymentMode === 'installments') {
      const part = Math.floor(price / 3);
      for (let index = 0; index < 3; index++) {
        add(`${addMonths(month, index)}-01`, index === 2 ? price - part * 2 : part, 'out', name, 'buy');
      }
    } else {
      throw new RangeError('paymentMode must be once or installments');
    }
  }

  const hire = enabled.get('hire');
  if (hire) {
    const first = inForecastMonth(hire.firstSalaryMonth, months, 'first salary month');
    const salaryDay = dayNumber(business.salaryDay ?? 5, 'salary day');
    const cost = employmentCost(hire.salary, business.employerSocialSecurityRate ?? 14.25);
    for (const month of months) {
      if (month >= first) add(dayInMonth(month, salaryDay), cost, 'out', 'salary', 'hire');
    }
  }

  return payments.sort((a, b) => a.date.localeCompare(b.date));
}
