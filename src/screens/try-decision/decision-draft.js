import { employmentCost, forecastMonths } from '../../calculation/payments.js';
import { isUntouchedDemo } from '../../demo/amman-bakery.js';
import { parseDinars } from '../../money/money.js';
import { tryDecisionWords } from './try-decision-words.js';

export function incomingChecks(business) {
  const months = forecastMonths(business.firstMonth);
  return business.checks.filter(check => check.direction === 'in' && months.includes(check.date.slice(0, 7)))
    .sort((a, b) => a.date.localeCompare(b.date));
}

// Demo defaults make the pitch one tap; real business owners enter their own amounts.
export function createDecisionDraft(business, language) {
  const demo = isUntouchedDemo(business);
  return {
    buy: { enabled: false, name: demo ? tryDecisionWords.demoEquipment[language] : '', price: demo ? '4500' : '', month: business.firstMonth, paymentMode: 'once' },
    hire: { enabled: false, salary: demo ? '350' : '', firstSalaryMonth: business.firstMonth, rate: String(business.socialSecurityRate / 100) },
    bounce: { enabled: false, checkId: incomingChecks(business)[0]?.id ?? '' },
  };
}

export function isDecisionDraft(value) {
  const strings = (object, fields) => object && typeof object.enabled === 'boolean' && fields.every(field => typeof object[field] === 'string');
  return Boolean(strings(value?.buy, ['name', 'price', 'month', 'paymentMode']) &&
    ['once', 'installments'].includes(value.buy.paymentMode) &&
    strings(value?.hire, ['salary', 'firstSalaryMonth', 'rate']) &&
    strings(value?.bounce, ['checkId']));
}

function positiveAmount(input, errors, key) {
  if (/^\s*[-\u2212]/.test(input)) {
    errors[key] = 'positiveAmount';
    return null;
  }
  const result = parseDinars(input);
  if (result.problem || result.fils === 0) {
    errors[key] = result.problem ?? 'positiveAmount';
    return null;
  }
  return result.fils;
}

export function parseEmployerRate(input) {
  const result = parseDinars(input);
  if (result.problem || result.fils > 100_000 || result.fils % 10 !== 0) return null;
  return result.fils / 1000;
}

// Invalid enabled drafts are never sent to the calculator. Other valid choices remain active.
export function validateDecisions(business, draft) {
  const decisions = [];
  const errors = {};
  const months = forecastMonths(business.firstMonth);
  let rate;
  let monthlyCost = null;

  if (draft.buy.enabled) {
    const price = positiveAmount(draft.buy.price, errors, 'price');
    const name = draft.buy.name.trim();
    if (!name) errors.name = 'requiredName';
    if (!months.includes(draft.buy.month)) errors.month = 'chooseMonth';
    if (price !== null && name && !errors.month) {
      decisions.push({ kind: 'buy', enabled: true, name, price, month: draft.buy.month, paymentMode: draft.buy.paymentMode });
    }
  }

  if (draft.hire.enabled) {
    const salary = positiveAmount(draft.hire.salary, errors, 'salary');
    const enteredRate = parseEmployerRate(draft.hire.rate);
    if (enteredRate === null) errors.rate = 'invalidRate';
    else rate = enteredRate;
    if (!months.includes(draft.hire.firstSalaryMonth)) errors.firstSalaryMonth = 'chooseMonth';
    if (salary !== null && enteredRate !== null) monthlyCost = employmentCost(salary, enteredRate);
    if (monthlyCost !== null && !errors.firstSalaryMonth) {
      decisions.push({ kind: 'hire', enabled: true, salary, firstSalaryMonth: draft.hire.firstSalaryMonth });
    }
  }

  if (draft.bounce.enabled) {
    if (!incomingChecks(business).some(check => check.id === draft.bounce.checkId)) {
      errors.checkId = 'chooseCheck';
    } else {
      decisions.push({ kind: 'bounce', enabled: true, checkId: draft.bounce.checkId });
    }
  }

  return { decisions, errors, rate, monthlyCost };
}


// Only untouched defaults follow the business. An enabled or edited decision keeps its inputs
// and receives a validation message if its month or check no longer exists.
export function adaptDecisionDefaults(draft, previous, business) {
  let next = draft;
  const update = (kind, value) => { next = { ...next, [kind]: { ...next[kind], ...value } }; };
  if (previous.firstMonth !== business.firstMonth) {
    if (!draft.buy.enabled && draft.buy.month === previous.firstMonth) update('buy', { month: business.firstMonth });
    if (!draft.hire.enabled && draft.hire.firstSalaryMonth === previous.firstMonth) update('hire', { firstSalaryMonth: business.firstMonth });
  }
  if (!draft.bounce.enabled) {
    const checks = incomingChecks(business);
    if (!checks.some(check => check.id === draft.bounce.checkId)) {
      const checkId = checks[0]?.id ?? '';
      if (checkId !== draft.bounce.checkId) update('bounce', { checkId });
    }
  }
  return next;
}
