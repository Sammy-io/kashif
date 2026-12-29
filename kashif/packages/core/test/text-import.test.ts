import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyImport, demoData, forecast, formatMoney, formatNumber, guessColumns, parseAmount, parseCsv, parseDate, readRows, strings, t, TEMPLATE, undoImport } from '../src';

describe('text', () => {
  it('has the same placeholders in both languages', () => {
    const holes = (s: string) => (s.match(/\{[^}]+\}/g) ?? []).sort();
    for (const [k, [en, ar]] of Object.entries(strings)) {
      expect(holes(ar), k).toEqual(holes(en));
      expect(Boolean(ar), k).toBe(Boolean(en));
    }
  });
  it('has every key the apps ask for', () => {
    const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.name === 'node_modules' || e.name.startsWith('.') || e.name === 'dist' ? [] : e.isDirectory() ? files(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : []);
    for (const f of files(join(__dirname, '../../../apps')))
      for (const m of readFileSync(f, 'utf8').matchAll(/\bt\(\s*'([a-z][\w.]+)'/g)) expect(strings, `${f}: ${m[1]}`).toHaveProperty([m[1]!]);
  });
  it('formats dinars', () => {
    expect(formatNumber(1_234_500)).toBe('1,234.500');
    expect(formatNumber(-1_300_000)).toBe('-1,300');
    expect(formatNumber(-400, 0)).toBe('0');
    expect(formatNumber(999_600, 0)).toBe('1,000');
    expect(formatMoney(8_500_000, 'en')).toBe('8,500 JOD');
    expect(t('ar', 'alert.chequeIn.when', { amount: 1000, date: '2027-02-03' })).toContain('شباط');
  });
});

describe('import', () => {
  it('reads amounts and dates the way people write them', () => {
    expect(parseAmount('1,250.500')).toBe(1_250_500);
    expect(parseAmount('٣٥٠ دينار')).toBe(350_000);
    expect(parseAmount('JOD 75')).toBe(75_000);
    expect(parseAmount('12,34')).toBeNull();
    expect(parseAmount('abc')).toBeNull();
    expect(parseDate('03/04/2027')).toBe('2027-04-03');
    expect(parseDate('31/02/2027')).toBeNull();
    expect(parseDate(46388)).toBe('2027-01-01');
    expect(parseDate('٠٥/٠٢/٢٠٢٧')).toBe('2027-02-05');
  });
  it('reads quoted CSV', () => {
    expect(parseCsv('\uFEFFa;b\r\n"x;1";"say ""hi"""\r\n')).toEqual([['a', 'b'], ['x;1', 'say "hi"']]);
  });
  it('matches Arabic headings', () => {
    expect(guessColumns(['النوع', 'التاريخ', 'المبلغ', 'الوصف', 'التصنيف', 'رقم الشيك'])).toEqual({ type: 0, date: 1, amount: 2, description: 3, category: 4, cheque: 5 });
  });
  it('adds rows, flags problems, spots duplicates and can be undone', () => {
    const d = demoData('2026-12-29');
    const [head, ...rows] = TEMPLATE;
    const map = guessColumns(head!);
    const read = readRows([...rows, ['out', 'soon', '', 'Broken row', '', '']], map, d);
    expect(read.map((r) => Object.keys(r.errors))).toEqual([[], [], [], ['amount', 'date']]);
    const done = applyImport(d, read);
    expect(done.count).toBe(3);
    expect(done.data.txns.slice(0, d.txns.length)).toEqual(d.txns);
    expect(done.data.cheques).toHaveLength(d.cheques.length + 1);
    expect(forecast(done.data).endBalance - forecast(d).endBalance).toBe(420_500 - 185_000 + 1_200_000);
    expect(readRows(rows, map, done.data).every((r) => r.duplicate)).toBe(true);
    expect(undoImport(done.data, done.importId)).toEqual(d);
  });
});
