import { useLanguage, useWords } from '../language/language-context.jsx';
import { sharedWords } from '../words/shared-words.js';
import compareIcon from './icons/compare.svg';
import flaskIcon from './icons/flask.svg';
import homeIcon from './icons/home.svg';
import settingsIcon from './icons/settings.svg';
import walletIcon from './icons/wallet.svg';
import './app-shell.css';

const screens = [
  { id: 'today', word: 'today', icon: homeIcon },
  { id: 'my-money', word: 'myMoney', icon: walletIcon },
  { id: 'try-decision', word: 'tryDecision', icon: flaskIcon },
  { id: 'compare', word: 'compare', icon: compareIcon },
  { id: 'settings', word: 'settings', icon: settingsIcon },
];

// The approved mark, drawn here so its two colours can follow the theme.
function Mark() {
  return (
    <svg className="mark" width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
      <circle className="mark-disc" cx="16" cy="16" r="15" />
      <path className="mark-glyph" d="M11 9V23M22 10L13 17L22 23" />
    </svg>
  );
}

// A side menu from tablet up and a bottom bar on a phone. The same links serve both.
export function SideNav({ currentScreenId }) {
  const words = useWords(sharedWords);

  return (
    <nav className="side-nav" aria-label={words.screensLabel}>
      <a className="side-nav-mark" href="#/today" aria-label={words.appName}><Mark /></a>
      {screens.map(({ id, word, icon }) => (
        <a key={id} href={`#/${id}`} className="side-nav-link"
          aria-current={id === currentScreenId ? 'page' : undefined}>
          {/* The exported icon is used as a mask, so it takes the text colour in both themes. */}
          <span className="side-nav-icon" style={{ maskImage: `url("${icon}")` }} aria-hidden="true" />
          {words[word]}
        </a>
      ))}
    </nav>
  );
}

export function TopBar({ currentScreenId, isExample }) {
  const { language, setLanguage } = useLanguage();
  const words = useWords(sharedWords);
  const otherLanguage = language === 'ar' ? 'en' : 'ar';
  const screen = screens.find(({ id }) => id === currentScreenId);

  return (
    <header className="top-bar">
      <p className="top-bar-path">
        <strong>{words.appName}</strong>
        <span aria-hidden="true">/</span>
        <span>{words[screen.word]}</span>
      </p>
      {isExample && <span className="top-bar-note">{words.exampleData}</span>}
      {/* lang makes screen readers and the font match the word shown, not the page. */}
      <button type="button" className="top-bar-language" lang={otherLanguage}
        onClick={() => setLanguage(otherLanguage)}>
        {words.otherLanguage}
      </button>
    </header>
  );
}
