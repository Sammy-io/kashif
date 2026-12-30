import { useState } from 'react';
import { FILS, monthRows, useStored, useT } from '../lib.js';
import { Arrow, Choices, Dialog, Drawer, Empty, Field, Metrics, PageHead, Pill, Rows, Table, useToast } from '../ui.jsx';
import { parseDinars } from '../../money/money.js';

export function FinanceTabs({ current }) {
  const t = useT();
  const tabs = [['', t('Overview', 'نظرة عامة')], ['transactions', t('Transactions', 'الحركات')], ['recurring', t('Recurring', 'المتكررة')], ['cheques', t('Cheques', 'الشيكات')], ['balances', t('Owed & owing', 'الذمم')], ['calendar', t('Calendar', 'التقويم')]];
  return (
    <nav className="tabs" aria-label={t('My Finances', 'أموالي')}>
      {tabs.map(([id, name]) => <a key={id} href={`#/finances${id && `/${id}`}`} aria-current={id === current ? 'page' : undefined}>{name}</a>)}
    </nav>
  );
}

// Illustrative history for the example business. Kept apart from the forecast inputs.
export const history = [
  { id: 's', date: '2026-12-30', en: 'Counter sales · 30 daily records', ar: 'مبيعات الكاونتر · 30 قيداً يومياً', category: 'sales', amount: 4500 },
  { id: 'm', date: '2026-12-25', en: 'Supermarket cheque', ar: 'شيك السوبرماركت', category: 'customer', amount: 3000 },
  { id: 'f', date: '2026-12-15', en: 'Supplier cheque', ar: 'شيك المورّد', category: 'suppliers', amount: -3600 },
  { id: 'e', date: '2026-12-10', en: 'Electricity and gas', ar: 'الكهرباء والغاز', category: 'utilities', amount: -650 },
  { id: 'w', date: '2026-12-05', en: 'Salaries', ar: 'الرواتب', category: 'salaries', amount: -1700 },
  { id: 'r', date: '2026-12-01', en: 'Shop rent', ar: 'إيجار المحل', category: 'rent', amount: -900 },
];

const categoryNames = (t) => ({
  sales: t('Counter sales', 'مبيعات الكاونتر'), customer: t('Customer payment', 'دفعة زبون'), suppliers: t('Suppliers', 'الموردون'),
  salaries: t('Salaries', 'الرواتب'), rent: t('Rent', 'الإيجار'), utilities: t('Utilities', 'الخدمات'), supplies: t('Supplies', 'لوازم'), other: t('Other', 'أخرى'),
});

// The example's history never mixes with the owner's own records.
export const ledgerKey = (example) => (example ? 'kashif-ledger-example' : 'kashif-ledger');

function useLedger(example) {
  return useStored(ledgerKey(example), example ? history : []);
}

const headActions = (t, add) => <>
  <button type="button" className="btn is-primary" onClick={add}>{t('Add transaction', 'أضف حركة')} +</button>
  <a className="btn" href="#/finances/import">{t('Import file', 'استيراد ملف')}</a>
</>;

