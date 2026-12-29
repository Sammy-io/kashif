import { useWords } from '../../language/language-context.jsx';
import { hasNumbers } from '../../storage/empty-business.js';
import { DecisionControls } from './decision-controls.jsx';
import { DecisionInsights } from './decision-insights.jsx';
import { SaferPlanCard } from './safer-plan-card.jsx';
import { validateDecisions } from './decision-draft.js';
import { ForecastAnswer } from './forecast-answer.jsx';
import { ForecastChart } from './forecast-chart.jsx';
import { canForecast, forecastBusiness } from './forecast-input.js';
import { MonthBoxes } from './month-boxes.jsx';
import { tryDecisionWords } from './try-decision-words.js';
import './try-decision.css';
import './decision-controls.css';

function readForecast(business, decisions, rate) {
  try {
    return forecastBusiness(business, decisions, rate);
  } catch (error) {
    // The owner sees a plain message. The exact reason is for us.
    console.error(error);
    return null;
  }
}

export function TryDecision({ business, onLoadDemo, onCompare, decisionState, onDecisionChange }) {

  const words = useWords(tryDecisionWords);

  if (!canForecast(business)) {
    // The demo would wipe a half-filled My money, so it is only offered when nothing is there.
    if (hasNumbers(business)) {
      return <Notice message={words.missingNumbers} linkText={words.addMoney} />;
    }
    return (
      <Notice
        message={words.noNumbers}
        linkText={words.addMoney}
      >
        <button
          type="button"
          className="notice-action"
          onClick={onLoadDemo}
        >
          {words.loadDemo}
        </button>
      </Notice>
    );
  }

  return <DecisionForecast business={business} onCompare={onCompare} saved={decisionState} onDecisionChange={onDecisionChange} />;
}

function DecisionForecast({ business, onCompare, saved, onDecisionChange }) {

  const words = useWords(tryDecisionWords);

  const validation = validateDecisions(business, saved.draft);
  const baseline = readForecast(business);
  const hasDecisions = validation.decisions.length > 0;
  const result = hasDecisions ? readForecast(business, validation.decisions, validation.rate) : baseline;
  if (!baseline || !result) return <Notice message={words.failed} linkText={words.backToMoney} error />;

  function changeDecision(kind, field, value) {
    const draft = { ...saved.draft, [kind]: { ...saved.draft[kind], [field]: value } };
    onDecisionChange(draft);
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
        <div><DecisionControls business={business} draft={saved.draft} validation={validation}
          onChange={changeDecision} storageStatus={saved.status} />
          <SaferPlanCard business={business} validation={validation} draft={saved.draft} onCompare={onCompare} result={result} />
        </div>
      </div>
      <DecisionInsights business={business} validation={validation} />
    </div>
  );
}

function Notice({ message, linkText, children, error = false }) {
  const words = useWords(tryDecisionWords);

  return (
    <>
      <h1>{words.heading}</h1>
      <p role={error ? 'alert' : undefined}>{message}</p>
      <div className="notice-actions">
        <a className="notice-action is-main" href="#/my-money">
          {linkText}
        </a>
        {children}
      </div>
    </>
  );
}



