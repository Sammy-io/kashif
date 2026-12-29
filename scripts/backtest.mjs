// Usage: node scripts/backtest.mjs shops [months ahead, 6 unless you say so]
// The folder holds one folder per shop. Each has two files, as in scripts/example-shop:
//   shop.json     its limit, cash, bills, purchases to test, and past purchases if known
//   records.csv   the same file the owner gives the app: daily sales, and checks with the day they arrived
// Keep real shops out of git: they are private money records.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { SHOPS_FOR_PROOF } from '../src/calculation/report-card.js';
import { backtestShop, incompleteMonths, reportCard } from '../src/calculation/backtest.js';
import { calibrateGrowth } from '../src/calculation/calibrate-growth.js';
import { readRecords, toBacktestChecks } from '../src/history/records-file.js';

const folder = process.argv[2];
const monthsAhead = Number(process.argv[3] ?? 6);
if (!folder || !existsSync(folder) || !Number.isInteger(monthsAhead) || monthsAhead < 1 || monthsAhead > 12) {
  console.error('Usage: node scripts/backtest.mjs shops [months ahead, 1 to 12]');
  process.exit(1);
}

function readShop(path) {
  const shop = JSON.parse(readFileSync(join(path, 'shop.json'), 'utf8'));
  const { sales, checks, problems } = readRecords(readFileSync(join(path, 'records.csv'), 'utf8'));
  if (problems.length) throw new Error(problems.map(({ row, code }) => `records.csv row ${row}: ${code}`).join(', '));
  for (const field of ['safetyLimit', 'startingBalance']) if (!Number.isSafeInteger(shop[field])) throw new Error(`shop.json: ${field} must be whole fils`);
  if (!Array.isArray(shop.bills)) throw new Error('shop.json: bills is missing');
  return { ...shop, id: shop.id ?? basename(path), sales,
    checks: [...toBacktestChecks(checks), ...(shop.checksOut ?? [])] };
}

const isShop = path => existsSync(join(path, 'shop.json'));
const paths = isShop(folder) ? [folder] : readdirSync(folder).map(name => join(folder, name)).filter(isShop);
const shops = [];
for (const path of paths) {
  try { shops.push(readShop(path)); } catch (error) { console.error(`Left out ${basename(path)}. ${error.message}`); }
}
for (const shop of shops) {
  const gaps = incompleteMonths(shop.sales);
  if (gaps.length) console.log(`${shop.id}: some days have no record in ${gaps.join(', ')}. Forecasts that need them are skipped. Write 0 for a closed day.`);
}
const records = shops.flatMap(shop => backtestShop(shop, { horizonMonths: monthsAhead }));
if (!records.length) {
  console.error('No forecasts could be tested. Each shop needs at least ' + (4 + monthsAhead) + ' full months of daily sales in a row: 4 to learn from and ' + monthsAhead + ' to check.');
  process.exit(1);
}

const card = reportCard(records);
const undated = shops.flatMap(shop => shop.checks).filter(check => !check.issued).length;
if (undated) console.log(`${undated} checks have no written date. The forecast could not see them before they were due, so it may look too worried.`);
const unnamed = shops.flatMap(shop => shop.checks).filter(check => check.counterparty.startsWith('unknown-')).length;
if (unnamed) console.log(`${unnamed} checks have no customer name, so none of them is treated as a regular customer.`);
if (card.incomplete) console.log(`Not scored: ${card.incomplete} forecasts, because payments continue after month ${monthsAhead}.${monthsAhead < 12 ? ' Try 12 months ahead.' : ''}`);
if (!card.forecasts) process.exit(1);
const percent = share => (share === null ? 'no cases' : `${Math.round(share * 100)}%`);
const range = card.safeCallsWrongRange ? ` (likely ${percent(card.safeCallsWrongRange.low)} to ${percent(card.safeCallsWrongRange.high)})` : '';
console.log(`${card.shops} shops, ${card.forecasts} forecasts, ${monthsAhead} months each`);
console.log(`Better than guessing the average: ${percent(card.betterThanGuessing)}`);
console.log(`Real cash landed inside the 90% range: ${percent(card.insideRange)}`);
console.log(`Kashif said safe ${card.safeCalls} times in ${card.shopsWithSafeCalls} shops, wrong ${percent(card.safeCallsWrong)}${range}`);
console.log(`One line said safe ${card.oneLineSafeCalls} times, wrong ${percent(card.oneLineSafeCallsWrong)}`);
for (const group of card.groups.filter(({ count }) => count)) {
  console.log(`Said ${percent(group.said)}, happened ${percent(group.happened)} (${group.count} forecasts)`);
}
console.log({
  'made-up-shops': 'NOT PROOF: at least one of these shops is invented.',
  'too-few-shops': `NOT PROOF YET: Kashif must say safe in at least ${SHOPS_FOR_PROOF} different shops, and in more if any of those go wrong.`,
  'no-safe-calls': 'NOT PROOF: Kashif never said safe, so that promise was not tested.',
  'not-clear-yet': 'NOT CLEAR YET: "safe" may or may not go wrong more than 10 times in 100. Add shops.',
  'promise-kept': 'PROMISE KEPT: when Kashif says safe, it goes wrong at most 10 times in 100.',
  'promise-broken': 'PROMISE BROKEN: "safe" goes wrong more than 10 times in 100. Do not launch.',
}[card.proof]);

const purchases = shops.filter(shop => !shop.madeUp).flatMap(shop => shop.pastPurchases ?? []);
if (purchases.length) console.log(`How ${purchases.length} real purchases turned out, to replace GROWTH_GUESSES:`, calibrateGrowth(purchases));