export function Finances({ model }) {
  const t = useT();
  const [ledger] = useLedger(model.sample);
  const first = monthRows(model)[0];
  const net = first.incoming - first.outgoing;
  const month = model.months[0];
  const totals = {};
  for (const p of model.payments.filter((q) => q.date.startsWith(month))) {
    const key = `${p.direction}|${p.description}`;
    totals[key] = (totals[key] ?? 0) + p.amount;
  }
  return (
    <div className="stack">
      <PageHead title={t('My Finances', 'أموالي')} note={t('Cash, obligations and records in one place.', 'النقد والالتزامات والقيود في مكان واحد.')}>
        {headActions(t, () => { window.location.hash = '#/finances/transactions?add'; })}
      </PageHead>
      <FinanceTabs current="" />
      <Metrics big items={[
        [t('Available cash', 'النقد المتاح'), t.jod(model.opening), t(`Opening, ${t.date(model.dates[0])}`, `افتتاحي، ${t.date(model.dates[0])}`)],
        [t('Safety limit', 'حد الأمان'), t.jod(model.limit), t('Your minimum balance', 'أدنى رصيد تقبله')],
        [t('Expected income', 'الدخل المتوقع'), t.jod(first.incoming), t.month(month)],
        [t('Expected expenses', 'المصروف المتوقع'), t.jod(first.outgoing), t.month(month)],
        [t('Expected net cash flow', 'صافي التدفق المتوقع'), t.signed(net), t.month(month), net >= 0 ? 'safe' : 'risk'],
      ]} />
      <div className="columns-3">
        <Rows title={t('Upcoming obligations', 'التزامات قريبة')} link={[t('See calendar', 'عرض التقويم'), '#/finances/calendar']}
          items={model.payments.filter((p) => p.direction === 'out').slice(0, 4).map((p, i) => ({ key: i, title: p.description, detail: t.day(p.date), value: t.jod(p.amount) }))} />
        <Rows title={t(`Categories · ${t.month(month)} expected`, `الفئات · المتوقع في ${t.month(month)}`)} link={[t('Recurring items', 'البنود المتكررة'), '#/finances/recurring']}
          items={Object.entries(totals).map(([key, sum]) => ({ key, title: key.split('|')[1], detail: key.startsWith('in') ? t('Income', 'دخل') : t('Expense', 'مصروف'), value: t.jod(sum) }))} />
        <Rows title={t('Recent activity', 'آخر الحركات')} link={[t('All transactions', 'كل الحركات'), '#/finances/transactions']}
          items={ledger.slice(1, 5).map((r) => ({ key: r.id, title: t(r.en, r.ar), detail: t.date(r.date), value: t.signed(r.amount * FILS) }))} />
      </div>
      <p><a className="text-link" href="#/my-money">{t('Edit your opening numbers', 'عدّل أرقامك الأساسية')} <Arrow /></a></p>
    </div>
  );
}

function TransactionForm({ record, onSave, onClose }) {
  const t = useT();
  const names = categoryNames(t);
  const [type, setType] = useState(record && record.amount > 0 ? 'in' : 'out');
  const [value, setValue] = useState(record ? String(Math.abs(record.amount)) : '');
  const [category, setCategory] = useState(record?.category ?? '');
  const [date, setDate] = useState(record?.date ?? '2026-12-30');
  const [note, setNote] = useState(record ? t(record.en, record.ar) : '');
  const [tried, setTried] = useState(false);
  const fils = parseDinars(value).fils;
  const list = type === 'out' ? ['suppliers', 'salaries', 'rent', 'utilities', 'supplies', 'other'] : ['sales', 'customer', 'other'];
  const save = () => {
    setTried(true);
    if (!fils || !list.includes(category) || !date) return;
    const text = note.trim() || names[category];
    onSave({ id: record?.id ?? crypto.randomUUID(), date, en: text, ar: text, category, amount: (type === 'out' ? -fils : fils) / FILS });
  };
  return (
    <Drawer title={record ? t('Edit transaction', 'تعديل الحركة') : t('Add transaction', 'أضف حركة')} onClose={onClose}
      actions={<><button type="button" className="btn is-primary" onClick={save}>{t('Save', 'حفظ')}</button><button type="button" className="btn is-ghost" onClick={onClose}>{t('Cancel', 'إلغاء')}</button></>}>
      <Choices label={t('Type', 'النوع')} value={type} onChange={setType} options={[['out', t('Expense', 'مصروف')], ['in', t('Income', 'دخل')]]} />
      <Field label={t('Amount', 'المبلغ')} unit={t('JOD', 'دينار')} inputMode="decimal" placeholder="0" value={value} onChange={(e) => setValue(e.target.value)} error={tried && !fils && t('Enter an amount above zero', 'أدخل مبلغاً أكبر من صفر')} />
      <span className="field"><span>{t('Category', 'الفئة')}</span></span>
      <Choices label={t('Category', 'الفئة')} value={category} onChange={setCategory} options={list.map((k) => [k, names[k]])} />
      {tried && !list.includes(category) && <p className="is-risk" role="alert">{t('Choose a category', 'اختر الفئة')}</p>}
      <Field label={t('Date', 'التاريخ')} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      <Field label={t('Note (optional)', 'ملاحظة (اختياري)')} placeholder={t('What was it for?', 'لماذا هذا المبلغ؟')} value={note} onChange={(e) => setNote(e.target.value)} />
      <a className="text-link" href="#/finances/recurring">{t('Does this repeat? Set a schedule', 'هل يتكرر؟ حدّد جدولاً')} <Arrow /></a>
    </Drawer>
  );
}

