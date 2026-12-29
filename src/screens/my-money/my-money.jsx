import { useRef, useState } from 'react';
import { createAmmanBakery, isUntouchedDemo } from '../../demo/amman-bakery.js';
import { useLanguage, useWords } from '../../language/language-context.jsx';
import { hasNumbers } from '../../storage/empty-business.js';
import { ChecksList } from './checks-list.jsx';
import { LoadDemo } from './load-demo.jsx';
import { myMoneyWords } from './my-money-words.js';
import { StartingFields } from './starting-fields.jsx';
import { UsualMonth } from './usual-month.jsx';
import './my-money.css';

export function MyMoney({ business, storageStatus, onBusinessChange, onStartAgain }) {
  const words = useWords(myMoneyWords);
  const { language } = useLanguage();
  const formRef = useRef(null);
  // Counting demo loads gives the form a new key, which clears anything half typed.
  const [demoLoads, setDemoLoads] = useState(0);

  const isFilled = hasNumbers(business);
  const canSeeForecast = business.cashAtStart !== null && business.safetyLimit !== null;

  const change = (changes) => onBusinessChange({ ...business, ...changes });

  const loadDemo = () => {
    onBusinessChange(createAmmanBakery(language));
    setDemoLoads(demoLoads + 1);
  };

  const seeForecast = () => {
    // A value marked wrong is not in the saved numbers. Leaving now would hide that.
    const wrongField = formRef.current.querySelector('[aria-invalid="true"]');
    if (wrongField) {
      wrongField.focus();
      return;
    }
    window.location.hash = '#/try-decision';
  };

  if (storageStatus === 'unreadable') {
    return (
      <div className="my-money">
        <h1>{words.heading}</h1>
        <p role="alert">{words.cannotRead}</p>
        <div className="button-row">
          <button type="button" className="button" onClick={onStartAgain}>
            {words.startAgain}
          </button>
          <LoadDemo mustAsk={false} standsOut onLoad={loadDemo} />
        </div>
      </div>
    );
  }

  return (
    <div className="my-money">
      {storageStatus === 'blocked' && (
        <p className="save-warning" role="alert">
          {words.cannotSave}
        </p>
      )}
      <h1>{words.heading}</h1>
      <LoadDemo
        mustAsk={isFilled && !isUntouchedDemo(business)}
        standsOut={!isFilled}
        onLoad={loadDemo}
      />
      <div key={demoLoads} ref={formRef}>
        <StartingFields business={business} onChange={change} />
        <UsualMonth
          items={business.regularItems}
          onItemsChange={(regularItems) => change({ regularItems })}
        />
        <ChecksList
          checks={business.checks}
          firstMonth={business.firstMonth}
          onChecksChange={(checks) => change({ checks })}
        />
      </div>
      <div className="button-row forecast-row">
        <button
          type="button"
          className="button button-solid"
          disabled={!canSeeForecast}
          aria-describedby={canSeeForecast ? undefined : 'forecast-reason'}
          onClick={seeForecast}
        >
          {words.seeForecast}
        </button>
        {!canSeeForecast && <p id="forecast-reason">{words.needStartingNumbers}</p>}
      </div>
    </div>
  );
}
