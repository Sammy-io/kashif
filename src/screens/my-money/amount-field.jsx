import { useState } from 'react';
import { flushSync } from 'react-dom';
import { useWords } from '../../language/language-context.jsx';
import { formatWholeDinars, toEditableDinars } from '../../money/money.js';
import { Field } from './field.jsx';
import { myMoneyWords } from './my-money-words.js';
import { checkAmount } from './validate.js';

// `value` is whole fils or null. onChange only ever receives a correct amount, so a mistake
// stays on screen with its message while the last correct amount stays saved.
export function AmountField({ value, onChange, allowZero = false, showError = false, ...field }) {
  const words = useWords(myMoneyWords);
  // null means "not being edited": show the saved amount in whole dinars.
  const [typed, setTyped] = useState(null);
  const [leftWithError, setLeftWithError] = useState(false);
  const [edited, setEdited] = useState(false);

  const savedText = value === null ? '' : toEditableDinars(value);
  const { error } = checkAmount(typed ?? savedText, allowZero);
  const visibleError = error && (edited || leftWithError || showError) ? words[error] : undefined;

  const enter = (event) => {
    const input = event.currentTarget;
    // Swapping "4,500" for the exact "4500" drops the browser's selection, and a new amount
    // would then be added to the old one. So swap at once and select it again.
    flushSync(() => setTyped(typed ?? savedText));
    input.select();
  };

  const change = (text) => {
    setTyped(text);
    setEdited(true);
    const { fils } = checkAmount(text, allowZero);
    if (fils !== undefined) onChange(fils);
  };

  const leave = () => {
    setLeftWithError(Boolean(error));
    if (!error) setTyped(null);
  };

  return (
    <Field {...field} error={visibleError}>
      {(attributes) => (
        <span className="amount-box">
          <input
            {...attributes}
            className="amount-input"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={typed ?? (value === null ? '' : formatWholeDinars(value))}
            onFocus={enter}
            onChange={(event) => change(event.target.value)}
            onBlur={leave}
          />
          <span className="amount-currency">{words.currency}</span>
        </span>
      )}
    </Field>
  );
}

