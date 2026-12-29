import { useState } from 'react';
import { useWords } from '../../language/language-context.jsx';
import { myMoneyWords } from './my-money-words.js';

export function LoadDemo({ mustAsk, standsOut, onLoad }) {
  const words = useWords(myMoneyWords);
  // "idle", then "asking", then "answered" so the keyboard lands back on the demo button.
  const [step, setStep] = useState('idle');

  if (step === 'asking') {
    return (
      <div className="replace-question" role="group" aria-labelledby="replace-question">
        <p id="replace-question">{words.replaceQuestion}</p>
        <button
          type="button"
          className="button button-solid"
          onClick={() => {
            setStep('answered');
            onLoad();
          }}
        >
          {words.replaceYes}
        </button>
        <button type="button" className="button" autoFocus onClick={() => setStep('answered')}>
          {words.replaceNo}
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      className={standsOut ? 'button button-solid' : 'button'}
      autoFocus={step === 'answered'}
      onClick={() => (mustAsk ? setStep('asking') : onLoad())}
    >
      {words.loadDemo}
    </button>
  );
}
