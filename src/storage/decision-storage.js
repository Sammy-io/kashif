import { createDecisionDraft, isDecisionDraft } from '../screens/try-decision/decision-draft.js';

const STORAGE_KEY = 'kashif-decisions';

// Stored separately so experimenting with decisions never overwrites actual financial records.
export function loadDecisionDraft(business, language) {
  const draft = createDecisionDraft(business, language);
  let text;
  try {
    text = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return { draft, status: 'blocked' };
  }
  if (text === null) return { draft, status: 'ready' };
  try {
    const saved = JSON.parse(text);
    if (isDecisionDraft(saved)) return { draft: saved, status: 'ready' };
  } catch {
    // Corrupt input gets a visible warning rather than being silently restored.
  }
  return { draft, status: 'unreadable' };
}

export function saveDecisionDraft(draft) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function clearDecisionDraft() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
