import assert from 'node:assert/strict';
import test from 'node:test';
import { readRecords } from './records-file.js';
import { clearHistory, loadHistory, saveHistory } from '../storage/history-storage.js';

test('it reads daily sales and checks, with titles, quotes and a blank arrival', () => {
  const { sales, checks, problems } = readRecords('\uFEFFdate,sales\r\n2026-03-25,"1,230.5"\n2026-03-24,200\ncheck,2026-03-25,3100,2026-04-02\ncheck,2026-04-25,3100,\n');
  assert.deepEqual(problems, []);
  assert.deepEqual(sales, [{ date: '2026-03-24', amount: 200_000 }, { date: '2026-03-25', amount: 1_230_500 }]);
  assert.deepEqual(checks, [{ due: '2026-03-25', amount: 3_100_000, arrived: '2026-04-02' }, { due: '2026-04-25', amount: 3_100_000, arrived: null }]);
});

test('it reads Arabic digits, Arabic words, semicolons, and adds up several sales in one day', () => {
  const { sales, checks, problems } = readRecords('التاريخ;المبيعات\n٢٥/٠٣/٢٠٢٦;٢٣٠\n25/03/2026;20\nشيك;٢٦/٠٣/٢٠٢٦;٣١٠٠;');
  assert.deepEqual(problems, []);
  assert.deepEqual(sales, [{ date: '2026-03-25', amount: 250_000 }]);
  assert.deepEqual(checks, [{ due: '2026-03-26', amount: 3_100_000, arrived: null }]);
});

test('it never guesses the day and month', () => {
  assert.equal(readRecords('03/04/2026,10\n05/06/2026,10').problems[0].code, 'unclear-dates');
  assert.equal(readRecords('03/25/2026,10\n04/01/2026,10').sales[1].date, '2026-04-01');
});

test('one wrong row stops the file and names the row', () => {
  assert.deepEqual(readRecords('2026-03-25,10\n2026-02-30,10').problems, [{ row: 2, code: 'date' }]);
  assert.deepEqual(readRecords('2026-03-25,10\n2026-03-26,ten').problems, [{ row: 2, code: 'amount' }]);
  assert.deepEqual(readRecords('2026-03-25,-5').problems, [{ row: 1, code: 'amount' }]);
  assert.equal(readRecords('  \n').problems[0].code, 'empty');
  assert.equal(readRecords('2026-03-25,10\n2026-02-30,10').sales.length, 0);
});

test('past records are saved apart, and broken or blocked storage means no records', () => {
  const storage = new Map();
  const previous = globalThis.window;
  globalThis.window = { localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key) } };
  try {
    const history = { sales: [{ date: '2026-03-24', amount: 200_000 }], checks: [] };
    assert.equal(loadHistory(), null);
    assert.equal(saveHistory(history), true);
    assert.deepEqual(loadHistory(), history);
    storage.set('kashif-history', '{"sales":[{"date":"x"}],"checks":[]}');
    assert.equal(loadHistory(), null);
    clearHistory();
    assert.equal(storage.size, 0);
    globalThis.window = { get localStorage() { throw new Error('blocked'); } };
    assert.equal(loadHistory(), null);
    assert.equal(saveHistory(history), false);
  } finally { globalThis.window = previous; }
});

test('it reads the day a check was written, and refuses one written after it was due', () => {
  assert.deepEqual(readRecords('2026-03-25,10\ncheck,2026-03-25,3100,,2026-01-10').checks, [{ due: '2026-03-25', amount: 3_100_000, arrived: null, issued: '2026-01-10' }]);
  assert.deepEqual(readRecords('2026-03-25,10\ncheck,2026-03-25,3100,,2026-03-26').problems, [{ row: 2, code: 'date' }]);
});

test('it reads the customer’s name, and leaves it out when it is not given', () => {
  assert.equal(readRecords('2026-03-25,10\ncheck,2026-03-25,3100,,,Supermarket').checks[0].customer, 'Supermarket');
  assert.equal('customer' in readRecords('2026-03-25,10\ncheck,2026-03-25,3100,').checks[0], false);
});
