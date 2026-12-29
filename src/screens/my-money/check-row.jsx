import { ammanBakeryNames } from '../../demo/amman-bakery-names.js';
import { useWords } from '../../language/language-context.jsx';
import { AmountField } from './amount-field.jsx';
import { Field } from './field.jsx';
import { myMoneyWords } from './my-money-words.js';
import { useLineDraft } from './use-line-draft.js';
import { isCheckDate, isCompleteCheck, isOutsideForecast } from './validate.js';

export function CheckRow({ check, firstMonth, isNew, onSave, onRemove, onEnter, onLeave }) {
  const words = useWords(myMoneyWords);
  const demoNames = useWords(ammanBakeryNames);
  const { draft, showErrors, change, rename, handleBlur } = useLineDraft(
    check,
    isCompleteCheck,
    onSave,
    onLeave,
  );
  const who = draft.demoName ? demoNames[draft.demoName] : draft.who;
  const hasDate = isCheckDate(draft.date);

  return (
    <li className="ledger-row check-columns" onFocus={onEnter} onBlur={handleBlur}>
      <Field
        label={words.who}
        error={showErrors && who.trim() === '' ? words.whoNeeded : undefined}
      >
        {(attributes) => (
          <input
            {...attributes}
            type="text"
            autoComplete="off"
            autoFocus={isNew}
            value={who}
            onChange={(event) => rename({ who: event.target.value })}
          />
        )}
      </Field>
      <AmountField
        label={words.amount}
        value={draft.amount}
        showError={showErrors}
        onChange={(amount) => change({ amount })}
      />
      <Field
        label={words.date}
        hint={
          hasDate && isOutsideForecast(draft.date, firstMonth) ? words.outsideForecast : undefined
        }
        error={showErrors && !hasDate ? words.dateNeeded : undefined}
      >
        {(attributes) => (
          <input
            {...attributes}
            type="date"
            value={draft.date}
            onChange={(event) => change({ date: event.target.value })}
          />
        )}
      </Field>
      <Field label={words.direction}>
        {(attributes) => (
          <select
            {...attributes}
            value={draft.direction}
            onChange={(event) => change({ direction: event.target.value })}
          >
            <option value="in">{words.toMe}</option>
            <option value="out">{words.iWroteIt}</option>
          </select>
        )}
      </Field>
      <button
        type="button"
        className="remove-button"
        aria-label={words.removeNamed.replace('{name}', () => `${who} ${draft.date}`.trim())}
        onClick={onRemove}
      >
        {words.remove}
      </button>
    </li>
  );
}
