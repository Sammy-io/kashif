import { addDays, addMonths, startOfMonth } from './dates';
import type { Assumptions, Cheque, ISODate, KashifData, Scenario, Text, Txn } from './types';

export const JOD = 1000;
const b = (en: string, ar: string): Text => ({ en, ar });

/** Demo assumptions, not legal advice. Rate and ceiling are editable in Settings. */
export const DEFAULT_ASSUMPTIONS: Assumptions = { sscRate: 14.25, sscCeiling: 3733 * JOD, salaryDay: 28 };

/** The demo always starts on a 1st, whichever is nearest, so it looks the same on any day it is opened. */
export function demoStart(today: ISODate): ISODate {
  return Number(today.slice(8)) > 15 ? startOfMonth(addMonths(startOfMonth(today), 1)) : startOfMonth(today);
}

export const OVEN: Text = b('New bakery oven', 'فرن جديد للمخبز');

/** Al Baraka Bakery is fictional, and so is every customer, supplier, cheque and amount below. */
export function demoData(today: ISODate): KashifData {
  const s = demoStart(today);
  const on = (month: number, day: number) => addDays(addMonths(s, month), day - 1);
  const txn = (id: string, dir: Txn['dir'], amount: number, date: ISODate, category: string, description: Text, repeat: Txn['repeat'], more: Partial<Txn> = {}): Txn =>
    ({ id, dir, amount: Math.round(amount * JOD), date, category, description, repeat, status: 'expected', ...more });
  const cheque = (id: string, dir: Cheque['dir'], number: string, amount: number, party: Text, due: ISODate, notes: Text = '', more: Partial<Cheque> = {}): Cheque =>
    ({ id, dir, number, amount: Math.round(amount * JOD), party, due, status: 'pending', notes, ...more });

  const market = b('Al Waha Supermarket', 'سوبرماركت الواحة');
  const nour = b('Nour Mini Market', 'ميني ماركت النور');
  const flour = b('Sanabel Flour Mills', 'مطاحن السنابل');
  const packaging = b('Raya Packaging', 'الراية للتغليف');

  return {
    version: 1,
    business: {
      name: b('Al Baraka Bakery', 'مخبز البركة'), type: b('Bakery', 'مخبز'), city: b('Amman, Jordan', 'عمّان، الأردن'),
      balance: 8500 * JOD, balanceDate: s, safety: 3000 * JOD, isDemo: true,
    },
    assumptions: { ...DEFAULT_ASSUMPTIONS },
    txns: [
      txn('t_sales', 'in', 150, s, 'sales', b('Counter sales', 'مبيعات المحل'), 'daily'),
      txn('t_cafe', 'in', 480, on(0, 18), 'customers', b('Jabal Café, monthly bread order', 'مقهى الجبل، طلبية الخبز الشهرية'), 'monthly'),
      txn('t_school', 'in', 310.5, addDays(s, -12), 'customers', b('Al Manar School canteen, late invoice', 'مقصف مدرسة المنار، فاتورة متأخرة'), 'none'),
      txn('t_rent', 'out', 950, on(0, 1), 'rent', b('Shop rent', 'إيجار المحل'), 'monthly'),
      txn('t_salaries', 'out', 2150, on(0, 28), 'salaries', b('Salaries for 5 employees', 'رواتب 5 موظفين'), 'monthly'),
      txn('t_power', 'out', 685.75, on(0, 10), 'utilities', b('Electricity and gas', 'كهرباء وغاز'), 'monthly'),
      txn('t_supplies', 'out', 95, on(0, 4), 'suppliers', b('Yeast, sugar and dairy', 'خميرة وسكر وألبان'), 'weekly'),
      txn('t_van', 'out', 210, on(0, 7), 'transport', b('Delivery van fuel and upkeep', 'وقود وصيانة سيارة التوصيل'), 'monthly'),
      txn('t_ads', 'out', 140, on(0, 12), 'marketing', b('Social media ads', 'إعلانات على مواقع التواصل'), 'monthly', { canWait: true }),
      txn('t_licence', 'out', 985, on(1, 8), 'other_out', b('Yearly licences and insurance', 'رخص وتأمين سنوي'), 'none'),
      txn('t_paint', 'out', 650, on(2, 9), 'maintenance', b('Repaint the shopfront', 'دهان واجهة المحل'), 'none', { canWait: true }),
    ],
    cheques: [
      cheque('c_w0', 'in', '004417', 2350, market, addDays(s, -9), b('Paid into the bank', 'تم إيداعه في البنك'), { status: 'cleared', settledOn: addDays(s, -9) }),
      ...[4350, 2550, 2350, 2650, 2500, 2700].map((v, i) =>
        cheque(`c_w${i + 1}`, 'in', `00${4418 + i}`, v, market, on(i, 24), i === 0 ? b('Post-dated, covers the holiday season orders', 'شيك آجل، يغطي طلبيات موسم الأعياد') : b('Post-dated, monthly bread supply', 'شيك آجل، توريد خبز شهري'))),
      ...[640, 715, 690].map((v, i) => cheque(`c_n${i + 1}`, 'in', `11${2050 + i}`, v, nour, on(i * 2, 9))),
      ...[2380, 2410, 2380, 2450, 2410, 2450].map((v, i) =>
        cheque(`c_f${i + 1}`, 'out', `00${871 + i}`, v, flour, on(i, 15), b('Flour, 60-day terms', 'طحين، دفع بعد 60 يوم'))),
      cheque('c_p0', 'out', '000878', 1050, packaging, on(0, 13), b('Yearly order of printed bags', 'طلبية سنوية من الأكياس المطبوعة')),
      cheque('c_p1', 'out', '000879', 520, packaging, on(1, 19), b('Bags and boxes', 'أكياس وعلب')),
      cheque('c_p2', 'out', '000880', 540, packaging, on(4, 19), b('Bags and boxes', 'أكياس وعلب')),
    ],
    scenarios: demoScenarios(s),
  };
}

