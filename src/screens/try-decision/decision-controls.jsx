import { forecastMonths } from '../../calculation/payments.js';
import { monthLabel } from '../../dates/months.js';
import { ammanBakeryNames } from '../../demo/amman-bakery-names.js';
import { useLanguage, useWords } from '../../language/language-context.jsx';
import { formatWholeDinars } from '../../money/money.js';
import { incomingChecks } from './decision-draft.js';
import { dayLabel, fillWords } from './forecast-labels.js';
import { tryDecisionWords } from './try-decision-words.js';

function DecisionRow({ kind, title, enabled, onChange, children }) {
  return (
    <section className="decision-row">
      <label className="decision-toggle">
        <span>{title}</span>
        <input type="checkbox" role="switch" checked={enabled}
          aria-controls={`decision-fields-${kind}`} onChange={event => onChange(event.target.checked)} />
      </label>
      {enabled && <div id={`decision-fields-${kind}`} className="decision-fields">{children}</div>}
    </section>
  );
}

function Field({ name, label, error, words, children }) {
  const id = `decision-${name}`;
  return (
    <div className="decision-field">
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': error ? `${id}-error` : undefined })}
      {error && <p className="decision-error" id={`${id}-error`} role="alert">{words[error]}</p>}
    </div>
  );
}

export function DecisionControls({ business, draft, validation, onChange, storageStatus }) {
  const { language } = useLanguage();
  const words = useWords(tryDecisionWords);
  const { errors, monthlyCost } = validation;
  const months = forecastMonths(business.firstMonth);
  const checks = incomingChecks(business);
  const change = (kind, field) => value => onChange(kind, field, value);
  const input = (kind, name, numeric = false) => (
    <Field name={name} label={words[name]} error={errors[name]} words={words}>
      {props => <input {...props} type="text" inputMode={numeric ? 'decimal' : 'text'}
        value={draft[kind][name]} onChange={event => change(kind, name)(event.target.value)} />}
    </Field>
  );
  const monthField = (kind, name) => (
    <Field name={name} label={words[name]} error={errors[name]} words={words}>
      {props => (
        <select {...props} value={months.includes(draft[kind][name]) ? draft[kind][name] : ''}
          onChange={event => change(kind, name)(event.target.value)}>
          <option value="" disabled>{words.chooseMonth}</option>
          {months.map(month => <option key={month} value={month}>{monthLabel(month, language)}</option>)}
        </select>
      )}
    </Field>
  );

  return (
    <aside className="decision-controls" aria-labelledby="decisions-heading">
      <h2 id="decisions-heading">{words.decisions}</h2>
      {storageStatus === 'blocked' && <p role="status" className="decision-notice">{words.decisionStorageBlocked}</p>}
      {storageStatus === 'unreadable' && <p role="status" className="decision-notice">{words.decisionStorageUnreadable}</p>}

      <DecisionRow kind="buy" title={words.buy} enabled={draft.buy.enabled} onChange={change('buy', 'enabled')}>
        {input('buy', 'name')}
        {input('buy', 'price', true)}
        {monthField('buy', 'month')}
        <Field name="paymentMode" label={words.paymentMode} words={words}>
          {props => (
            <select {...props} value={draft.buy.paymentMode} onChange={event => change('buy', 'paymentMode')(event.target.value)}>
              <option value="once">{words.payOnce}</option>
              <option value="installments">{words.payInParts}</option>
            </select>
          )}
        </Field>
      </DecisionRow>

      <DecisionRow kind="hire" title={words.hire} enabled={draft.hire.enabled} onChange={change('hire', 'enabled')}>
        {input('hire', 'salary', true)}
        {monthField('hire', 'firstSalaryMonth')}
        {input('hire', 'rate', true)}
        {monthlyCost !== null && (
          <p className="decision-cost">{fillWords(words.realCost, {
            money: fillWords(words.money, { amount: formatWholeDinars(monthlyCost) }),
            rate: String(validation.rate),
          })}</p>
        )}
      </DecisionRow>

      <DecisionRow kind="bounce" title={words.bounce} enabled={draft.bounce.enabled} onChange={change('bounce', 'enabled')}>
        <Field name="checkId" label={words.checkId} error={errors.checkId} words={words}>
          {props => (
            <select {...props} value={checks.some(check => check.id === draft.bounce.checkId) ? draft.bounce.checkId : ''}
              onChange={event => change('bounce', 'checkId')(event.target.value)}>
              <option value="" disabled>{checks.length ? words.chooseCheck : words.noIncomingChecks}</option>
              {checks.map(check => (
                <option key={check.id} value={check.id}>{fillWords(words.checkOption, {
                  who: ammanBakeryNames[check.demoName]?.[language] ?? check.who,
                  date: dayLabel(check.date, language),
                  money: fillWords(words.money, { amount: formatWholeDinars(check.amount) }),
                })}</option>
              ))}
            </select>
          )}
        </Field>
      </DecisionRow>
      {Object.keys(errors).length > 0 && <p role="status" className="decision-notice">{words.incompleteDecision}</p>}
    </aside>
  );
}
