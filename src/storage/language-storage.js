// Kept apart from the owner's numbers, so "Start again" never changes the language.
const STORAGE_KEY = 'kashif-language';
const DEFAULT_LANGUAGE = 'ar';

export function loadLanguage() {
  try {
    const language = window.localStorage.getItem(STORAGE_KEY);
    return language === 'ar' || language === 'en' ? language : DEFAULT_LANGUAGE;
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

export function saveLanguage(language) {
  try {
    window.localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // The owner is already told on My money that this browser cannot save. The switch still works.
  }
}
