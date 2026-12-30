import { useState } from 'react';
import { useLanguage, useWords } from '../../language/language-context.jsx';
import { applyTheme, loadTheme, saveTheme, THEMES } from '../../theme/theme.js';
import { myMoneyWords } from '../my-money/my-money-words.js';
import { settingsWords } from './settings-words.js';
import '../try-decision/try-decision.css';
import './settings.css';

// Each language is named in itself.
const languages = { ar: 'العربية', en: 'English' };

export function Settings({ onStartAgain }) {
  const words = useWords(settingsWords);
  const money = useWords(myMoneyWords);
  const { language, setLanguage } = useLanguage();
  const [theme, setTheme] = useState(loadTheme);
  const [asking, setAsking] = useState(false);

  const chooseTheme = (next) => {
    setTheme(next);
    applyTheme(next);
    saveTheme(next);
  };

  return (
    <div className="settings">
      <h1>{words.heading}</h1>

      <fieldset>
        <legend>{words.appearance}</legend>
        {THEMES.map((value) => (
          <label key={value}>
            <input type="radio" name="theme" value={value} checked={theme === value} onChange={() => chooseTheme(value)} />
            {words[value]}
          </label>
        ))}
      </fieldset>

      <fieldset>
        <legend>{words.language}</legend>
        {Object.entries(languages).map(([value, name]) => (
          <label key={value} lang={value}>
            <input type="radio" name="language" value={value} checked={language === value} onChange={() => setLanguage(value)} />
            {name}
          </label>
        ))}
      </fieldset>

      <section>
        <h2>{words.data}</h2>
        <p>{words.dataNote}</p>
        {asking ? (
          <div role="group" aria-label={words.startQuestion}>
            <p><strong>{words.startQuestion}</strong></p>
            <div className="notice-actions">
              <button type="button" className="notice-action is-main" onClick={onStartAgain}>{words.erase}</button>
              <button type="button" className="notice-action" onClick={() => setAsking(false)}>{words.keep}</button>
            </div>
          </div>
        ) : (
          <button type="button" className="notice-action" onClick={() => setAsking(true)}>{money.startAgain}</button>
        )}
      </section>
    </div>
  );
}
