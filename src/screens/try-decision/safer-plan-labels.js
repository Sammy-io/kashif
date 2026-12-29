import { ammanBakeryNames } from '../../demo/amman-bakery-names.js';
import { dayLabel, fillWords, monthName } from './forecast-labels.js';
import { balanceLabel, paymentLabel } from '../compare/compare-format.js';

// Keep user-entered names unchanged. Only known demo records follow the language setting.
function paymentName(payment, business, words, language) {
  if (payment.source === 'hire') return words.workerSalary;
  if (payment.source === 'check') {
    const check = business.checks.find(item => item.id === payment.sourceId);
    return ammanBakeryNames[check?.demoName]?.[language] ?? payment.description;
  }
  if (payment.source === 'regular') {
    const matches = business.regularItems.filter(item => item.name === payment.description &&
      item.direction === 'out' && item.amount === payment.amount);
    if (matches.length === 1) return ammanBakeryNames[matches[0].demoName]?.[language] ?? payment.description;
  }
  return payment.description;
}

export function describeAdvice({ advice, business, words, language }) {
  if (!advice || advice.status === 'not-needed') return null;
  if (advice.status === 'baseline-unsafe') {
    const { date, balance } = advice.withoutPurchaseResult.firstUnsafeDay;
    return {
      baselineWarning: fillWords(words.unsafeWithoutPurchase, {
        date: dayLabel(date, language), money: balanceLabel(words, balance),
      }),
      whyNot: null, wait: null,
    };
  }

  const { failure, purchase, plans, cashWhenWaitEnds } = advice;
  // The balance is the day's net result, not the effect of one payment in isolation.
  const values = {
    month: monthName(purchase.month, language),
    date: dayLabel(failure.date, language),
    money: balanceLabel(words, failure.balance),
  };
  const whyNot = failure.payment
    ? fillWords(words.whyNot, { ...values,
        payment: paymentName(failure.payment, business, words, language),
        amount: paymentLabel(words, failure.payment.amount),
      })
    : fillWords(words.whyNotNoPayment, values);

  const waiting = plans.find(plan => plan.kind === 'wait');
  const wait = waiting ? {
    title: fillWords(waiting.decision.paymentMode === 'installments' ? words.waitUntilInParts : words.waitUntil, {
      month: monthName(waiting.decision.month, language),
    }),
    why: cashWhenWaitEnds === null
      ? words.whyWaitNoCash
      : fillWords(words.whyWait, {
          month: monthName(waiting.decision.month, language),
          cash: balanceLabel(words, cashWhenWaitEnds),
        }),
  } : null;
  return { baselineWarning: null, whyNot, wait };
}

