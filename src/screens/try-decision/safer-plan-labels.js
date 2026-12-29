import { ammanBakeryNames } from '../../demo/amman-bakery-names.js';
import { dayLabel, dinarsRoundedDown, dinarsRoundedUp, fillWords, monthName } from './forecast-labels.js';

const FILS_PER_DINAR = 1000;

const inWords = (amount, words) => fillWords(words.money, { amount });

// Demo lines follow the language on screen. The owner's own names stay as typed.
function paymentName(payment, business, words, language) {
  if (payment.source === 'hire') return words.workerSalary;
  const line = payment.source === 'check'
    ? business.checks.find((check) => check.id === payment.sourceId)
    : business.regularItems.find((item) => payment.source === 'regular' && item.name === payment.description);
  return ammanBakeryNames[line?.demoName]?.[language] ?? payment.description;
}

function whyNot({ failure, business, purchaseMonth, words, language }) {
  const { date, balance, payment } = failure;
  const values = {
    month: monthName(purchaseMonth, language),
    date: dayLabel(date, language),
    money: inWords(dinarsRoundedDown(balance), words),
  };
  if (!payment) return fillWords(words.whyNotNoPayment, values);
  return fillWords(words.whyNot, {
    ...values,
    payment: paymentName(payment, business, words, language),
    amount: inWords(dinarsRoundedUp(payment.amount), words),
  });
}

function lowestDay(result, words, language) {
  return fillWords(words.planLowestDay, {
    date: dayLabel(result.lowestDay.date, language),
    money: inWords(dinarsRoundedDown(result.lowestDay.balance), words),
  });
}

function waitPlan(plan, cashWhenWaitEnds, words, language) {
  const month = monthName(plan.decision.month, language);
  const inParts = plan.decision.paymentMode === 'installments';
  return {
    title: fillWords(inParts ? words.waitUntilInParts : words.waitUntil, { month }),
    why: fillWords(words.whyWait, { month, cash: inWords(dinarsRoundedDown(cashWhenWaitEnds), words) }),
    lowestDay: lowestDay(plan.result, words, language),
  };
}

function partsPlan(plan, words, language) {
  // 1,000 does not split into three equal whole amounts, so the card must not promise an exact one.
  const [first, , last] = plan.installmentAmounts;
  const isExact = first === last && first % FILS_PER_DINAR === 0;
  return {
    intro: fillWords(words.startingIn, { month: monthName(plan.decision.month, language) }),
    title: fillWords(isExact ? words.payMonthly : words.payAboutMonthly, {
      money: inWords(dinarsRoundedUp(last), words),
    }),
    lowestDay: lowestDay(plan.result, words, language),
  };
}

// Turns the calculation's answer into the card's text. Null means there is no card to show.
export function describeAdvice({ advice, business, purchaseMonth, words, language }) {
  const { status, plans, failure, cashWhenWaitEnds, withoutPurchaseResult } = advice;
  if (status === 'not-needed') return null;
  if (status === 'baseline-unsafe') {
    const { date, balance } = withoutPurchaseResult.lowestDay;
    const message = fillWords(words.unsafeWithoutPurchase, {
      date: dayLabel(date, language),
      money: inWords(dinarsRoundedDown(balance), words),
    });
    return { heading: words.saferPlan, message, whyNot: null, wait: null, parts: null };
  }

  const reason = whyNot({ failure, business, purchaseMonth, words, language });
  if (status === 'no-safe-plan') {
    return { heading: words.noSafeMonth, message: words.noSafePlan, whyNot: reason, wait: null, parts: null };
  }
  if (status !== 'available') throw new Error(`Unknown safer plan status: ${status}`);

  const waiting = plans.find((plan) => plan.kind === 'wait');
  const inParts = plans.find((plan) => plan.kind === 'installments');
  const wait = waiting ? waitPlan(waiting, cashWhenWaitEnds, words, language) : null;
  return {
    heading: wait ? wait.title : words.saferPlan,
    message: null,
    whyNot: reason,
    wait,
    parts: inParts ? partsPlan(inParts, words, language) : null,
  };
}
