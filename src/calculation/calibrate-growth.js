// Learns how purchases really turn out, from purchases that already happened.
// With few of them the answer stays close to our starting guesses.

export const GROWTH_GUESSES = { benefitSwing: 0.3, underperformChance: 0.2, underperformShare: 0.5 };
const PRIOR_PURCHASES = 10;
const DISAPPOINTING = 0.75; // Less than three quarters of what the owner expected.

/** outcomes: [{ expected, actual }] extra monthly sales in fils, before and after the purchase. */
export function calibrateGrowth(outcomes, start = GROWTH_GUESSES) {
  for (const { expected, actual } of outcomes) {
    if (!(Number.isFinite(expected) && expected > 0 && Number.isFinite(actual) && actual >= 0)) throw new RangeError('each purchase needs expected above 0 and actual of 0 or more');
  }
  const ratios = outcomes.map(({ expected, actual }) => actual / expected);
  const bad = ratios.filter(ratio => ratio < DISAPPOINTING);
  const good = ratios.filter(ratio => ratio >= DISAPPOINTING).map(Math.log);
  const sum = values => values.reduce((total, value) => total + value, 0);
  const middle = good.length ? sum(good) / good.length : 0;
  const spread = sum(good.map(value => (value - middle) ** 2));
  const blend = (total, count, guess) => (total + guess * PRIOR_PURCHASES) / (count + PRIOR_PURCHASES);
  return {
    benefitSwing: Math.sqrt(blend(spread, Math.max(0, good.length - 1), start.benefitSwing ** 2)),
    underperformChance: blend(bad.length, ratios.length, start.underperformChance),
    underperformShare: blend(sum(bad), bad.length, start.underperformShare),
    purchases: ratios.length, confidence: ratios.length < 10 ? 'estimates-only' : ratios.length < 30 ? 'low' : 'fair',
  };
}
