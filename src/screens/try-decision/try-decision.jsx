import { useState } from 'react';
import { createAmmanBakery } from '../../demo/amman-bakery.js';
import { useLanguage, useWords } from '../../language/language-context.jsx';
import { hasNumbers } from '../../storage/empty-business.js';
import { loadDecisionDraft, saveDecisionDraft } from '../../storage/decision-storage.js';
import { DecisionControls } from './decision-controls.jsx';
import { validateDecisions } from './decision-draft.js';
import { ForecastAnswer } from './forecast-answer.jsx';
import { ForecastChart } from './forecast-chart.jsx';
import { canForecast, forecastBusiness, saferPlansFor } from './forecast-input.js';
import { MonthBoxes } from './month-boxes.jsx';
import { SaferPlanCard } from './safer-plan-card.jsx';
import { tryDecisionWords } from './try-decision-words.js';
import './try-decision.css';
import './decision-controls.css';
import './safer-plan-card.css';

function tryToWorkOut(calculate) {
  try {
    return calculate();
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

  return <DecisionForecast business={business} />;
}

function DecisionForecast({ business }) {
  const { language } = useLanguage();
  const words = useWords(tryDecisionWords);
  const [saved, setSaved] = useState(() => loadDecisionDraft(business, language));
  const validation = validateDecisions(business, saved.draft);
  const baseline = tryToWorkOut(() => forecastBusiness(business));
  const hasDecisions = validation.decisions.length > 0;
  const result = hasDecisions
    ? tryToWorkOut(() => forecastBusiness(business, validation.decisions, validation.rate))
    : baseline;
  const advice = tryToWorkOut(() => saferPlansFor(business, validation.decisions, validation.rate));
  if (!baseline || !result || !advice) return <Notice message={words.failed} linkText={words.backToMoney} />;

  function changeDecision(kind, field, value) {
    const draft = { ...saved.draft, [kind]: { ...saved.draft[kind], [field]: value } };
    setSaved({ draft, status: saveDecisionDraft(draft) ? 'ready' : 'blocked' });
  }

  return (
    <div className="try-decision">
      <ForecastAnswer result={result} />
      <div className="decision-layout">
        <div className="decision-forecast">
          {hasDecisions && <div className="decision-legend">
            <span><i className="legend-line legend-baseline" aria-hidden="true" />{words.baselineLine}</span>
            <span><i className="legend-line" aria-hidden="true" />{words.decisionLine}</span>
          </div>}
          <ForecastChart result={result} baseline={hasDecisions ? baseline : undefined} safetyLimit={business.safetyLimit} />
          <MonthBoxes monthly={result.monthly} safetyLimit={business.safetyLimit} />
        </div>
        <DecisionControls business={business} draft={saved.draft} validation={validation}
          onChange={changeDecision} storageStatus={saved.status} />
        <SaferPlanCard advice={advice} business={business} purchaseMonth={saved.draft.buy.month} />
      </div>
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
