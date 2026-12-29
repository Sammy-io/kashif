import { randomSource } from './random.js';

// Turns backtest records into one honest verdict on the promise "safe means at most 10 in 100 go wrong".
//
// Forecasts from one shop overlap and share its luck, so shops are the evidence, not forecasts:
// 500 forecasts from one shop count as one shop.

const PROMISE = 0.10;
const DOUBT = 0.05; // Each end of a range is wrong at most 5 times in 100.
// With no mistake at all, fewer shops than this could be plain luck: 0.9 ^ 28 is still above 5%.
export const SHOPS_FOR_PROOF = Math.ceil(Math.log(DOUBT) / Math.log(1 - PROMISE));

const share = (list, test) => (list.length ? list.filter(test).length / list.length : null);
const average = list => (list.length ? list.reduce((sum, value) => sum + value, 0) / list.length : null);

/** The chance of at most k failures in n tries. */
function chanceOfAtMost(k, n, p) {
  if (p <= 0) return 1;
  if (p >= 1) return k >= n ? 1 : 0;
  let logTerm = n * Math.log(1 - p);
  let total = Math.exp(logTerm);
  for (let i = 1; i <= k; i++) {
    logTerm += Math.log((n - i + 1) / i) + Math.log(p / (1 - p));
    total += Math.exp(logTerm);
  }
  return Math.min(1, total);
}

function solve(isBelow) {
  let low = 0;
  let high = 1;
  for (let i = 0; i < 60; i++) { const middle = (low + high) / 2; if (isBelow(middle)) low = middle; else high = middle; }
  return (low + high) / 2;
}

/** Clopper and Pearson's exact range. Unlike redrawing the data, it stays wide after zero mistakes. */
export function exactRange(mistakes, n) {
  const most = Math.ceil(mistakes - 1e-9);
  const least = Math.floor(mistakes + 1e-9);
  return {
    low: least === 0 ? 0 : solve(p => 1 - chanceOfAtMost(least - 1, n, p) < DOUBT),
    high: most >= n ? 1 : solve(p => chanceOfAtMost(most, n, p) > DOUBT),
  };
}

/**
 * How often happened is true, with a range that counts each shop once. It is the wider of two methods:
 * the exact one for a few shops, and redrawing whole shops for shops that differ a lot.
 */
function rangeByShop(records, draws = 1000) {
  if (!records.length || records.some(({ shop }) => shop == null)) return null;
  const byShop = new Map();
  for (const { shop, happened } of records) {
    const seen = byShop.get(shop) ?? { count: 0, wrong: 0 };
    byShop.set(shop, { count: seen.count + 1, wrong: seen.wrong + (happened ? 1 : 0) });
  }
  const shops = [...byShop.values()];
  const n = shops.length;
  const pooled = list => list.reduce((sum, { wrong }) => sum + wrong, 0) / list.reduce((sum, { count }) => sum + count, 0);
  const rates = [pooled(shops), average(shops.map(({ wrong, count }) => wrong / count))];
  const random = randomSource(7);
  const redrawn = Array.from({ length: draws }, () => pooled(shops.map(() => shops[Math.floor(random.uniform() * n)]))).sort((a, b) => a - b);
  return {
    low: Math.min(exactRange(Math.min(...rates) * n, n).low, redrawn[Math.floor(draws * DOUBT)]),
    high: Math.max(exactRange(Math.max(...rates) * n, n).high, redrawn[Math.ceil(draws * (1 - DOUBT)) - 1]),
  };
}

function proofFrom({ records, safeShops, range }) {
  if (records.some(record => record.madeUp)) return 'made-up-shops';
  if (!safeShops) return 'no-safe-calls';
  if (range && range.low > PROMISE) return 'promise-broken'; // Bad news needs less proof than good news.
  if (range && range.high <= PROMISE) return 'promise-kept';
  return safeShops < SHOPS_FOR_PROOF ? 'too-few-shops' : 'not-clear-yet';
}

/** The report card. Pass the records of every shop together. Unfinished plans are counted, never scored. */
export function reportCard(all) {
  const records = all.filter(record => record.status !== 'incomplete-horizon');
  const usual = share(records, record => record.happened);
  const error = average(records.map(record => (record.said - record.happened) ** 2));
  const guessError = usual === null ? 0 : usual * (1 - usual);
  const saidSafe = records.filter(record => record.said <= PROMISE);
  const oneLineSafe = records.filter(record => record.oneLineSaidSafe);
  const safeShops = new Set(saidSafe.map(record => record.shop)).size;
  const safeCallsWrongRange = rangeByShop(saidSafe);
  const groups = [[0, 0.1], [0.1, 0.3], [0.3, 0.6], [0.6, 0.9], [0.9, 1.01]].map(([from, to]) => {
    const list = records.filter(record => record.said >= from && record.said < to);
    if (!list.length) return { from, to, count: 0 };
    return { from, to, count: list.length, said: average(list.map(record => record.said)), happened: share(list, record => record.happened), happenedRange: rangeByShop(list) };
  });
  return {
    shops: new Set(records.map(record => record.shop)).size, shopsWithSafeCalls: safeShops,
    proof: proofFrom({ records, safeShops, range: safeCallsWrongRange }), safeCallsWrongRange,
    forecasts: records.length, incomplete: all.length - records.length,
    error, betterThanGuessing: guessError ? 1 - error / guessError : null,
    insideRange: share(records, record => record.insideRange), groups,
    safeCalls: saidSafe.length, safeCallsWrong: share(saidSafe, record => record.happened),
    oneLineSafeCalls: oneLineSafe.length, oneLineSafeCallsWrong: share(oneLineSafe, record => record.happened),
  };
}
