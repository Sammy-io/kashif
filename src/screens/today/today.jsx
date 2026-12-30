import { buildPayments } from '../../calculation/payments.js';
import { ammanBakeryNames } from '../../demo/amman-bakery-names.js';
import { useLanguage, useWords } from '../../language/language-context.jsx';
import { hasNumbers } from '../../storage/empty-business.js';
import { validateDecisions } from '../try-decision/decision-draft.js';
import { ForecastChart } from '../try-decision/forecast-chart.jsx';
import { canForecast, forecastBusiness, toForecastInput } from '../try-decision/forecast-input.js';
import { dayLabel, dinarsRoundedDown, dinarsRoundedUp, fillWords } from '../try-decision/forecast-labels.js';
import { tryDecisionWords } from '../try-decision/try-decision-words.js';
import { sharedWords } from '../../words/shared-words.js';
import { todayWords } from './today-words.js';
import '../try-decision/try-decision.css';
import './today.css';

const PAYMENTS_SHOWN = 4;

// Untouched demo lines follow the language, as they do on the other screens.
function localized(business, language) {
  const nameOf = (line, own) => ammanBakeryNames[line.demoName]?.[language] ?? own;
  return {
    ...business,
    regularItems: business.regularItems.map((item) => ({ ...item, name: nameOf(item, item.name) })),
    checks: business.checks.map((check) => ({ ...check, who: nameOf(check, check.who) })),
  };
}

function read(business, decisionState, language) {
  try {
    const result = forecastBusiness(business);
    const payments = buildPayments(toForecastInput(localized(business, language)))
      .filter((payment) => payment.direction === 'out')
      .slice(0, PAYMENTS_SHOWN);
    let purchaseBreaksLimit = false;
    if (decisionState.status !== 'unreadable') {
      const { decisions, rate } = validateDecisions(business, decisionState.draft);
      purchaseBreaksLimit = decisions.some((d) => d.kind === 'buy' && d.enabled)
        && !forecastBusiness(business, decisions, rate).isSafe;
    }
    return { result, payments, purchaseBreaksLimit };
  } catch (error) {
    console.error(error);
    return null;
  }
}

export function Today({ business, decisionState, onLoadDemo }) {
  const { language } = useLanguage();
  const words = useWords(todayWords);
  const decisionWords = useWords(tryDecisionWords);
  const shared = useWords(sharedWords);

  if (!canForecast(business)) {
    return (
      <section>
        <h1>{shared.today}</h1>
        <p>{hasNumbers(business) ? decisionWords.missingNumbers : decisionWords.noNumbers}</p>
        <div className="notice-actions">
          <a className="notice-action is-main" href="#/my-money">{decisionWords.addMoney}</a>
          {!hasNumbers(business) &&
            <button type="button" className="notice-action" onClick={onLoadDemo}>{decisionWords.loadDemo}</button>}
        </div>
      </section>
    );
  }

  const data = read(business, decisionState, language);
  if (!data) return <p role="alert">{decisionWords.failed}</p>;

  const { result, payments, purchaseBreaksLimit } = data;
  const { isSafe, lowestDay, shortfall } = result;
  const money = (text) => fillWords(decisionWords.money, { amount: text });
  const limit = money(dinarsRoundedUp(business.safetyLimit));

  const metrics = [
    [words.opening, money(dinarsRoundedDown(business.cashAtStart))],
    [words.lowest, money(dinarsRoundedDown(lowestDay.balance)), dayLabel(lowestDay.date, language)],
    isSafe
      ? [words.buffer, money(dinarsRoundedDown(lowestDay.balance - business.safetyLimit))]
      : [words.short, money(dinarsRoundedUp(shortfall))],
    [words.limit, limit],
  ];

  return (
    <div className="today">
      <section className="today-hero">
        <p className={isSafe ? 'status-pill is-safe' : 'status-pill is-risk'}>
          {fillWords(words.from, { date: dayLabel(`${business.firstMonth}-01`, language) })}
        </p>
        <h1>{isSafe ? words.healthy : words.unhealthy}</h1>
        <p className="quiet">
          {isSafe
            ? fillWords(words.healthyDetail, { money: limit })
            : fillWords(words.unhealthyDetail, {
              date: dayLabel(lowestDay.date, language),
              money: money(dinarsRoundedUp(shortfall)),
            })}
        </p>
      </section>

      <dl className="metrics">
        {metrics.map(([label, value, note]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}{note && <small>{note}</small>}</dd>
          </div>
        ))}
      </dl>

      <section>
        <h2 className="section-title">{words.chartTitle}</h2>
        <ForecastChart result={result} safetyLimit={business.safetyLimit} />
      </section>

      {purchaseBreaksLimit && (
        <aside className="insight-banner">
          <p>{words.purchaseRisk}</p>
          <a href="#/try-decision">{words.seePlan}</a>
        </aside>
      )}

      <section className="today-upcoming">
        <h2 className="section-title">{words.upcoming}</h2>
        {payments.length === 0 ? <p className="quiet">{words.nothingUpcoming}</p> : (
          <ul>
            {payments.map((payment, index) => (
              <li key={index}>
                <span><strong>{payment.description}</strong><small>{dayLabel(payment.date, language)}</small></span>
                <strong>{money(dinarsRoundedUp(payment.amount))}</strong>
              </li>
            ))}
          </ul>
        )}
        <div className="notice-actions">
          <a className="notice-action is-main" href="#/try-decision">{words.decide}</a>
          <a className="notice-action" href="#/my-money">{words.allFinances}</a>
        </div>
      </section>
    </div>
  );
}
