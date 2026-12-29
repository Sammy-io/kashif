import { dayLabel, dinarsRoundedDown, fillWords } from '../try-decision/forecast-labels.js';
import { monthLabel } from '../../dates/months.js';
import { toEditableDinars } from '../../money/money.js';

export function balanceLabel(words, fils) {
  return fillWords(words.money, { amount: dinarsRoundedDown(fils) });
}

export function paymentLabel(words, fils) {
  const [whole, fraction] = toEditableDinars(fils).split('.');
  const amount = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (fraction ? '.' + fraction : '');
  return fillWords(words.money, { amount: '\u2066' + amount + '\u2069' });
}

export function planTitle(plan, words, language) {
  if (plan.kind === 'skip') return words.skip;
  if (plan.kind === 'wait') return fillWords(words.wait, { month: monthLabel(plan.decision.month, language) });
  if (plan.kind === 'installments') return words.installments;
  return fillWords(words.purchase, { name: plan.decision.name, month: monthLabel(plan.decision.month, language) });
}

export function planPayment(plan, words) {
  if (!plan.decision) return '';
  if (plan.installmentAmounts) return fillWords(words.split, {
    amounts: plan.installmentAmounts.map(amount => paymentLabel(words, amount)).join(' / '),
  });
  return fillWords(plan.decision.paymentMode === 'installments' ? words.splitTotal : words.once, {
    money: paymentLabel(words, plan.decision.price),
  });
}

export function lowestLabel(result, words, language) {
  return fillWords(words.lowSummary, {
    date: dayLabel(result.lowestDay.date, language),
    money: balanceLabel(words, result.lowestDay.balance),
  });
}