export function Transactions({ addNow, example }) {
  const t = useT();
  const names = categoryNames(t);
  const [ledger, setLedger] = useLedger(example);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [type, setType] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [open, setOpen] = useState(addNow ? { mode: 'add' } : null);
  const [toast, say] = useToast();

  const shown = ledger.filter((r) => (type === 'all' || (type === 'in') === r.amount > 0)
    && (category === 'all' || r.category === category)
    && (!from || r.date >= from) && (!to || r.date <= to)
    && `${t(r.en, r.ar)} ${Math.abs(r.amount)}`.toLowerCase().includes(search.trim().toLowerCase()));
  const sum = (filter) => shown.filter(filter).reduce((total, r) => total + Math.abs(r.amount), 0) * FILS;
  const income = sum((r) => r.amount > 0);
  const expenses = sum((r) => r.amount < 0);
  const record = open?.record;
  const save = (next) => {
    setLedger([next, ...ledger.filter((r) => r.id !== next.id)].sort((a, b) => b.date.localeCompare(a.date)));
    setOpen(null);
    say(t(`Saved · entry of ${t.jod(Math.abs(next.amount) * FILS)}`, `تم الحفظ · قيد بقيمة ${t.jod(Math.abs(next.amount) * FILS)}`));
  };

  return (
    <div className="stack">
      <PageHead title={t('Transactions', 'الحركات')} note={t('Every income and expense you recorded.', 'كل دخل ومصروف سجلته.')}>{headActions(t, () => setOpen({ mode: 'add' }))}</PageHead>
      <FinanceTabs current="transactions" />
      <div className="filters">
        <Field label={t('Search', 'بحث')} type="search" placeholder={t('Description or amount', 'الوصف أو المبلغ')} value={search} onChange={(e) => setSearch(e.target.value)} />
        <Field label={t('From', 'من')} type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Field label={t('To', 'إلى')} type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        <Field label={t('Category', 'الفئة')} options={[['all', t('All categories', 'كل الفئات')], ...Object.entries(names)]} value={category} onChange={(e) => setCategory(e.target.value)} />
        <Choices label={t('Type', 'النوع')} value={type} onChange={setType} options={[['all', t('All', 'الكل')], ['in', t('Income', 'دخل')], ['out', t('Expenses', 'المصاريف')]]} />
      </div>
      <p><strong>{example && `${t('Illustrative history', 'سجل توضيحي')} · `}{t(`Income ${t.jod(income)} · Expenses ${t.jod(expenses)} · Net ${t.signed(income - expenses)}`, `الدخل ${t.jod(income)} · المصاريف ${t.jod(expenses)} · الصافي ${t.signed(income - expenses)}`)}</strong></p>
      {shown.length ? (
        <Table onRow={(row) => setOpen({ mode: 'view', record: row.record })}
          columns={[[t('Date', 'التاريخ'), 'date'], [t('Description', 'الوصف'), 'what'], [t('Category', 'الفئة'), 'category'], [t('Type', 'النوع'), 'type'], [t('Amount', 'المبلغ'), 'amount', 'is-end']]}
          rows={shown.map((r) => ({ key: r.id, record: r, date: t.date(r.date), what: t(r.en, r.ar), category: names[r.category], type: r.amount > 0 ? <span className="is-safe">{t('Income', 'دخل')}</span> : t('Expense', 'مصروف'), amount: <b>{t.signed(r.amount * FILS)}</b> }))} />
      ) : ledger.length === 0 ? (
        <Empty title={t('No records yet', 'لا قيود بعد')} note={t('Add your first one, or import a file.', 'أضف أول قيد أو استورد ملفاً.')} />
      ) : (
        <Empty title={t(`No records match “${search}”`, `لا قيود تطابق «${search}»`)} note={t('Try another word, or clear the search.', 'جرّب كلمة أخرى أو امسح البحث.')}>
          <button type="button" className="btn" onClick={() => { setSearch(''); setCategory('all'); setType('all'); setFrom(''); setTo(''); }}>{t('Clear search', 'مسح البحث')}</button>
        </Empty>
      )}
      {open?.mode === 'add' && <TransactionForm onSave={save} onClose={() => setOpen(null)} />}
      {open?.mode === 'edit' && <TransactionForm record={record} onSave={save} onClose={() => setOpen(null)} />}
      {open?.mode === 'view' && (
        <Drawer title={t(record.en, record.ar)} onClose={() => setOpen(null)}
          actions={<><button type="button" className="btn is-primary" onClick={() => setOpen({ mode: 'edit', record })}>{t('Edit', 'تعديل')}</button><button type="button" className="btn" onClick={() => setOpen({ mode: 'delete', record })}>{t('Delete', 'حذف')}</button></>}>
          <Rows items={[[t('Amount', 'المبلغ'), t.signed(record.amount * FILS)], [t('Date', 'التاريخ'), t.date(record.date)], [t('Category', 'الفئة'), names[record.category]]].map(([title, value]) => ({ title, value }))} />
        </Drawer>
      )}
      {open?.mode === 'delete' && (
        <Dialog title={t('Delete this record?', 'حذف هذا القيد؟')} onClose={() => setOpen(null)}
          actions={<><button type="button" className="btn is-danger" onClick={() => { setLedger(ledger.filter((r) => r.id !== record.id)); setOpen(null); say(t('Record deleted', 'حُذف القيد')); }}>{t('Delete record', 'حذف القيد')}</button><button type="button" className="btn" onClick={() => setOpen(null)}>{t('Keep record', 'إبقاء القيد')}</button></>}>
          <p>{t(record.en, record.ar)} · {t.jod(Math.abs(record.amount) * FILS)} · {t.date(record.date)}. {t('Your recurring schedule is not affected. This cannot be undone.', 'لا يتأثر جدولك المتكرر، ولا يمكن التراجع.')}</p>
        </Dialog>
      )}
      {toast}
    </div>
  );
}

