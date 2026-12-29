import { addMonths, currentMonth, firstDayLabel, monthLabel } from '../../dates/months.js';
import { useLanguage, useWords } from '../../language/language-context.jsx';
import { AmountField } from './amount-field.jsx';
import { Field } from './field.jsx';
import { myMoneyWords } from './my-money-words.js';

const MONTHS_OFFERED = 13;

function monthChoices(chosenMonth) {
  const thisMonth = currentMonth();
  const months = Array.from({ length: MONTHS_OFFERED }, (_, index) => addMonths(thisMonth, index));
  // Numbers saved long ago may start in a month that is no longer offered.
  return months.includes(chosenMonth) ? months : [chosenMonth, ...months].sort();
}

export function StartingFields({ business, onChange }) {
  const words = useWords(myMoneyWords);
  const { language } = useLanguage();
  const cashHint = words.cashHint.replace('{date}', firstDayLabel(business.firstMonth, language));

  return (
    <section className="starting-fields">
      <AmountField
        className="field-large"
        label={words.cash}
        hint={business.cashAtStart === null ? `${cashHint}. ${words.cashExample}` : cashHint}
        value={business.cashAtStart}
        allowZero
        onChange={(cashAtStart) => onChange({ cashAtStart })}
      />
      <AmountField
        className="field-large"
        label={words.safetyLimit}
        hint={
          business.safetyLimit === null
            ? `${words.safetyLimitHint}. ${words.safetyLimitExample}`
            : words.safetyLimitHint
        }
        value={business.safetyLimit}
        allowZero
        onChange={(safetyLimit) => onChange({ safetyLimit })}
      />
      <Field label={words.firstMonth} className="first-month">
        {(attributes) => (
          <select
            {...attributes}
            value={business.firstMonth}
            onChange={(event) => onChange({ firstMonth: event.target.value })}
          >
            {monthChoices(business.firstMonth).map((month) => (
              <option key={month} value={month}>
                {monthLabel(month, language)}
              </option>
            ))}
          </select>
        )}
      </Field>
    </section>
  );
}
