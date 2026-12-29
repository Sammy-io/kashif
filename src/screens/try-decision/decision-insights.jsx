import { useMemo, useState } from 'react';
import { learnFromHistory } from '../../calculation/shop-history.js';
import { useFutures } from '../../calculation/use-futures.js';
import { useLanguage, useWords } from '../../language/language-context.jsx';
import { ammanBakeryNames } from '../../demo/amman-bakery-names.js';
import { clearHistory, loadHistory, saveHistory } from '../../storage/history-storage.js';
import { fillWords } from './forecast-labels.js';
import { createSentences } from './insight-sentences.js';
import { salesGap } from './typed-sales.js';
import { START_GUESSES, readGrowth, readGuesses } from './growth-guesses.js';
import { historyWords } from './history-words.js';
import { insightWords } from './insight-words.js';
import { PastSales } from './past-sales.jsx';
import { toFuturesRequest } from './futures-request.js';
import './decision-insights.css';

// The advice above already is the balanced choice, so it is not repeated here.
const OPTION_ORDER = ['safest', 'cheapest', 'earliest', 'highestReturn', 'withoutFinancing', 'withReserve'];
const DRIVERS_SHOWN = 4;
const GUESSES = ['years', 'ramp', 'disappoint'];

export function DecisionInsights({ business, validation }) {
  const { language } = useLanguage();
  const words = useWords(insightWords);
  const more = useWords(historyWords);
  const [riskLimit, setRiskLimit] = useState(0.1);
  const [profile, setProfile] = useState('balanced');
  const [extraSales, setExtraSales] = useState('');
  const [margin, setMargin] = useState('');
  const [guesses, setGuesses] = useState(START_GUESSES);
  const [monthsAhead, setMonthsAhead] = useState(6);
  const [history, setHistory] = useState(loadHistory);
  const [isHistorySaved, setIsHistorySaved] = useState(true);
  const learned = useMemo(() => (history ? learnFromHistory(history, business.firstMonth, monthsAhead) : null), [history, business.firstMonth, monthsAhead]);
  const request = useMemo(
    () => toFuturesRequest({ business, validation, riskLimit, profile, growth: readGrowth(extraSales, margin, guesses), monthsAhead, learned }),
    [business, JSON.stringify(validation), riskLimit, profile, extraSales, margin, guesses, monthsAhead, learned],
  );
  const { status, insights } = useFutures(request);
  if (!request) return null;
  const say = createSentences({ words, language, firstMonth: business.firstMonth });
  const { affordability, ranges, recommendation, alternatives, stress, drivers, returns } = insights;
  const gap = salesGap(business, learned);
  const nameOf = who => ammanBakeryNames[business.checks.find(check => check.who === who)?.demoName]?.[language] ?? who;
  const changeHistory = next => { setHistory(next); setIsHistorySaved(next ? saveHistory(next) : clearHistory()); };
  const isBusy = status === 'working' || (status === 'ready' && !insights.done);

  return (
    <section className={status === 'working' ? 'insights is-old' : 'insights'} aria-labelledby="insights-heading" aria-busy={isBusy}>
      <h2 id="insights-heading">{words.heading}</h2>
      <p>{words.intro}</p>
      <div className="insights-settings">
        <label>{words.riskLimit}
          <select value={riskLimit} onChange={event => setRiskLimit(Number(event.target.value))}>
            {[0.05, 0.1, 0.2].map(value => <option key={value} value={value}>{value * 100}</option>)}
          </select>
        </label>
        <label>{words.profile}
          <select value={profile} onChange={event => setProfile(event.target.value)}>
            {['conservative', 'balanced', 'growth'].map(value => <option key={value} value={value}>{words[value]}</option>)}
          </select>
        </label>
        <label>{more.monthsAhead}
          <select value={monthsAhead} onChange={event => setMonthsAhead(Number(event.target.value))}>
            {[6, 12].map(value => <option key={value} value={value}>{more[`months${value}`]}</option>)}
          </select>
        </label>
      </div>
      {gap && <p className="insights-problem">{fillWords(more.different, { typed: say.money(gap.typed), real: say.money(gap.real) })}</p>}
      {monthsAhead > 6 && <p className="insights-note">{request.repeated.length ? fillWords(more.repeated, { names: request.repeated.map(nameOf).join(words.separator) }) : more.noneRepeated}</p>}
      <p className="insights-status" role="status">{status === 'failed' ? words.failed : isBusy ? words.working : ''}</p>

      {affordability && <p className={affordability.estimatedRisk <= riskLimit ? 'insights-risk is-safe' : 'insights-risk is-below'}>
        <strong>{say.risk(affordability.estimatedRisk)}</strong>{ranges && <span> {say.range(ranges)}</span>}
      </p>}

      <div className="insights-grid">
        {recommendation && <Part title={words.adviceHeading}><p>{say.advice(recommendation)}</p></Part>}
        {affordability && <Part title={words.affordHeading}>{say.affordability(affordability).map(line => <p key={line}>{line}</p>)}</Part>}
        {alternatives && OPTION_ORDER.some(name => alternatives[name]) && <Part title={words.optionsHeading}>
          <dl>{say.options(alternatives, OPTION_ORDER).map(({ key, name, text }) => <div key={key}><dt>{name}</dt><dd>{text}</dd></div>)}</dl>
          {alternatives.dominatedAlternatives.length > 0 && <p className="insights-note">{fillWords(words.dropped, { count: alternatives.dominatedAlternatives.length })}</p>}
        </Part>}
        {stress && <Part title={words.stressHeading}>
          {stress.status === 'already-at-risk' ? <p>{words.stressAlready}</p> : <>
            <p>{words.stressIntro}</p>
            <ul>{stress.results.filter(result => result.status === 'found').map(result => <li key={result.id}>{say.stress(result)}</li>)}</ul>
          </>}
        </Part>}
        {drivers && <Part title={words.driversHeading}>
          <dl>{drivers.rankedDrivers.filter(driver => driver.direction === 'raises-risk' && !driver.isDecision).slice(0, DRIVERS_SHOWN).map(driver => {
            const { name, effect, action } = say.driver(driver, business);
            return <div key={driver.id}><dt>{name}</dt><dd>{effect} {action}</dd></div>;
          })}</dl>
        </Part>}
        <Part title={words.returnsHeading}>
          <p>{words.returnsHint}</p>
          <div className="insights-settings">
            <label>{words.extraSales}<input inputMode="decimal" value={extraSales} onChange={event => setExtraSales(event.target.value)} /></label>
            <label>{words.margin}<input inputMode="decimal" value={margin} onChange={event => setMargin(event.target.value)} /></label>
          </div>
          {returns && say.returns(returns).map(line => <p key={line}>{line}</p>)}
          {extraSales && margin && <>
            <p className="insights-note">{more.guesses}</p>
            <div className="insights-settings">
              {GUESSES.map(name => <label key={name}>{more[name]}<input inputMode="numeric" value={guesses[name]} onChange={event => setGuesses({ ...guesses, [name]: event.target.value })} /></label>)}
            </div>
            {!readGuesses(guesses) && <p role="alert" className="insights-problem">{more.badGuess}</p>}
          </>}
        </Part>
        <Part title={more.heading}>
          <PastSales business={business} history={history} learned={learned} saved={isHistorySaved} onChange={changeHistory} />
        </Part>
      </div>
    </section>
  );
}

function Part({ title, children }) {
  return <section className="insights-part"><h3>{title}</h3>{children}</section>;
}