const itemTypes = (t) => ({
  salary: t('Salary', 'راتب'), rent: t('Rent', 'إيجار'), utility: t('Utility', 'خدمة'), supplier: t('Supplier', 'مورّد'),
  subscription: t('Subscription', 'اشتراك'), sales: t('Sales', 'مبيعات'), custom: t('Custom', 'آخر'),
});
// The example's lines carry no category of their own.
const demoTypes = { rent: 'rent', salaries: 'salary', electricityAndGas: 'utility', counterSales: 'sales' };
const typeOf = (item) => item.category ?? demoTypes[item.demoName];

export function Recurring({ model, saved, onBusinessChange }) {
  const t = useT();
  const types = itemTypes(t);
  const [editing, setEditing] = useState(null);
  const [stopping, setStopping] = useState(null);
  const [toast, say] = useToast();
  const items = model.business.regularItems;
  const cheques = [...new Map(model.business.checks.map((c) => [`${c.direction}|${c.who}`, c])).values()];
  const rowsFor = (direction) => [
    ...items.filter((i) => i.direction === direction).map((i) => ({
      key: i.id, item: i, category: types[typeOf(i)] ?? '—', next: t.day(i.howOften === 'every-day' ? model.dates[0] : `${model.months[0]}-${String(i.dayOfMonth).padStart(2, '0')}`), name: i.name,
      how: i.howOften === 'every-day' ? t('Every day', 'كل يوم') : t(`Monthly, day ${i.dayOfMonth}`, `شهرياً، يوم ${i.dayOfMonth}`),
      amount: t.signed(direction === 'in' ? i.amount : -i.amount),
    })),
    ...cheques.filter((c) => c.direction === direction).map((c) => ({
      key: c.id, category: t('By cheque', 'بشيك'), next: t.day(c.date), name: `${c.who} · ${t('by cheque', 'بشيك')}`, how: t(`Cheque, day ${Number(c.date.slice(8))}`, `شيك، يوم ${Number(c.date.slice(8))}`), amount: t.signed(direction === 'in' ? c.amount : -c.amount),
    })),
  ];
  // Cheques and monthly lines can be the same money, so only cheques are added for suppliers.
  const month = model.months[0];
  const monthly = (direction) => model.payments.filter((p) => p.direction === direction && p.date.startsWith(month)).reduce((sum, p) => sum + p.amount, 0);
  const daily = items.filter((i) => i.howOften === 'every-day' && i.direction === 'in').reduce((sum, i) => sum + i.amount, 0);
  const add = (category) => setEditing({ direction: category === 'sales' ? 'in' : 'out', howOften: 'once-a-month', dayOfMonth: 1, name: '', amount: 0, category });
  // The owner's own entries are edited by saved id, so demo names are not baked in.
  const write = (regularItems) => onBusinessChange({ ...saved, regularItems });
  const columns = [[t('Next', 'القادم'), 'next'], [t('Item', 'البند'), 'name'], [t('Category', 'الفئة'), 'category'], [t('Frequency', 'التكرار'), 'how'], [t('Amount', 'المبلغ'), 'amount', 'is-end']];

  return (
    <div className="stack">
      <PageHead title={t('Recurring items', 'البنود المتكررة')} note={t('Money that repeats. Kashif uses it in your forecast.', 'المبالغ التي تتكرر، وتدخل في توقعك.')}>
        <button type="button" className="btn is-primary" onClick={() => add('custom')}>{t('Add recurring item', 'أضف بنداً متكرراً')} +</button>
      </PageHead>
      <FinanceTabs current="recurring" />
      <p className="quiet">{t(`Monthly payments: ${t.jod(monthly('out'))}`, `الدفعات الشهرية: ${t.jod(monthly('out'))}`)}{daily > 0 && ` · ${t(`Every day in: ${t.jod(daily)}`, `الدخل اليومي: ${t.jod(daily)}`)}`}</p>
      {[['out', t('Money out', 'المصاريف')], ['in', t('Money in', 'الدخل')]].map(([direction, title]) => (
        <section key={direction}><h2>{title}</h2>
          <Table columns={columns} rows={rowsFor(direction)} onRow={(row) => row.item && setEditing(row.item)} />
        </section>
      ))}
      {[['subscription', t('Subscriptions', 'الاشتراكات'), t('Add a subscription', 'أضف اشتراكاً')], ['custom', t('Custom expenses', 'مصاريف أخرى'), t('Add a custom expense', 'أضف مصروفاً آخر')]].map(([category, title, action]) => {
        const found = items.filter((i) => i.direction === 'out' && i.category === category);
        return (
          <section key={category} className="section-head">
            <strong>{title} · {found.length ? found.map((i) => i.name).join('، ') : t('none recorded', 'لا يوجد')}</strong>
            <button type="button" className="btn is-ghost" onClick={() => add(category)}>{action} <Arrow /></button>
          </section>
        );
      })}
      <p className="quiet">{t('Items paid by cheque are the same money as the cheque. They are counted once.', 'البنود المدفوعة بشيك هي نفس مبلغ الشيك، وتُحسب مرة واحدة.')}</p>
      {editing && <RecurringForm item={editing} onClose={() => setEditing(null)} onStop={() => { setStopping(editing); setEditing(null); }}
        onSave={(next) => { write(next.id ? saved.regularItems.map((i) => (i.id === next.id ? next : i)) : [...saved.regularItems, { ...next, id: crypto.randomUUID() }]); setEditing(null); say(t('Saved', 'تم الحفظ')); }} />}
      {stopping && (
        <Dialog title={t(`Stop repeating ${stopping.name}?`, `إيقاف تكرار ${stopping.name}؟`)} onClose={() => setStopping(null)}
          actions={<><button type="button" className="btn is-danger" onClick={() => { write(saved.regularItems.filter((i) => i.id !== stopping.id)); setStopping(null); say(t(`${stopping.name} no longer repeats`, `لم يعد ${stopping.name} يتكرر`)); }}>{t('Stop repeating', 'إيقاف التكرار')}</button><button type="button" className="btn" onClick={() => setStopping(null)}>{t('Keep repeating', 'إبقاء التكرار')}</button></>}>
          <p>{t(`Payments from ${t.date(model.dates[0])} leave your forecast. Records already made stay.`, `تخرج الدفعات من توقعك ابتداءً من ${t.date(model.dates[0])}، وتبقى القيود السابقة.`)}</p>
        </Dialog>
      )}
      {toast}
    </div>
  );
}

