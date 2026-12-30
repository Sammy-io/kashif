import { useWords } from '../language/language-context.jsx';
import { sharedWords } from '../words/shared-words.js';
import { myMoneyWords } from './my-money/my-money-words.js';
import { tryDecisionWords } from './try-decision/try-decision-words.js';
import { compareWords } from './compare/compare-words.js';
import './screen-states.css';

export function ScreenLoading({ screenId }) {
  const shared = useWords(sharedWords);
  const money = useWords(myMoneyWords);
  const decision = useWords(tryDecisionWords);
  const compare = useWords(compareWords);
  const heading = { compare: compare.heading, 'try-decision': decision.heading, today: shared.today, settings: shared.settings }[screenId] ?? (screenId === 'my-money' ? money.heading : shared.appName);
  return <section className="screen-loading" aria-busy="true" aria-label={shared.loading}>
    <h1>{heading}</h1>
    <p role="status" className="loading-label">{shared.loading}</p>
    {screenId === 'my-money' && <>
      <div className="loading-two" aria-hidden="true">
        <div><span>{money.cash}</span><div className="loading-field" /></div>
        <div><span>{money.safetyLimit}</span><div className="loading-field" /></div>
      </div>
      <h2>{money.usualMonth}</h2>
      <div aria-hidden="true" className="loading-ledger"><div /><div /><div /></div>
      <h2>{money.checks}</h2>
      <div aria-hidden="true" className="loading-ledger"><div /><div /></div>
    </>}
    {screenId === 'try-decision' && <>
      <div className="loading-chart" aria-hidden="true" />
      <div className="loading-months" aria-hidden="true">{Array.from({length:6},(_,i)=><div key={i} />)}</div>
    </>}
    {screenId === 'compare' && <table className="compare-table">
      <thead><tr><th /><th scope="col">{compare.original}</th><th scope="col">{compare.alternative}</th></tr></thead>
      <tbody>{[compare.what,compare.lowestDay,compare.lowestAmount,compare.daysBelow,compare.closing].map(label=>
        <tr key={label}><th scope="row">{label}</th><td /><td /></tr>)}</tbody>
    </table>}
  </section>;
}

export function StorageRecovery({ screenId, onStartAgain, onLoadDemo }) {
  const shared = useWords(sharedWords);
  const money = useWords(myMoneyWords);
  const decision = useWords(tryDecisionWords);
  const compare = useWords(compareWords);
  const heading = { compare: compare.heading, 'try-decision': decision.heading, today: shared.today, settings: shared.settings }[screenId] ?? (screenId === 'my-money' ? money.heading : shared.appName);
  return <section className="storage-recovery">
    <h1>{heading}</h1>
    <p role="alert">{money.cannotRead}</p>
    <div className="notice-actions">
      <button type="button" className="notice-action" onClick={onStartAgain}>{money.startAgain}</button>
      <button type="button" className="notice-action is-main" onClick={onLoadDemo}>{money.loadDemo}</button>
    </div>
  </section>;
}

export function StorageWarning({ businessStatus, decisionStatus }) {
  const money = useWords(myMoneyWords);
  const decision = useWords(tryDecisionWords);
  if (businessStatus !== 'blocked' && decisionStatus !== 'blocked') return null;
  return <p className="global-save-warning" role="alert">
    {businessStatus === 'blocked' ? money.cannotSave : decision.decisionStorageBlocked}
  </p>;
}

