import { useLanguage, useWords } from '../../language/language-context.jsx';
import { describeAdvice } from './safer-plan-labels.js';
import { tryDecisionWords } from './try-decision-words.js';

export function SaferPlanCard({ advice, business, purchaseMonth }) {
  const { language } = useLanguage();
  const words = useWords(tryDecisionWords);
  const card = describeAdvice({ advice, business, purchaseMonth, words, language });
  if (!card) return null;

  return (
    <section className="safer-plan" aria-labelledby="safer-plan-heading">
      <h2 id="safer-plan-heading">{card.heading}</h2>
      {card.message && <p>{card.message}</p>}
      {card.whyNot && <p>{card.whyNot}</p>}
      {card.wait && (
        <>
          <p>{card.wait.why}</p>
          <p className="safer-plan-lowest">{card.wait.lowestDay}</p>
        </>
      )}
      {card.parts && (
        <div className="safer-plan-other">
          <p>{card.parts.intro}</p>
          <h3>{card.parts.title}</h3>
          <p className="safer-plan-lowest">{card.parts.lowestDay}</p>
        </div>
      )}
    </section>
  );
}
