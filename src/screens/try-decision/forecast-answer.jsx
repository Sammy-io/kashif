import { useLanguage, useWords } from '../../language/language-context.jsx';
import { dayLabel, dinarsRoundedDown, dinarsRoundedUp, fillWords } from './forecast-labels.js';
import { tryDecisionWords } from './try-decision-words.js';

export function ForecastAnswer({ result }) {
  const { language } = useLanguage();
  const words = useWords(tryDecisionWords);
  const { isSafe, lowestDay, shortfall } = result;

  return (
    <h1 className={isSafe ? 'forecast-answer is-safe' : 'forecast-answer is-below'}>
      {fillWords(isSafe ? words.answerSafe : words.answerNotSafe, {
        date: dayLabel(lowestDay.date, language),
        money: fillWords(words.money, { amount: dinarsRoundedDown(lowestDay.balance) }),
        missing: dinarsRoundedUp(shortfall),
      })}
    </h1>
  );
}
