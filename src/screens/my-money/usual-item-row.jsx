import { ammanBakeryNames } from '../../demo/amman-bakery-names.js';
import { useWords } from '../../language/language-context.jsx';
import { AmountField } from './amount-field.jsx';
import { Field } from './field.jsx';
import { myMoneyWords } from './my-money-words.js';
import { useLineDraft } from './use-line-draft.js';
import { isCompleteItem } from './validate.js';

const days = Array.from({ length: 31 }, (_, index) => index + 1);

export function UsualItemRow({ item, isNew, onSave, onRemove }) {
  const words = useWords(myMoneyWords);
  const demoNames = useWords(ammanBakeryNames);
  const { draft, showErrors, change, rename, handleBlur } = useLineDraft(
    item,
    isCompleteItem,
    onSave,
  );
  const name = draft.demoName ? demoNames[draft.demoName] : draft.name;
  const nameError = showErrors && name.trim() === '' ? words.nameNeeded : undefined;

  const changeHowOften = (howOften) => {
    change({ howOften, dayOfMonth: howOften === 'every-day' ? null : (draft.dayOfMonth ?? 1) });
  };

  return (
    <li className="ledger-row item-columns" onBlur={handleBlur}>
      <Field label={words.name} error={nameError}>
        {(attributes) => (
          <input
            {...attributes}
            type="text"
            autoComplete="off"
            autoFocus={isNew}
            value={name}
            onChange={(event) => rename({ name: event.target.value })}
          />
        )}
      </Field>
      <AmountField
        label={words.amount}
        value={draft.amount}
        showError={showErrors}
        onChange={(amount) => change({ amount })}
      />
      <Field label={words.when}>
        {(attributes) => (
          <select
            {...attributes}
            value={draft.howOften}
            onChange={(event) => changeHowOften(event.target.value)}
          >
            <option value="every-day">{words.everyDay}</option>
            <option value="once-a-month">{words.onceAMonth}</option>
          </select>
        )}
      </Field>
      {draft.howOften === 'once-a-month' && (
        <Field label={words.dayOfMonth} className="day-field">
          {(attributes) => (
            <select
              {...attributes}
              value={draft.dayOfMonth}
              onChange={(event) => change({ dayOfMonth: Number(event.target.value) })}
            >
              {days.map((day) => (
                <option key={day} value={day}>
                  {day}
                </option>
              ))}
            </select>
          )}
        </Field>
      )}
      <button
        type="button"
        className="remove-button"
        aria-label={words.removeNamed.replace('{name}', () => name)}
        onClick={onRemove}
      >
        {words.remove}
      </button>
    </li>
  );
}
