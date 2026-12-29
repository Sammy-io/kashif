import { DEMO_BUSINESS } from "./demoData.js";

const STORAGE_KEY = "kashif_business_v1";

export function loadBusiness() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEMO_BUSINESS);
    return JSON.parse(raw);
  } catch (err) {
    return structuredClone(DEMO_BUSINESS);
  }
}

export function saveBusiness(business) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(business));
  return business;
}

export function resetToDemo() {
  const fresh = structuredClone(DEMO_BUSINESS);
  saveBusiness(fresh);
  return fresh;
}

export function toggleCheckBounced(business, checkId) {
  const updated = {
    ...business,
    incomingChecks: business.incomingChecks.map((chk) =>
      chk.id === checkId ? { ...chk, bounced: !chk.bounced } : chk,
    ),
  };
  return saveBusiness(updated);
}

export function addIncomingCheck(business, check) {
  const updated = {
    ...business,
    incomingChecks: [...business.incomingChecks, check],
  };
  return saveBusiness(updated);
}

export function removeIncomingCheck(business, checkId) {
  const updated = {
    ...business,
    incomingChecks: business.incomingChecks.filter((chk) => chk.id !== checkId),
  };
  return saveBusiness(updated);
}
