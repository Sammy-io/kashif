import { useState } from 'react';
import { useLanguage, useWords } from '../../language/language-context.jsx';
import { sharedWords } from '../../words/shared-words.js';
import { comparePurchase } from '../../calculation/comparison.js';
import { tryDecisionWords } from '../try-decision/try-decision-words.js';
import { validateDecisions } from '../try-decision/decision-draft.js';
import { canForecast, toForecastInput } from '../try-decision/forecast-input.js';
import { ForecastChart } from '../try-decision/forecast-chart.jsx';
import { dayLabel, dinarsRoundedUp, fillWords } from '../try-decision/forecast-labels.js';
import { monthLabel, addMonths } from '../../dates/months.js';
import { compareWords } from './compare-words.js';
import { balanceLabel, paymentLabel, planTitle, planPayment } from './compare-format.js';
import './compare.css';
import '../try-decision/try-decision.css';

export function Compare({ business, decisionState, comparisonKind }) {
  const { language } = useLanguage();
  const words = useWords(compareWords);
  const shared = useWords(sharedWords);
  const decisionWords = useWords(tryDecisionWords);
  const [printFailed, setPrintFailed] = useState(false);

  if (!canForecast(business)) return <CompareNotice words={words} message={words.empty} />;

  if (decisionState.status === 'unreadable') return <CompareNotice words={words} message={decisionWords.decisionStorageUnreadable} error />;

  let report, validation, input;
  try {
    const draft = decisionState.draft;
    validation = validateDecisions(business, draft);
    if (!validation.decisions.some(d => d.kind === 'buy' && d.enabled)) {
      return <CompareNotice words={words} message={draft.buy.enabled ? words.invalid : words.empty} />;
    }
    input = toForecastInput(business);
    if (validation.rate !== undefined) input.employerSocialSecurityRate = validation.rate;
    report = comparePurchase(input, validation.decisions, comparisonKind);
  } catch (error) {
    console.error(error);
    return <CompareNotice words={words} message={words.failed} error />;
  }
  const { original, alternative, status } = report;
  const date = new Intl.DateTimeFormat(language === 'ar' ? 'ar-JO-u-nu-latn' : 'en-GB', { dateStyle: 'medium' }).format(new Date());
  const columns = [original, alternative];
  const rows = [
    [words.what, plan => <><strong>{planTitle(plan, words, language)}</strong><small>{planPayment(plan, words)}</small>
      {plan.kind === 'wait' && <small>{plan.decision.name}</small>}
      {plan.kind === 'installments' && <small>{monthLabel(plan.decision.month, language)} — {plan.decision.name}</small>}</>],
    [words.lowestDay, plan => dayLabel(plan.metrics.lowestDay.date, language)],
    [words.lowestAmount, plan => <><strong className={plan.metrics.isSafe ? 'compare-safe' : 'compare-unsafe'}>{balanceLabel(words, plan.metrics.lowestDay.balance)}</strong>
      <small>{plan.metrics.isSafe ? words.safe : words.unsafe}</small></>],
    [words.daysBelow, plan => plan.metrics.daysBelow],
    [words.closing, plan => balanceLabel(words, plan.metrics.closingBalance)],
  ];

  let explanation = words.noPlanSkip;
  if (alternative.kind === 'wait') explanation = fillWords(words.waitSafe, { month: monthLabel(alternative.decision.month, language) });
  else if (alternative.kind === 'installments') explanation = words.splitSafe;
  else if (status === 'not-needed') explanation = words.alreadySafe;
  else if (status === 'baseline-unsafe') explanation = words.baselineUnsafe;

  function printReport() {
    try {
      if (typeof window.print !== 'function') throw new Error('Print unavailable');
      window.print();
      setPrintFailed(false);
    } catch (error) {
      console.error(error);
      setPrintFailed(true);
    }
  }

  return (
    <article className="compare-report">
      <header>
        <p className="compare-brand">{shared.appName}</p>
        <h1>{words.heading}</h1>
        <p className="compare-date">{fillWords(words.date, { date })}</p>
      </header>
      {Object.keys(validation.errors).length > 0 && <p role="status">{words.incomplete}</p>}
      <table className="compare-table">
        <thead><tr><th scope="col"></th><th scope="col">{words.original}</th><th scope="col">{words.alternative}</th></tr></thead>
        <tbody>
          {rows.map(([label, render]) => <tr key={label}><th scope="row">{label}</th>{columns.map(plan => <td key={plan.kind}>{render(plan)}</td>)}</tr>)}
        </tbody>
      </table>
      <section className="compare-chart">
        <div className="compare-legend">
          <span><i className="compare-line" />{words.original}</span>
          <span><i className="compare-line compare-line-alt" />{words.alternative}</span>
        </div>
        <ForecastChart result={original.result} baseline={alternative.result} safetyLimit={input.safetyLimit} />
      </section>
      <p className={alternative.metrics.isSafe ? 'compare-safe compare-explanation' : 'compare-unsafe compare-explanation'}>{explanation}</p>
      <ReportBasis input={input} decisions={validation.decisions} words={words} language={language} />
      <p className="compare-disclaimer">{words.disclaimer}</p>
      <div className="notice-actions compare-actions">
        <button type="button" className="notice-action is-main" onClick={printReport}>{words.print}</button>
        <a className="notice-action" href="#/try-decision">{words.back}</a>
      </div>
      {printFailed && <p role="alert" className="compare-actions">{words.printError}</p>}
    </article>
  );
}

function ReportBasis({ input, decisions, words, language }) {
  const rows = [
    [words.cash, balanceLabel(words, input.startingBalance)],
    [words.limit, fillWords(words.money, { amount: dinarsRoundedUp(input.safetyLimit) })],
    [words.period, fillWords(words.periodValue, {
      first: monthLabel(input.firstMonth, language),
      last: monthLabel(addMonths(input.firstMonth, 5), language),
    })],
    [words.records, fillWords(words.recordsValue, { items: input.regularItems.length, checks: input.checks.length })],
  ];
  const other = decisions.filter(d => d.kind !== 'buy' && d.enabled).map(d => {
    if (d.kind === 'hire') return fillWords(words.hire, { salary: paymentLabel(words, d.salary),
      rate: input.employerSocialSecurityRate, month: monthLabel(d.firstSalaryMonth, language) });
    const check = input.checks.find(c => c.id === d.checkId);
    return fillWords(words.bounce, { who: check.counterparty, money: paymentLabel(words, check.amount), date: dayLabel(check.date, language) });
  });
  return <section className="compare-basis">
    <h2>{words.details}</h2>
    <dl>{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    {other.length > 0 && <><h3>{words.other}</h3><ul>{other.map(text => <li key={text}>{text}</li>)}</ul></>}
  </section>;
}

function CompareNotice({ words, message, error = false }) {
  return <section><h1>{words.heading}</h1><p role={error ? 'alert' : undefined}>{message}</p>
    <a href="#/try-decision" className="notice-action is-main">{words.back}</a>
  </section>;
}




