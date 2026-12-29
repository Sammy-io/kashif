import { createEmptyBusiness } from './empty-business.js';

const STORAGE_KEY = 'kashif-business';

const isText = (value) => typeof value === 'string';
const isFils = (value) => Number.isSafeInteger(value) && value >= 0;
const isFilsOrBlank = (value) => value === null || isFils(value);
const isDay = (value) => Number.isInteger(value) && value >= 1 && value <= 31;
const isDirection = (value) => value === 'in' || value === 'out';

function isRegularItem(item) {
  return (
    isText(item?.id) &&
    isText(item.name) &&
    isDirection(item.direction) &&
    isFils(item.amount) &&
    (item.howOften === 'every-day' ||
      (item.howOften === 'once-a-month' && isDay(item.dayOfMonth)))
  );
}

function isCheck(check) {
  return (
    isText(check?.id) &&
    isText(check.who) &&
    isDirection(check.direction) &&
    isFils(check.amount) &&
    /^\d{4}-\d{2}-\d{2}$/.test(check.date)
  );
}

// Damaged numbers would give a wrong forecast without any warning, so they count as unreadable.
function isBusiness(value) {
  return (
    isFilsOrBlank(value?.cashAtStart) &&
    isFilsOrBlank(value.safetyLimit) &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(value.firstMonth) &&
    isFils(value.socialSecurityRate) &&
    isDay(value.salaryDay) &&
    Array.isArray(value.regularItems) &&
    value.regularItems.every(isRegularItem) &&
    Array.isArray(value.checks) &&
    value.checks.every(isCheck)
  );
}

// status: "ready", "unreadable" (something is saved but damaged) or "blocked" (no storage here).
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
    // Text that is not JSON is reported below, the same way as damaged numbers.
  }
  return { status: 'unreadable', business: createEmptyBusiness() };
}

// Returns false when the browser refuses, so the owner can be warned.
export function saveBusiness(business) {
  try {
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
