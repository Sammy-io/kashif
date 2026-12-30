// Light, dark or follow the device. Kept apart from the owner's numbers, like the language.
const STORAGE_KEY = 'kashif-theme';
export const THEMES = ['light', 'dark', 'system'];

export function loadTheme() {
  try {
    const theme = window.localStorage.getItem(STORAGE_KEY);
    return THEMES.includes(theme) ? theme : 'system';
  } catch {
    return 'system';
  }
}

export function applyTheme(theme, root = document.documentElement) {
  if (theme === 'light' || theme === 'dark') root.setAttribute('data-theme', theme);
  else root.removeAttribute('data-theme');
}

export function saveTheme(theme) {
  try {
    window.localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // The choice still works until the page is closed.
  }
}
