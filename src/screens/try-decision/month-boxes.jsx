import { useLanguage, useWords } from '../../language/language-context.jsx';
import { dinarsRoundedDown, fillWords, monthName } from './forecast-labels.js';
import { tryDecisionWords } from './try-decision-words.js';

export function MonthBoxes({ monthly, safetyLimit }) {
  const { language } = useLanguage();
  const words = useWords(tryDecisionWords);

  return (
    <section>
      <h2 className="month-boxes-heading">{words.monthsHeading}</h2>
      <ul className="month-boxes">
        {monthly.map(({ month, lowestBalance }) => {
          const isBelow = lowestBalance < safetyLimit;
          return (
            <li key={month} className={isBelow ? 'month-box is-below' : 'month-box'}>
              <span className="month-box-name">{monthName(month, language)}</span>
              <span className="month-box-amount">
                {fillWords(words.money, { amount: dinarsRoundedDown(lowestBalance) })}
              </span>
              <span className="month-box-state">{isBelow ? words.belowLimit : words.safe}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
