import { repeatMonthlyChecks } from '../../calculation/longer-forecast.js';
import { buildPayments, forecastMonths } from '../../calculation/payments.js';
import { toForecastInput } from './forecast-input.js';
import { salesGap } from './typed-sales.js';

// Turns the owner's screen into one question for the futures engine.
// The new worker and the bounced check are part of the shop here; only the purchase is being judged.
// learned comes from learnFromHistory(). With it, the shop's own ups and downs replace our estimates.
export function toFuturesRequest({ business, validation, riskLimit, profile, growth, monthsAhead = 6, learned = null }) {
  const purchase = validation.decisions.find(decision => decision.kind === 'buy' && decision.enabled);
  if (!purchase) return null;
  const typed = toForecastInput(business);
  const { checks, repeated } = repeatMonthlyChecks(typed.checks, typed.firstMonth, monthsAhead);
  const factor = salesGap(business, learned)?.factor ?? 1;
  const regularItems = typed.regularItems.map(item => (item.direction === 'in' && item.frequency === 'daily' ? { ...item, amount: Math.round(item.amount * factor) } : item));
  const input = { ...typed, regularItems, checks, monthsAhead };
  if (validation.rate !== undefined) input.employerSocialSecurityRate = validation.rate;
  const others = validation.decisions.filter(decision => decision.kind === 'hire' && decision.enabled);
  const wages = buildPayments(input, others).filter(payment => payment.source === 'hire')
    .map(({ date, amount }) => ({ id: `new-worker-${date}`, counterparty: 'new-worker', direction: 'out', amount, date, group: 'salaries' }));
  const bounce = validation.decisions.find(decision => decision.kind === 'bounce' && decision.enabled);
  return {
    business: { ...input, checks: [...checks, ...wages, ...(learned?.overdue ?? [])] },
    options: { ...(learned?.options ?? {}), ...(bounce ? { bouncedCheckId: bounce.checkId } : {}) },
    ...(learned ? { evidence: learned.evidence } : {}),
    repeated, purchase: { price: purchase.price }, riskLimit,
    insights: {
      chosen: { price: purchase.price, start: forecastMonths(input.firstMonth).indexOf(purchase.month), payments: purchase.paymentMode === 'installments' ? 3 : 1 },
      profile, ...(growth ? { growth } : {}),
    },
  };
}
