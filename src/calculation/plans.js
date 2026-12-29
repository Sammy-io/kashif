// Ways to pay for a purchase. Every plan becomes a list of { month, amount }, so the engine
// never needs to know whether it came from cash, a supplier, a BNPL app or a bank.

const FILS = 1000;

/** The choices offered when the owner has no real offers yet. */
export const DEFAULT_OFFERS = [1, 2, 3, 4, 6].map(payments => ({ id: `split-${payments}`, payments }));

/** Only offered when the forecast is long enough to see the whole year of payments. */
const YEARLY_OFFER = { id: 'split-12', payments: 12 };
// Looking a year ahead checks later payments. It does not mean waiting a year to buy.
const START_MONTHS = 6;

const offersFor = monthCount => (monthCount >= YEARLY_OFFER.payments ? [...DEFAULT_OFFERS, YEARLY_OFFER] : DEFAULT_OFFERS);

/**
 * Offer or plan fields, all optional except payments:
 *   payments      number of equal payments after any down payment
 *   downPayment   share of the price paid on the start month, 0 to below 1
 *   fee           flat charge on the financed part, 0.05 means 5%
 *   yearlyRate    interest on the remaining debt, 0.12 means 12% a year
 *   setupCost     one-time cost in fils, paid on the start month
 *   everyMonths   months between payments, normally 1
 *   graceMonths   months before the first payment. 1 when there is a down payment, otherwise 0
 * Use fee or yearlyRate, not both.
 */
export function paymentSchedule(plan) {
  const { price, start, payments, downPayment = 0, fee = 0, yearlyRate = 0, setupCost = 0, everyMonths = 1 } = plan;
  const graceMonths = plan.graceMonths ?? (downPayment > 0 ? 1 : 0);
  const now = (price * downPayment + setupCost) / FILS;
  const financed = (price * (1 - downPayment)) / FILS;
  // Paying everything on day one is not credit, so it carries no charge.
  const isCash = payments === 1 && graceMonths === 0;
  let each = (financed * (1 + (isCash ? 0 : fee))) / payments;
  if (yearlyRate > 0 && !isCash) {
    const rate = (yearlyRate / 12) * everyMonths;
    const debtAtFirstPayment = financed * (1 + yearlyRate / 12) ** graceMonths;
    // Equal payments that clear the debt exactly, the first one due at the end of the grace period.
    each = (debtAtFirstPayment * rate) / ((1 + rate) * (1 - (1 + rate) ** -payments));
  }
  const schedule = now > 0 ? [{ month: start, amount: now }] : [];
  for (let k = 0; k < payments; k++) schedule.push({ month: start + graceMonths + k * everyMonths, amount: each });
  return schedule;
}

export const totalCost = plan => paymentSchedule(plan).reduce((sum, { amount }) => sum + amount, 0);

/** Splits a plan's cost into what falls inside the forecast and what is still owed after it. */
export function coverage(plan, monthCount) {
  const owedAfter = paymentSchedule(plan).filter(({ month }) => month >= monthCount).reduce((sum, { amount }) => sum + amount, 0);
  return { owedAfter, fullyChecked: owedAfter === 0 };
}

export function buildPlans({ price, fee = 0, offers }, monthCount) {
  return (offers ?? offersFor(monthCount)).flatMap(offer => {
    if (offer.maxPrice !== undefined && price > offer.maxPrice) return [];
    return Array.from({ length: Math.min(monthCount, START_MONTHS) }, (_, start) => ({ fee, ...offer, price, start }));
  });
}
