import { createAmmanBakery } from '../../demo/amman-bakery.js';
import { useLanguage, useWords } from '../../language/language-context.jsx';
import { hasNumbers } from '../../storage/empty-business.js';
import { ForecastAnswer } from './forecast-answer.jsx';
import { ForecastChart } from './forecast-chart.jsx';
import { canForecast, forecastBusiness } from './forecast-input.js';
import { MonthBoxes } from './month-boxes.jsx';
import { tryDecisionWords } from './try-decision-words.js';
import './try-decision.css';

function readForecast(business) {
  try {
    return forecastBusiness(business);
  } catch (error) {
    // The owner sees a plain message. The exact reason is for us.
    console.error(error);
    return null;
  }
}

export function TryDecision({ business, storageStatus, onBusinessChange }) {
  const { language } = useLanguage();
  const words = useWords(tryDecisionWords);

  if (!canForecast(business)) {
    // The demo would wipe a half-filled My money, so it is only offered when nothing is there.
    if (hasNumbers(business)) {
      return <Notice message={words.missingNumbers} linkText={words.addMoney} />;
    }
    return (
      <Notice
        message={storageStatus === 'unreadable' ? words.unreadable : words.noNumbers}
        linkText={words.addMoney}
      >
        <button
          type="button"
          className="notice-action"
          onClick={() => onBusinessChange(createAmmanBakery(language))}
        >
          {words.loadDemo}
        </button>
      </Notice>
    );
  }

  const result = readForecast(business);
  if (!result) return <Notice message={words.failed} linkText={words.backToMoney} />;

  return (
    <div className="try-decision">
      <ForecastAnswer result={result} />
      <ForecastChart result={result} safetyLimit={business.safetyLimit} />
      <MonthBoxes monthly={result.monthly} safetyLimit={business.safetyLimit} />
    </div>
  );
}

function Notice({ message, linkText, children }) {
  const words = useWords(tryDecisionWords);

  return (
    <>
      <h1>{words.heading}</h1>
      <p>{message}</p>
      <div className="notice-actions">
        <a className="notice-action is-main" href="#/my-money">
          {linkText}
        </a>
        {children}
      </div>
    </>
  );
}
