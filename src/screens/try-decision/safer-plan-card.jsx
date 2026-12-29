import { useLanguage, useWords } from '../../language/language-context.jsx';
import { purchasePlans } from '../../calculation/comparison.js';
import { compareWords } from '../compare/compare-words.js';
import { planTitle, planPayment, lowestLabel } from '../compare/compare-format.js';
import { toForecastInput } from './forecast-input.js';
import '../compare/compare.css';

export function SaferPlanCard({ business, validation, draft, onCompare, result }) {
  const { language } = useLanguage();
  const words = useWords(compareWords);
  if (result.isSafe || !validation.decisions.some(d => d.kind === 'buy' && d.enabled)) return null;
  let response;
  try {
    const input = toForecastInput(business);
    if (validation.rate !== undefined) input.employerSocialSecurityRate = validation.rate;
    response = purchasePlans(input, validation.decisions);
  } catch (error) {
    console.error(error);
    return <p role="alert">{words.failed}</p>;
  }

  return (
    <section className="safer-plan-card" aria-labelledby="safer-plan-heading">
      <h2 id="safer-plan-heading">{words.cardHeading}</h2>
      {response.plans.length ? response.plans.map(plan => (
        <div className="safer-plan-option" key={plan.kind}>
          <h3>{planTitle(plan, words, language)}</h3>
          <p>{planPayment(plan, words)}</p>
          <p className="compare-safe">{lowestLabel(plan.result, words, language)}</p>
          <button className="notice-action" type="button" onClick={() => onCompare(draft, plan.kind)}>{words.compare}</button>
        </div>
      )) : <>
        <p>{response.status === 'baseline-unsafe' ? words.baselineUnsafe : words.noPlan}</p>
        <button className="notice-action" type="button" onClick={() => onCompare(draft, 'skip')}>{words.compare}</button>
      </>}
    </section>
  );
}

