import { useState } from 'react';
import { useWords } from '../../language/language-context.jsx';
import { CheckRow } from './check-row.jsx';
import { myMoneyWords } from './my-money-words.js';
import { useLines } from './use-lines.js';

const blankCheck = { who: '', direction: 'in', amount: null, date: '' };
const AFTER_EVERY_DATE = '9999';

export function ChecksList({ checks, firstMonth, onChecksChange }) {
  const words = useWords(myMoneyWords);
  const { lines, addButtonRef, isNew, add, save, remove } = useLines(
    checks,
    blankCheck,
    onChecksChange,
  );
  // The check being edited keeps its place until the owner leaves it.
  // Otherwise the row would jump away in the middle of typing a date.
  const [editing, setEditing] = useState(null);

  const sortDate = (check) =>
    (check.id === editing?.id ? editing.date : check.date) || AFTER_EVERY_DATE;
  const sorted = [...lines].sort((a, b) => {
    if (sortDate(a) === sortDate(b)) return 0;
    return sortDate(a) < sortDate(b) ? -1 : 1;
  });

  return (
    <section>
      <h2>{words.checks}</h2>
      {sorted.length === 0 ? (
        <p className="ledger-empty">{words.noChecks}</p>
      ) : (
        <>
          <div className="ledger-head check-columns" aria-hidden="true">
            <span>{words.who}</span>
            <span>{words.amount}</span>
            <span>{words.date}</span>
            <span>{words.direction}</span>
          </div>
          <ul className="ledger">
            {sorted.map((check) => (
              <CheckRow
                key={check.id}
                check={check}
                firstMonth={firstMonth}
                isNew={isNew(check.id)}
                onSave={save}
                onRemove={() => remove(check.id)}
                onEnter={() => {
                  if (editing?.id !== check.id) setEditing({ id: check.id, date: check.date });
                }}
                onLeave={() => setEditing(null)}
              />
            ))}
          </ul>
        </>
      )}
      <button type="button" className="button" ref={addButtonRef} onClick={add}>
        {words.addCheck}
      </button>
    </section>
  );
}
