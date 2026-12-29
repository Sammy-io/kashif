import { useLanguage, useWords } from '../../language/language-context.jsx';
import { compareWords } from '../compare/compare-words.js';
import { planTitle, planPayment, lowestLabel } from '../compare/compare-format.js';
import { saferPlansFor } from './forecast-input.js';
import { describeAdvice } from './safer-plan-labels.js';
import { tryDecisionWords } from './try-decision-words.js';
import '../compare/compare.css';

export function SaferPlanCard({ business, validation, draft, onCompare, result }) {
  const { language } = useLanguage();
  const words = useWords(compareWords);
  const adviceWords = useWords(tryDecisionWords);
  if (result.isSafe || !validation.decisions.some(d => d.kind === 'buy' && d.enabled)) return null;
  let response, explanation;
  try {
    response = saferPlansFor(business, validation.decisions, validation.rate);
    explanation = describeAdvice({ advice: response, business, words: adviceWords, language });
  } catch (error) {
    console.error(error);
    return <p role="alert">{words.failed}</p>;
  }
  if (!explanation) return null;

  return (
    <section className="safer-plan-card" aria-labelledby="safer-plan-heading">
      <h2 id="safer-plan-heading">{words.cardHeading}</h2>
      {explanation.whyNot && <p>{explanation.whyNot}</p>}
      {response.plans.length ? response.plans.map(plan => (
        <div className="safer-plan-option" key={plan.kind}>
          <h3>{plan.kind === 'wait' ? explanation.wait.title : planTitle(plan, words, language)}</h3>
          {plan.kind === 'wait' && <p>{explanation.wait.why}</p>}
          <p>{planPayment(plan, words)}</p>
          <p className="compare-safe">{lowestLabel(plan.result, words, language)}</p>
          <button className="notice-action" type="button" onClick={() => onCompare(draft, plan.kind)}>{words.compare}</button>
        </div>
      )) : <>
        <p>{explanation.baselineWarning ?? words.noPlan}</p>
        <button className="notice-action" type="button" onClick={() => onCompare(draft, 'skip')}>{words.compare}</button>
      </>}
    </section>
  );
}