function RecurringForm({ item, onSave, onStop, onClose }) {
  const t = useT();
  const [name, setName] = useState(item.name);
  const [value, setValue] = useState(item.amount ? String(item.amount / FILS) : '');
  const [direction, setDirection] = useState(item.direction);
  const [howOften, setHowOften] = useState(item.howOften);
  const [day, setDay] = useState(item.dayOfMonth ?? 1);
  const [category, setCategory] = useState(typeOf(item) ?? 'custom');
  const types = itemTypes(t);
  const [tried, setTried] = useState(false);
  const fils = parseDinars(value).fils;
  const save = () => {
    setTried(true);
    const dayOfMonth = howOften === 'every-day' ? null : Math.min(31, Math.max(1, Math.floor(Number(day)) || 1));
    // A renamed example line stops following the language: it is the owner's now.
    const { demoName, ...rest } = item;
    if (name.trim() && fils) onSave({ ...rest, ...(name === item.name && demoName ? { demoName } : {}), name: name.trim(), amount: fils, direction, howOften, dayOfMonth, category });
  };
  return (
    <Drawer title={item.id ? t(`Edit ${item.name}`, `تعديل ${item.name}`) : t('New recurring item', 'بند متكرر جديد')} onClose={onClose}
      actions={<><button type="button" className="btn is-primary" onClick={save}>{t('Save', 'حفظ')}</button>{item.id && <button type="button" className="btn" onClick={onStop}>{t('Stop repeating', 'إيقاف التكرار')}</button>}<button type="button" className="btn is-ghost" onClick={onClose}>{t('Cancel', 'إلغاء')}</button></>}>
      <Choices label={t('Type', 'النوع')} value={direction} onChange={setDirection} options={[['out', t('Expense', 'مصروف')], ['in', t('Income', 'دخل')]]} />
      <div className="field"><span>{t('Category', 'الفئة')}</span>
        <Choices label={t('Category', 'الفئة')} value={category} onChange={(next) => { setCategory(next); setDirection(next === 'sales' ? 'in' : 'out'); }} options={Object.entries(types)} />
      </div>
      <Field label={t('Name', 'الاسم')} placeholder={t('e.g. Oven maintenance', 'مثال: صيانة الفرن')} value={name} onChange={(e) => setName(e.target.value)} error={tried && !name.trim() && t('Enter a name', 'أدخل اسماً')} />
      <Field label={t('Amount', 'المبلغ')} unit={t('JOD', 'دينار')} inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} error={tried && !fils && t('Enter an amount above zero', 'أدخل مبلغاً أكبر من صفر')} />
      <Field label={t('Frequency', 'التكرار')} options={[['once-a-month', t('Monthly', 'شهري')], ['every-day', t('Daily', 'يومي')]]} value={howOften} onChange={(e) => setHowOften(e.target.value)} />
      {howOften === 'once-a-month' && <Field label={t('Day of the month', 'يوم الشهر')} type="number" min="1" max="31" value={day} onChange={(e) => setDay(e.target.value)} />}
    </Drawer>
  );
}

