import { useWords } from '../../language/language-context.jsx';
import { myMoneyWords } from './my-money-words.js';
import { useLines } from './use-lines.js';
import { UsualItemRow } from './usual-item-row.jsx';

const blankItem = { name: '', amount: null, howOften: 'once-a-month', dayOfMonth: 1 };

function ItemGroup({ title, addLabel, direction, items, onItemsChange }) {
  const words = useWords(myMoneyWords);
  const { lines, addButtonRef, isNew, add, save, remove } = useLines(
    items.filter((item) => item.direction === direction),
    { ...blankItem, direction },
    (groupItems) =>
      onItemsChange([...items.filter((item) => item.direction !== direction), ...groupItems]),
  );

  return (
    <div className="ledger-group">
      <h3>{title}</h3>
      {lines.length === 0 ? (
        <p className="ledger-empty">{words.noItems}</p>
      ) : (
        <>
          <div className="ledger-head item-columns" aria-hidden="true">
            <span>{words.name}</span>
            <span>{words.amount}</span>
            <span>{words.when}</span>
            <span>{words.dayOfMonth}</span>
          </div>
          <ul className="ledger">
            {lines.map((item) => (
              <UsualItemRow
                key={item.id}
                item={item}
                isNew={isNew(item.id)}
                onSave={save}
                onRemove={() => remove(item.id)}
              />
            ))}
          </ul>
        </>
      )}
      <button
        type="button"
        className="button"
        ref={addButtonRef}
        aria-label={addLabel}
        onClick={add}
      >
        {words.addLine}
      </button>
    </div>
  );
}

export function UsualMonth({ items, onItemsChange }) {
  const words = useWords(myMoneyWords);

  return (
    <section>
      <h2>{words.usualMonth}</h2>
      <ItemGroup
        title={words.moneyIn}
        addLabel={words.addLineIn}
        direction="in"
        items={items}
        onItemsChange={onItemsChange}
      />
      <ItemGroup
        title={words.moneyOut}
        addLabel={words.addLineOut}
        direction="out"
        items={items}
        onItemsChange={onItemsChange}
      />
    </section>
  );
}
