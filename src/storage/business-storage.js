import { createEmptyBusiness } from './empty-business.js';
import { isCalendarDate, isForecastStart } from '../dates/valid-date.js';
import { ammanBakeryNames } from '../demo/amman-bakery-names.js';

const STORAGE_KEY = 'kashif-business';

const isText = value => typeof value === 'string' && value.trim() !== '';
const isFils = value => Number.isSafeInteger(value) && value >= 0;
const isPositiveFils = value => isFils(value) && value > 0;
const isFilsOrBlank = value => value === null || isFils(value);
const isDay = value => Number.isInteger(value) && value >= 1 && value <= 31;
const isDirection = value => value === 'in' || value === 'out';
const isDemoName = value => value === undefined || (typeof value === 'string' && Object.hasOwn(ammanBakeryNames, value));
const uniqueIds = rows => new Set(rows.map(row => row.id)).size === rows.length;

function isRegularItem(item) {
  return isText(item?.id) && isText(item.name) && isDirection(item.direction) &&
    isPositiveFils(item.amount) && isDemoName(item.demoName) &&
    ((item.howOften === 'every-day' && item.dayOfMonth === null) ||
      (item.howOften === 'once-a-month' && isDay(item.dayOfMonth)));
}

function isCheck(check) {
  return isText(check?.id) && isText(check.who) && isDirection(check.direction) &&
    isPositiveFils(check.amount) && isDemoName(check.demoName) &&
    isCalendarDate(check.date) && /^2\d{3}-/.test(check.date);
}

// A syntactically valid JSON document can still break the ledger or forecast.
export function isBusiness(value) {
  return isFilsOrBlank(value?.cashAtStart) && isFilsOrBlank(value.safetyLimit) &&
    isForecastStart(value.firstMonth) && isFils(value.socialSecurityRate) &&
    value.socialSecurityRate <= 10000 && isDay(value.salaryDay) &&
    Array.isArray(value.regularItems) && value.regularItems.every(isRegularItem) && uniqueIds(value.regularItems) &&
    Array.isArray(value.checks) && value.checks.every(isCheck) && uniqueIds(value.checks);
}

export function loadBusiness() {
  let text;
  try {
    text = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return { status: 'blocked', business: createEmptyBusiness() };
  }
  if (text === null) return { status: 'ready', business: createEmptyBusiness() };
  try {
    const business = JSON.parse(text);
    if (isBusiness(business)) return { status: 'ready', business };
  } catch {
    // Recovery is explicit: never overwrite an unreadable record while opening the app.
  }
  return { status: 'unreadable', business: createEmptyBusiness() };
}

export function saveBusiness(business) {
  try {
    if (!isBusiness(business)) throw new TypeError('Cannot save invalid business records');
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(business));
    return true;
  } catch {
    return false;
  }
}

export function clearBusiness() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

