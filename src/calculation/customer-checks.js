// Decides whether each incoming check arrives on time, late or never.
// Correlated checks use a one-factor Gaussian copula: failures bunch together, but each
// check still fails exactly as often as the owner's late and returned rates say.

export function normalShareBelow(z) {
  // Abramowitz and Stegun 26.2.17, accurate to about 0.0000001.
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const tail = Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI) *
    t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z >= 0 ? 1 - tail : tail;
}

/**
 * link.badMonth: how much a bad sales month also makes customers pay late, 0 to 1.
 * link.sameCustomer: how much one customer's checks fail together, 0 to 1.
 */
export function createCheckLuck(checks, link, random) {
  const badMonth = link?.badMonth ?? 0;
  const sameCustomer = link?.sameCustomer ?? 0;
  if (badMonth + sameCustomer === 0) return { startFuture() {}, luckFor: () => random.uniform() };

  const customers = [...new Set(checks.map(check => check.counterparty))];
  const habits = new Map();
  const own = Math.sqrt(1 - badMonth - sameCustomer);
  return {
    startFuture() { for (const customer of customers) habits.set(customer, random.normal()); },
    luckFor: (check, monthMood) => normalShareBelow(
      Math.sqrt(badMonth) * monthMood + Math.sqrt(sameCustomer) * habits.get(check.counterparty) + own * random.normal(),
    ),
  };
}
