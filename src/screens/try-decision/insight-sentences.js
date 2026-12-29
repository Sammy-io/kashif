import { ammanBakeryNames } from '../../demo/amman-bakery-names.js';
import { addMonths } from '../../dates/months.js';
import { dinarsRoundedDown, dinarsRoundedUp, fillWords, monthName } from './forecast-labels.js';

// Turns results into sentences. The same numbers always give the same words, in both languages.
const isolate = text => `\u2066${text}\u2069`;

/** 99.7 is shown as 99 and 0.2 as 1: only a real 0 or 100 may look certain. */
export function outOf100(share) {
  const value = share * 100;
  return isolate(String(value > 99 && value < 100 ? 99 : value > 0 && value < 1 ? 1 : Math.round(value)));
}
// Rounded to 10 dinars: a simulation does not know the last dinar.
const roughly = (fils, round) => round(Math.floor(fils / 10_000) * 10_000);

export function createSentences({ words, language, firstMonth }) {
  const money = (fils, round = dinarsRoundedDown) => fillWords(words.money, { amount: round(fils) });
  const rough = fils => money(roughly(fils, value => value));
  const month = start => monthName(addMonths(firstMonth, start), language);
  const plan = ({ start, payments, price }) => (payments === 1 ? fillWords(words.planOnce, { month: month(start) })
    : fillWords(words[payments > 10 ? 'planManyParts' : 'planParts'], { month: month(start), count: isolate(String(payments)), each: money(price / payments, dinarsRoundedUp) }));

  // What the owner gains and gives up. Only differences big enough to notice are said.
  function compared({ sameAsReference, gains, sacrifices }) {
    if (sameAsReference) return words.same;
    const difference = id => {
      const found = [...gains, ...sacrifices].find(({ objective }) => objective === id);
      return found ? found.value - found.comparedWith : 0;
    };
    const waiting = difference('waiting');
    const risk = Math.round(difference('risk') * 100);
    const cost = Math.round(difference('totalCost'));
    const count = value => ({ n: isolate(String(Math.abs(value))) });
    const list = [
      waiting && (Math.abs(waiting) === 1 ? words[waiting > 0 ? 'laterOne' : 'soonerOne'] : fillWords(words[waiting > 0 ? 'later' : 'sooner'], count(waiting))),
      risk && fillWords(words[risk > 0 ? 'riskier' : 'safer'], count(risk)),
      cost && fillWords(words[cost > 0 ? 'dearer' : 'cheaper'], { money: money(Math.abs(cost) * 1000) }),
    ].filter(Boolean);
    return list.length ? fillWords(words.compared, { list: list.join(words.separator) }) : '';
  }

  return {
    plan, money,
    risk: value => fillWords(words.risk, { risk: outOf100(value) }),
    range: range => fillWords(words.riskRange, { low: outOf100(range.low), high: outOf100(range.high) }),

    affordability(result) {
      const lines = [];
      if (result.status === 'already-at-risk') lines.push(words.alreadyAtRisk);
      else if (result.status === 'incomplete-horizon') lines.push(words.unfinished);
      else if (result.maximumAffordableAmount < 10_000) lines.push(words.notAffordable);
      else {
        lines.push(fillWords(result.status === 'affordable' ? words.affordable : words.partlyAffordable, { asked: money(result.requestedAmount), max: rough(result.maximumAffordableAmount) }));
        const range = result.uncertaintyRange.assumptions;
        if (range) lines.push(fillWords(words.affordRange, { low: rough(range.low), high: rough(range.high) }));
      }
      if (result.additionalReserveRequired > 0) lines.push(fillWords(words.reserve, { reserve: money(Math.ceil(result.additionalReserveRequired / 10_000) * 10_000) }));
      return lines;
    },

    advice({ status, recommended, reasons }) {
      if (recommended) {
        return fillWords(words[status], { plan: plan(recommended.plan), risk: outOf100(recommended.risk), high: outOf100(recommended.assumptionRange?.high ?? recommended.risk) });
      }
      if (reasons.includes('only-holds-if-assumptions-hold')) return words.onlyIfRight;
      return { 'already-at-risk': words.alreadyAtRisk, 'insufficient-evidence': words.tooClose, 'incomplete-horizon': words.unfinished }[status] ?? words.noPlan;
    },

    stress({ id, unit, value }) {
      const shown = unit === 'fils' ? rough(value) : isolate(unit === 'days' ? String(value) : String(Math.floor(value * 1000 + 1e-6) / 10));
      return fillWords(words[id], { value: shown });
    },

    driver({ id, kind, adverse, impactPercentagePoints, suggestedAction, customer, amount }, business) {
      const known = business.checks.find(check => check.who === customer)?.demoName;
      const name = fillWords(words[`driver-${id}`], { customer: ammanBakeryNames[known]?.[language] ?? customer ?? '', amount: amount === undefined ? '' : rough(amount) });
      const effect = adverse ? words.surprise : id === 'starting-cash' ? words.cushion : words[kind];
      return { name, effect: fillWords(effect, { points: isolate(String(Math.max(1, Math.round(Math.abs(impactPercentagePoints))))) }), action: words[`action-${suggestedAction}`] ?? null };
    },

    /** One line per different plan. A plan that is both safest and cheapest is said once. */
    options(alternatives, order) {
      const byPlan = new Map();
      for (const name of order) {
        const candidate = alternatives[name];
        if (!candidate) continue;
        const label = name === 'withReserve' ? fillWords(words.withReserve, { reserve: money(Math.ceil(candidate.reserve / 10_000) * 10_000) }) : words[name];
        const known = byPlan.get(candidate.key);
        if (known) known.name += words.separator + label.toLocaleLowerCase(language);
        else byPlan.set(candidate.key, { key: candidate.key, name: label, text: [
          fillWords(name === 'withReserve' ? words.optionRiskNow : words.optionRisk, { plan: plan(candidate.plan), risk: outOf100(candidate.risk) }),
          compared(alternatives.tradeoffs[name]),
        ].filter(Boolean).join(' ') });
      }
      return [...byPlan.values()];
    },

    returns(result) {
      const lines = [result.status === 'loses-money' || result.paybackMonths === null ? words.neverPays
        : fillWords(words.payback, { months: isolate(String(Math.ceil(result.paybackMonths))), chance: outOf100(result.chanceToRecover) })];
      if (result.breakEvenMonthlyRevenue !== null) lines.push(fillWords(words.breakEven, { amount: money(Math.ceil(result.breakEvenMonthlyRevenue) * 1000) }));
      return [...lines, words.profitNotCash];
    },
  };
}
