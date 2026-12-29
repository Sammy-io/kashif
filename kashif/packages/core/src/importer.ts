import { isValidDate, iso } from './dates';
import { uid } from './records';
import type { Cheque, Fils, ISODate, KashifData, Text, Txn } from './types';

export type Cell = string | number | boolean | Date | null | undefined;
export type ImportField = 'type' | 'date' | 'amount' | 'description' | 'category' | 'cheque';
export const IMPORT_FIELDS: ImportField[] = ['type', 'date', 'amount', 'description', 'category', 'cheque'];
export const REQUIRED_FIELDS: ImportField[] = ['type', 'date', 'amount', 'description'];
export type ColumnMap = Partial<Record<ImportField, number>>;

/** Small CSV reader: quotes, doubled quotes, commas/semicolons/tabs, Windows line ends. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, '');
  const head = src.split(/\r?\n/, 1)[0] ?? '';
  const sep = [',', ';', '\t'].sort((a, b) => head.split(b).length - head.split(a).length)[0]!;
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (ch !== '\r') cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

const HINTS: Record<ImportField, RegExp> = {
  type: /^(type|direction|in\/?out|kind|النوع|نوع|الاتجاه|نوع الحركة)/i,
  date: /(date|due|التاريخ|تاريخ|الاستحقاق)/i,
  amount: /(amount|value|jod|total|المبلغ|مبلغ|القيمة)/i,
  description: /(desc|detail|party|name|customer|supplier|الوصف|وصف|البيان|الجهة|الاسم)/i,
  category: /(categ|class|التصنيف|الفئة|تصنيف|فئة)/i,
  cheque: /(cheque|check|الشيك|شيك)/i,
};
/** Guesses which column is which from its heading, in English or Arabic. The owner can change it. */
export function guessColumns(headers: Cell[]): ColumnMap {
  const map: ColumnMap = {};
  const used = new Set<number>();
  for (const f of ['cheque', 'type', 'date', 'amount', 'category', 'description'] as ImportField[]) {
    const i = headers.findIndex((h, n) => !used.has(n) && HINTS[f].test(String(h ?? '').trim()));
    if (i >= 0) { map[f] = i; used.add(i); }
  }
  return map;
}

export const toLatinDigits = (s: string) =>
  s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0));

/** Reads "1,250.500", "JOD 500", "٣٥٠ دينار". Returns null when it is not a clear number. */
export function parseAmount(v: Cell): Fils | null {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 1000) : null;
  if (typeof v !== 'string') return null;
  const s = toLatinDigits(v).replace(/٬/g, ',').replace(/٫/g, '.')
    .replace(/jod|jd|دينار|د\.?\s?[أا]\.?/gi, '').replace(/\s/g, '').replace(/\u2212/g, '-');
  if (!/^-?(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/.test(s)) return null;
  return Math.round(Number(s.replace(/,/g, '')) * 1000);
}

/** Jordan writes day/month/year, so 03/04/2027 is 3 April. */
export function parseDate(v: Cell): ISODate | null {
  const ok = (y: number, m: number, d: number) => { const s = iso(y, m, d); return isValidDate(s) ? s : null; };
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : ok(v.getUTCFullYear(), v.getUTCMonth() + 1, v.getUTCDate());
  if (typeof v === 'number') {
    if (v < 32874 || v > 73415) return null; // outside 1990-2100 as an Excel day number
    return new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 86_400_000).toISOString().slice(0, 10);
  }
  if (typeof v !== 'string') return null;
  const s = toLatinDigits(v).trim();
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ].*)?$/.exec(s);
  if (m) return ok(+m[1]!, +m[2]!, +m[3]!);
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(s);
  return m ? ok(+m[3]!, +m[2]!, +m[1]!) : null;
}

const IN = /^(in|income|incoming|receipt|credit|\+|وارد|واردة|داخل|دخل|قبض|إيراد|ايراد)$/i;
const OUT = /^(out|expense|outgoing|payment|debit|-|صادر|صادرة|خارج|مصروف|دفع|صرف)$/i;

const CATEGORY_HINTS: [RegExp, string][] = [
  [/rent|إيجار|ايجار/i, 'rent'], [/salar|payroll|wage|رواتب|راتب/i, 'salaries'],
  [/util|electric|water|gas|كهرباء|مياه|غاز|خدمات/i, 'utilities'], [/suppl|مورد|بضاعة|مواد/i, 'suppliers'],
  [/transport|fuel|deliver|نقل|وقود|توصيل/i, 'transport'], [/market|\bads?\b|advert|تسويق|إعلان|اعلان/i, 'marketing'],
  [/maint|repair|صيانة/i, 'maintenance'], [/equip|معدات|أجهزة/i, 'equipment'],
  [/sale|مبيعات/i, 'sales'], [/customer|client|زبون|زبائن|عملاء/i, 'customers'],
];

