import { useLanguage, useWords } from '../language/language-context.jsx';
import { sharedWords } from '../words/shared-words.js';
import './top-bar.css';

export function TopBar({ currentScreenId }) {
  const { language, setLanguage } = useLanguage();
  const words = useWords(sharedWords);
  const otherLanguage = language === 'ar' ? 'en' : 'ar';

  const links = [
    { id: 'my-money', name: words.myMoney },
    { id: 'try-decision', name: words.tryDecision },
    { id: 'compare', name: words.compare },
  ];

  return (
    <header className="top-bar">
      <div className="top-bar-row">
        <span className="top-bar-name">{words.appName}</span>
        <nav className="top-bar-screens" aria-label={words.screensLabel}>
          {links.map(({ id, name }) => (
            <a
              key={id}
              href={`#/${id}`}
              className="top-bar-link"
              aria-current={id === currentScreenId ? 'page' : undefined}
            >
              {name}
            </a>
          ))}
        </nav>
        {/* lang makes screen readers and the font match the word shown, not the page. */}
        <button
          type="button"
          className="top-bar-language"
          lang={otherLanguage}
          onClick={() => setLanguage(otherLanguage)}
        >
          {words.otherLanguage}
        </button>
      </div>
    </header>
  );
}
