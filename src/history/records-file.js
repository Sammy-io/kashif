import { isCalendarDate } from '../dates/valid-date.js';
import { parseDinars, toLatinDigits } from '../money/money.js';

// Reads the shop's past records from a CSV file, in the app and in the backtest script.
//   2026-03-25, 230                      sales that day
//   check, 2026-03-25, 3100, 2026-04-02  a customer check: due, amount, arrived (empty = never came)
//   check, 2026-03-25, 3100, , 2026-01-10  the same, with the day it was written. Only the backtest needs it.
//   check, 2026-03-25, 3100, , , Supermarket  the same, with who wrote it. Only the backtest needs it.
// Several sales on one day are added up. A wrong row stops the file: a silent gap would teach the engine a lie.

const CHECK_WORDS = ['check', 'cheque', 'شيك'];
const MAX_PROBLEMS = 5;

function splitRow(line) {
  const separator = line.includes('\t') ? '\t' : line.includes(';') ? ';' : ',';
  const cells = [];
  let cell = '';
  let quoted = false;
  for (const letter of line) {
    if (letter === '"') quoted = !quoted;
    else if (letter === separator && !quoted) { cells.push(cell); cell = ''; } else cell += letter;
  }
  return [...cells, cell].map(value => value.trim());
}

// 03/04/2026 is 3 April in Jordan and 4 March in American Excel. Only a day above 12 settles it.
function dateOrder(texts) {
  let dayFirst = false;
  let monthFirst = false;
  let slashes = false;
  for (const text of texts) {
    const match = toLatinDigits(text).match(/^(\d{1,2})[/.-](\d{1,2})[/.-]\d{4}$/);
    if (!match) continue;
    slashes = true;
    if (Number(match[1]) > 12) dayFirst = true;
    if (Number(match[2]) > 12) monthFirst = true;
  }
  return !slashes ? 'iso' : dayFirst === monthFirst ? 'unclear' : dayFirst ? 'day-first' : 'month-first';
}

function readDate(text, order) {
  const clean = toLatinDigits(text);
  const match = clean.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!match) return isCalendarDate(clean) ? clean : null;
  const [day, month] = order === 'month-first' ? [match[2], match[1]] : [match[1], match[2]];
  const date = `${match[3]}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  return isCalendarDate(date) ? date : null;
}

const looksLikeDate = text => /\d/.test(toLatinDigits(text ?? ''));

/** Returns { sales: [{ date, amount }], checks: [{ due, amount, arrived }], problems: [{ row, code }] }. */
export function readRecords(text) {
  const rows = text.replace(/^\uFEFF/, '').split(/\r?\n/).map((line, i) => ({ row: i + 1, cells: splitRow(line) })).filter(({ cells }) => cells.some(Boolean))
    .map(({ row, cells }) => (CHECK_WORDS.includes(cells[0].toLowerCase()) ? { row, isCheck: true, cells: cells.slice(1) } : { row, cells }));
  if (rows.length && !looksLikeDate(rows[0].cells[0])) rows.shift(); // Column titles.
  if (!rows.length) return { sales: [], checks: [], problems: [{ row: 1, code: 'empty' }] };

  const order = dateOrder(rows.flatMap(({ cells, isCheck }) => (isCheck ? [cells[0], cells[2] ?? '', cells[3] ?? ''] : [cells[0]])));
  if (order === 'unclear') return { sales: [], checks: [], problems: [{ row: rows[0].row, code: 'unclear-dates' }] };
  const sales = new Map();
  const checks = [];
  const problems = [];
  for (const { row, cells, isCheck } of rows) {
    const date = readDate(cells[0], order);
    const { fils } = parseDinars(cells[1] ?? '');
    const arrived = isCheck && cells[2] ? readDate(cells[2], order) : null;
    const issued = isCheck && cells[3] ? readDate(cells[3], order) : null;
    if (!date || (isCheck && ((cells[2] && !arrived) || (cells[3] && (!issued || issued > date))))) problems.push({ row, code: 'date' });
    else if (fils === undefined) problems.push({ row, code: 'amount' });
    else if (isCheck) checks.push({ due: date, amount: fils, arrived, ...(issued ? { issued } : {}), ...(cells[4] ? { customer: cells[4] } : {}) });
    else sales.set(date, (sales.get(date) ?? 0) + fils);
  }
  if (problems.length) return { sales: [], checks: [], problems: problems.slice(0, MAX_PROBLEMS) };
  return { sales: [...sales].sort(([a], [b]) => a.localeCompare(b)).map(([date, amount]) => ({ date, amount })), checks, problems };
}

/**
 * Incoming checks in the shape backtestShop() reads. A check without a name gets a name of its own:
 * calling them all "customer" would turn three strangers into one who pays every month.
 */
export const toBacktestChecks = checks => checks.map(({ due, amount, arrived, issued, customer }, i) => ({
  id: `in-${i}`, counterparty: customer?.trim().toLowerCase() || `unknown-${i}`, direction: 'in', amount, date: due, arrived, issued,
}));