export interface ImportRow {
  line: number;
  raw: Record<ImportField, string>;
  value: { dir: 'in' | 'out' | null; date: ISODate | null; amount: Fils | null; description: string; category: string; cheque: string };
  errors: Partial<Record<ImportField, string>>;
  duplicate: boolean;
}

const show = (c: Cell): string => (c == null ? '' : c instanceof Date ? parseDate(c) ?? '' : String(c).trim());
const plain = (t: Text) => (typeof t === 'string' ? [t] : [t.en, t.ar]);

export function readRow(raw: Record<ImportField, Cell>, line: number, data: KashifData): ImportRow {
  const errors: ImportRow['errors'] = {};
  const typeText = show(raw.type);
  let amount = parseAmount(raw.amount);
  let dir: 'in' | 'out' | null = IN.test(typeText) ? 'in' : OUT.test(typeText) ? 'out' : null;
  // Bank-style lists often have no type and use a minus for money out.
  if (!typeText && amount !== null && amount !== 0) dir = amount < 0 ? 'out' : 'in';
  if (amount !== null) amount = Math.abs(amount);
  if (!dir) errors.type = 'imp.err.type';
  if (!show(raw.amount)) errors.amount = 'imp.err.missing';
  else if (amount === null || amount === 0) errors.amount = 'imp.err.amount';
  const date = parseDate(raw.date);
  if (!show(raw.date)) errors.date = 'imp.err.missing';
  else if (!date) errors.date = 'imp.err.date';
  const description = show(raw.description);
  if (!description) errors.description = 'imp.err.missing';
  const cheque = toLatinDigits(show(raw.cheque));
  const catText = `${show(raw.category)} ${description}`;
  const category = CATEGORY_HINTS.find(([re]) => re.test(catText))?.[1] ?? (dir === 'in' ? 'other_in' : 'other_out');
  const duplicate = !!cheque && data.cheques.some((c) => c.number === cheque && c.amount === amount && c.dir === dir)
    || !cheque && data.txns.some((t) => t.date === date && t.amount === amount && t.dir === dir && plain(t.description).includes(description));
  return {
    line, errors, duplicate,
    raw: { type: typeText, date: show(raw.date), amount: show(raw.amount), description, category: show(raw.category), cheque },
    value: { dir, date, amount, description, category, cheque },
  };
}

export function readRows(rows: Cell[][], map: ColumnMap, data: KashifData): ImportRow[] {
  return rows.map((r, i) => {
    const raw = Object.fromEntries(IMPORT_FIELDS.map((f) => [f, map[f] === undefined ? '' : r[map[f]!]])) as Record<ImportField, Cell>;
    return readRow(raw, i + 2, data);
  });
}

/** Adds rows to the existing records. Nothing already saved is replaced or removed. */
export function applyImport(data: KashifData, rows: ImportRow[]): { data: KashifData; importId: string; count: number } {
  const importId = uid('imp');
  const txns: Txn[] = [];
  const cheques: Cheque[] = [];
  for (const { value: v, errors } of rows) {
    if (Object.keys(errors).length || !v.dir || !v.date || !v.amount) continue;
    if (v.cheque) cheques.push({ id: uid('c'), dir: v.dir, number: v.cheque, amount: v.amount, party: v.description, due: v.date, status: 'pending', notes: '', importId });
    else {
      // Rows from before the balance date are already part of the cash balance.
      const past = v.date < data.business.balanceDate;
      txns.push({ id: uid('t'), dir: v.dir, amount: v.amount, date: v.date, category: v.category, description: v.description, repeat: 'none',
        status: past ? 'done' : 'expected', settledOn: past ? v.date : undefined, importId });
    }
  }
  return { importId, count: txns.length + cheques.length, data: { ...data, txns: [...data.txns, ...txns], cheques: [...data.cheques, ...cheques] } };
}
export const undoImport = (data: KashifData, importId: string): KashifData => ({
  ...data, txns: data.txns.filter((t) => t.importId !== importId), cheques: data.cheques.filter((c) => c.importId !== importId),
});

export const TEMPLATE: (string | number)[][] = [
  ['Type', 'Date', 'Amount (JOD)', 'Description', 'Category', 'Cheque number'],
  ['in', '15/02/2027', 420.5, 'Catering order', 'Sales', ''],
  ['out', '20/02/2027', 185, 'Oven door repair', 'Maintenance', ''],
  ['in', '10/03/2027', 1200, 'Hotel breakfast supply', 'Customers', '500123'],
];
