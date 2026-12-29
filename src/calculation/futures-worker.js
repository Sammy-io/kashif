import { analyseDecision } from './decision-insights.js';
import { fanChart, findBestPlan, measurePlan, simulateFutures } from './futures.js';
import { warningsFor } from './futures-input.js';
import { planKey } from './plan-metrics.js';
import { riskRange } from './risk-range.js';

// Runs off the main thread so the screen never freezes. The futures stay in here:
// they are millions of numbers, and the screen only needs the answers.
const RANGE_DELAY_MS = 400;
let futures = null;
let futuresKey = '';
let latestId = 0;
const withChart = plan => ({ ...measurePlan(futures, plan), chart: fanChart(futures, plan) });
const isCurrent = id => latestId === id;

// Changing the price or the risk limit does not change the shop, so its futures are kept.
function futuresFor(business, options) {
  const key = JSON.stringify([business, options]);
  if (key !== futuresKey) { futures = simulateFutures(business, options); futuresKey = key; }
}

function fail(id, error) {
  self.postMessage({ id, type: 'error', message: error.message, problems: error.problems ?? [] });
}

// Between two parts the worker looks at its messages, so a newer request stops an old analysis.
function runInParts(id, parts, onPart) {
  setTimeout(() => {
    if (!isCurrent(id)) return;
    try {
      const { done, value } = parts.next();
      if (done) { self.postMessage({ id, type: 'insights-done' }); return; }
      onPart(...value);
      runInParts(id, parts, onPart);
    } catch (error) { fail(id, error); }
  }, 0);
}

self.onmessage = ({ data }) => {
  const { id, type } = data;
  latestId = id;
  try {
    if (type === 'plan') {
      self.postMessage({ id, type, result: withChart(data.plan) });
      return;
    }
    const { business, options = {}, purchase, riskLimit, evidence, insights } = data;
    futuresFor(business, options);
    const { offers, ...basic } = purchase;
    const found = findBestPlan(futures, purchase, riskLimit);
    const later = [1, 2, 3, 4, 5].map(start => measurePlan(futures, { ...basic, start, payments: 1 }));
    const wait = later.find(({ risk }) => risk <= riskLimit) ?? later.reduce((a, b) => (b.risk < a.risk ? b : a));
    const pick = found.best ?? found.safest;
    const plans = {
      today: { ...basic, start: 0, payments: 1 },
      fourPayments: { ...basic, start: 0, payments: 4 },
      wait: wait.plan,
      ...(pick ? { pick: pick.plan } : {}),
    };
    const brief = ({ plan, risk, totalCost, owedAfter, fullyChecked }) => ({ plan, risk, totalCost, owedAfter, fullyChecked });
    self.postMessage({
      id, type, status: found.status, warnings: warningsFor(business),
      grid: [...found.results, ...found.notFullyChecked].map(brief),
      buyNothing: withChart(null),
      cards: Object.fromEntries(Object.entries(plans).map(([name, plan]) => [name, withChart(plan)])),
    });

    const cardRanges = read => Object.fromEntries(Object.entries(plans).map(([name, plan]) => [name, { plan, ...read(plan) }]));
    // The slow part follows the answer, and is skipped if the owner is still typing.
    setTimeout(() => {
      if (!isCurrent(id)) return;
      try {
        if (!insights) {
          const ranges = riskRange(business, Object.values(plans), options, { evidence });
          const byKey = new Map(ranges.map(range => [planKey(range.plan), range]));
          self.postMessage({ id, type: 'ranges', ranges: cardRanges(plan => byKey.get(planKey(plan))) });
          return;
        }
        const request = { ...insights, purchase, riskLimit, evidence, alsoRange: Object.values(plans) };
        runInParts(id, analyseDecision(futures, request), (part, result) => {
          if (part !== 'ranges') { self.postMessage({ id, type: 'insight', part, result }); return; }
          self.postMessage({ id, type: 'ranges', ranges: cardRanges(plan => result.ranges.get(planKey(plan))) });
          self.postMessage({ id, type: 'insight', part, result: result.chosen });
        });
      } catch (error) { fail(id, error); }
    }, RANGE_DELAY_MS);
  } catch (error) { fail(id, error); }
};