export function demoScenarios(s: ISODate): Scenario[] {
  const updatedAt = `${s}T08:00:00.000Z`;
  const oven = addDays(s, 11);
  return [
    { id: 's_oven_now', updatedAt, name: b('Buy the oven now, 4,000 JOD', 'شراء الفرن الآن، 4,000 دينار'),
      decision: { kind: 'equipment', name: OVEN, price: 4000 * JOD, date: oven, method: 'transfer', parts: 1 } },
    { id: 's_oven_parts', updatedAt, name: b('Same oven in 4 payments', 'نفس الفرن على 4 دفعات'),
      decision: { kind: 'equipment', name: OVEN, price: 4000 * JOD, date: oven, method: 'cheque', parts: 4 } },
    { id: 's_hire', updatedAt, name: b('Hire two bakers', 'توظيف خبّازَين'),
      decision: { kind: 'hire', salary: 350 * JOD, count: 2, date: s, sscRate: DEFAULT_ASSUMPTIONS.sscRate, other: 25 * JOD, setup: 150 * JOD } },
    { id: 's_bounce', updatedAt, name: b('A supermarket cheque bounces', 'شيك السوبرماركت يرجع'),
      decision: { kind: 'bounce', refId: 'c_w1', amount: 4350 * JOD, date: addDays(s, 23), fee: 0 } },
    { id: 's_delay', updatedAt, name: b('Supermarket pays 30 days late', 'السوبرماركت يتأخر 30 يوم'),
      decision: { kind: 'delay', refId: 'c_w2', amount: 2550 * JOD, date: addDays(addMonths(s, 1), 23), days: 30 } },
  ];
}

/** A new owner's empty workspace. */
export function emptyData(name: string, today: ISODate): KashifData {
  return {
    version: 1,
    business: { name, type: '', city: '', balance: 0, balanceDate: today, safety: 0, isDemo: false },
    assumptions: { ...DEFAULT_ASSUMPTIONS }, txns: [], cheques: [], scenarios: [],
  };
}