const sampleBalances = [
  { id: 'a', side: 'in', en: 'Customer A', ar: 'الزبون أ', total: 1000, paid: 300, due: '2026-12-18' },
  { id: 'b', side: 'in', en: 'Customer B', ar: 'الزبون ب', total: 450, paid: 0, due: '2027-01-04' },
  { id: 'c', side: 'in', en: 'Customer C', ar: 'الزبون ج', total: 300, paid: 0, due: '2027-01-20' },
  { id: 'x', side: 'out', en: 'Supplier X', ar: 'المورّد س', total: 500, paid: 0, due: '2027-01-06' },
  { id: 'y', side: 'out', en: 'Supplier Y', ar: 'المورّد ص', total: 250, paid: 0, due: '2027-01-21' },
];
const TODAY = Date.parse('2027-01-01');

export function Balances({ model, sample }) {
  const t = useT();
  const [records, setRecords] = useState(sampleBalances);
  const [open, setOpen] = useState(null);
  const [paying, setPaying] = useState(false);
  const [value, setValue] = useState('');
  const [method, setMethod] = useState('cash');
  const [paidOn, setPaidOn] = useState('2026-12-30');
  const [toast, say] = useToast();
  const owed = (side) => records.filter((r) => r.side === side).reduce((sum, r) => sum + r.total - r.paid, 0) * FILS;
  const record = records.find((r) => r.id === open);
  const left = record ? record.total - record.paid : 0;
  const paid = (parseDinars(value).fils || 0) / FILS;
  const urgency = (r) => {
    const days = Math.round((Date.parse(r.due) - TODAY) / 86_400_000);
    return days < 0 ? <Pill tone="risk">{t(`Overdue ${-days} days`, `متأخر ${-days} يوماً`)}</Pill> : <Pill tone={days < 7 ? 'caution' : 'neutral'}>{t(`Due in ${days} days`, `يستحق خلال ${days} يوماً`)}</Pill>;
  };
  // Balances covered by a cheque are the same money as the cheque.
  const covered = (direction) => model.business.checks.filter((c) => c.direction === direction && c.date.startsWith(model.months[0]));
  const total = (list) => list.reduce((sum, c) => sum + c.amount, 0);

  return (
    <div className="stack">
      <PageHead title={sample ? t('Owed & owing · sample', 'الذمم · عيّنة') : t('Owed & owing', 'الذمم')} note={sample ? t('How partial and overdue balances appear.', 'كيف تظهر الأرصدة الجزئية والمتأخرة.') : t('Who owes you, and whom you owe.', 'من يدين لك ولمن تدين.')}
        back={sample ? '#/finances/balances' : null} backLabel={t('Back to your balances', 'العودة إلى أرصدتك')} />
      <FinanceTabs current="balances" />
      {sample ? <>
        <p className="notice is-caution">{t('Sample records to show the layout. They are not yours and are not in any forecast.', 'قيود عيّنة لعرض الشكل. ليست قيودك ولا تدخل في أي توقع.')}</p>
        {[['in', t('Customers', 'الزبائن')], ['out', t('Suppliers', 'الموردون')]].map(([side, name]) => (
          <section key={side}><h2>{name} · {t(`${t.jod(owed(side))} outstanding`, `المتبقي ${t.jod(owed(side))}`)}</h2>
            <Table onRow={(row) => { setOpen(row.key); setPaying(false); setValue(''); setMethod('cash'); }}
              columns={[[t('Name', 'الاسم'), 'name'], [t('Due', 'الاستحقاق'), 'due'], [t('Urgency', 'الأولوية'), 'urgency'], [t('Outstanding', 'المتبقي'), 'left', 'is-end']]}
              rows={records.filter((r) => r.side === side && r.total > r.paid).map((r) => ({ key: r.id, name: t(r.en, r.ar), due: t.day(r.due), urgency: urgency(r), left: t.jod((r.total - r.paid) * FILS) }))} />
          </section>
        ))}
      </> : <>
        <Metrics big items={[
          [t('Customers owe you', 'لك عند الزبائن'), t.jod(total(covered('in'))), t(`Due in ${t.month(model.months[0])}`, `يستحق في ${t.month(model.months[0])}`)],
          [t('You owe suppliers', 'عليك للموردين'), t.jod(total(covered('out'))), t(`Due in ${t.month(model.months[0])}`, `يستحق في ${t.month(model.months[0])}`)],
          [t('Overdue', 'متأخر'), t.jod(0), t('Nothing is late', 'لا يوجد متأخرات'), 'safe'],
        ]} />
        <div className="split">
          {[['in', t('Customers', 'الزبائن')], ['out', t('Suppliers', 'الموردون')]].map(([direction, name]) => (
            <Rows key={direction} title={name} empty={t('Nothing owed or owing yet', 'لا ذمم بعد')}
              items={covered(direction).map((c) => ({ key: c.id, title: c.who, detail: t(`Due ${t.day(c.date)} · covered by a cheque`, `يستحق ${t.day(c.date)} · مغطى بشيك`), value: t.jod(c.amount) }))} />
          ))}
        </div>
        <p className="quiet">{t('A balance covered by a cheque is the same money. Kashif counts it once, under Cheques.', 'الرصيد المغطى بشيك هو المبلغ نفسه، ويحسبه كاشف مرة واحدة ضمن الشيكات.')}</p>
        <a className="text-link" href="#/finances/balances?sample">{t('See partial and overdue balances with sample records', 'شاهد الأرصدة الجزئية والمتأخرة بقيود عيّنة')} <Arrow /></a>
      </>}
      {record && (
        <Drawer title={paying ? t('Record a payment', 'سجّل دفعة') : t(record.en, record.ar)} onClose={() => setOpen(null)}
          actions={paying ? (
            <button type="button" className="btn is-primary" disabled={!paid || paid > left}
              onClick={() => { setRecords(records.map((r) => (r.id === record.id ? { ...r, paid: r.paid + paid } : r))); setOpen(null); say(t(`Sample payment saved · ${t.jod((left - paid) * FILS)} remains`, `حُفظت دفعة العيّنة · المتبقي ${t.jod((left - paid) * FILS)}`)); }}>{t('Save payment', 'حفظ الدفعة')}</button>
          ) : <button type="button" className="btn is-primary" onClick={() => setPaying(true)}>{t('Record a payment', 'سجّل دفعة')}</button>}>
          {paying ? <>
            <p>{t(record.en, record.ar)} · {t(`${t.jod(left * FILS)} outstanding`, `المتبقي ${t.jod(left * FILS)}`)}</p>
            <Field label={t('Amount received', 'المبلغ المستلم')} unit={t('JOD', 'دينار')} inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} hint={paid && paid <= left ? t(`${t.jod((left - paid) * FILS)} will remain outstanding`, `يبقى ${t.jod((left - paid) * FILS)}`) : null} error={paid > left && t('More than is outstanding', 'أكبر من المتبقي')} />
            <Field label={t('Date', 'التاريخ')} type="date" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} />
            <div className="field"><span>{t('Paid by', 'طريقة الدفع')}</span>
              <Choices label={t('Paid by', 'طريقة الدفع')} value={method} onChange={setMethod} options={[['cash', t('Cash', 'نقداً')], ['bank', t('Bank transfer', 'تحويل بنكي')], ['cheque', t('Cheque', 'شيك')]]} />
            </div>
            <p className="quiet">{t('Paid by cheque? Add it under Cheques. The balance is then covered and not counted twice.', 'دُفع بشيك؟ أضفه ضمن الشيكات ليُغطى الرصيد ولا يُحسب مرتين.')}</p>
            {method === 'cheque' && <a className="text-link" href="#/finances/cheques">{t('Add the cheque', 'أضف الشيك')} <Arrow /></a>}
          </> : (
            <Rows items={[[t('Invoice total', 'قيمة الفاتورة'), t.jod(record.total * FILS)], [t('Paid so far', 'المدفوع'), t.jod(record.paid * FILS)], [t('Outstanding', 'المتبقي'), t.jod(left * FILS)], [t('Due', 'الاستحقاق'), t.date(record.due)], [t('Phone', 'الهاتف'), t('Not added', 'غير مضاف')]].map(([title, v]) => ({ title, value: v }))} />
          )}
        </Drawer>
      )}
      {toast}
    </div>
  );
}
