import { isCalendarDate } from '../dates/valid-date.js';

const STORAGE_KEY = 'kashif-history';
const isFils = value => Number.isSafeInteger(value) && value >= 0;

const isHistory = value => Array.isArray(value?.sales) && Array.isArray(value.checks) &&
  value.sales.every(day => isCalendarDate(day?.date) && isFils(day.amount)) &&
  new Set(value.sales.map(day => day.date)).size === value.sales.length &&
  value.checks.every(check => isCalendarDate(check?.due) && isFils(check.amount) && (check.arrived === null || isCalendarDate(check.arrived)));

// Kept apart from the typed numbers: past records are optional and never edit them.
export function loadHistory() {
  try {
    const history = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
    return isHistory(history) ? history : null;
  } catch {
    return null; // Without records the engine uses its estimates, and the screen says so.
  }
}

export function saveHistory(history) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    return true;
  } catch {
    return false;
  }
}

export function clearHistory() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
