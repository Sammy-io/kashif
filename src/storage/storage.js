import { DEMO_BUSINESS } from "./demoData.js";

const STORAGE_KEY = "kashif_business_v1";

function sortChecks(checks) {
  return [...(checks || [])].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

function normalizeBusiness(business) {
  return {
    ...business,
    expenses: business.expenses || [],
    incomingChecks: sortChecks(business.incomingChecks),
    outgoingChecks: sortChecks(business.outgoingChecks),
  };
}

export function loadBusiness() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return normalizeBusiness(structuredClone(DEMO_BUSINESS));
    return normalizeBusiness(JSON.parse(raw));
  } catch (err) {
    return normalizeBusiness(structuredClone(DEMO_BUSINESS));
  }
}

export function saveBusiness(business) {
  const normalized = normalizeBusiness(business);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
  return normalized;
}

export function resetToDemo() {
  return saveBusiness(structuredClone(DEMO_BUSINESS));
}

export function hasCustomData(business) {
  return (
    JSON.stringify(normalizeBusiness(business)) !==
    JSON.stringify(normalizeBusiness(DEMO_BUSINESS))
  );
}

// Incoming checks
export function toggleCheckBounced(business, checkId) {
  return saveBusiness({
    ...business,
    incomingChecks: business.incomingChecks.map((chk) =>
      chk.id === checkId ? { ...chk, bounced: !chk.bounced } : chk,
    ),
  });
}

export function addIncomingCheck(business, check) {
  return saveBusiness({
    ...business,
    incomingChecks: [
      ...business.incomingChecks,
      { ...check, bounced: Boolean(check.bounced) },
    ],
  });
}

export function updateIncomingCheck(business, checkId, updates) {
  return saveBusiness({
    ...business,
    incomingChecks: business.incomingChecks.map((chk) =>
      chk.id === checkId ? { ...chk, ...updates } : chk,
    ),
  });
}

export function removeIncomingCheck(business, checkId) {
  return saveBusiness({
    ...business,
    incomingChecks: business.incomingChecks.filter((chk) => chk.id !== checkId),
  });
}

// Outgoing checks
export function addOutgoingCheck(business, check) {
  return saveBusiness({
    ...business,
    outgoingChecks: [...business.outgoingChecks, check],
  });
}

export function updateOutgoingCheck(business, checkId, updates) {
  return saveBusiness({
    ...business,
    outgoingChecks: business.outgoingChecks.map((chk) =>
      chk.id === checkId ? { ...chk, ...updates } : chk,
    ),
  });
}

export function removeOutgoingCheck(business, checkId) {
  return saveBusiness({
    ...business,
    outgoingChecks: business.outgoingChecks.filter((chk) => chk.id !== checkId),
  });
}

// Usual monthly expenses
export function addExpense(business, expense) {
  return saveBusiness({
    ...business,
    expenses: [...business.expenses, expense],
  });
}

export function updateExpense(business, expenseId, updates) {
  return saveBusiness({
    ...business,
    expenses: business.expenses.map((exp) =>
      exp.id === expenseId ? { ...exp, ...updates } : exp,
    ),
  });
}

export function removeExpense(business, expenseId) {
  return saveBusiness({
    ...business,
    expenses: business.expenses.filter((exp) => exp.id !== expenseId),
  });
}
