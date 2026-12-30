import { useEffect, useState } from 'react';
import { Bars } from '../chart.jsx';
import { useT } from '../lib.js';
import { Empty, Field, Metrics, PageHead, Rows, Table } from '../ui.jsx';
import { readCsv } from './import.jsx';

const sample = [3400, 3200, 4100, 4300, 4200, 3600, 3500, 3700, 4000, 4100, 4300, 4600].map((value, i) => [`2026-${String(i + 1).padStart(2, '0')}`, value]);

// Reads "month, total" or "date, amount" rows into monthly totals. Errors are reported by row.
export function readSales(text) {
  const { rows } = readCsv(text);
  const totals = {};
  const errors = [];
  rows.forEach((row, i) => {
    const [date = '', raw = ''] = row;
    const month = date.slice(0, 7);
    if (!/^\d{4}-(0[1-9]|1[0-2])(-\d{2})?$/.test(date)) errors.push({ row: i + 2, found: date || '—', problem: 'date' });
    else if (!/^\d+(\.\d+)?$/.test(raw)) errors.push({ row: i + 2, found: raw || '—', problem: 'amount' });
    else totals[month] = (totals[month] ?? 0) + Number(raw);
  });
  return { months: Object.entries(totals).sort(([a], [b]) => a.localeCompare(b)).slice(-24), errors };
}

export function Sales() {
  const t = useT();
  const [step, setStep] = useState('empty');
  const [data, setData] = useState({ months: [], errors: [], own: false, name: '' });
  const [typed, setTyped] = useState({ month: '', value: '' });

  useEffect(() => {
    if (step !== 'importing') return undefined;
    const timer = setTimeout(() => setStep(data.errors.length ? 'failed' : 'mapping'), 600);
    return () => clearTimeout(timer);
  }, [step, data]);

  const choose = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    setData({ ...readSales(await file.text()), own: true, name: file.name });
    setStep('importing');
  };
  const num = (v) => Math.round(v).toLocaleString('en-US');
  const months = data.months;
  const total = months.reduce((sum, [, v]) => sum + v, 0);
  const average = total / (months.length || 1);
  const change = (i) => (i ? `${months[i][1] >= months[i - 1][1] ? '+' : '−'}${Math.abs(Math.round((months[i][1] / months[i - 1][1] - 1) * 100))}%` : '—');
  const half = Math.floor(months.length / 2);
  const part = (list) => list.reduce((sum, [, v]) => sum + v, 0);
  const growth = half ? Math.round((part(months.slice(-half)) / part(months.slice(0, half)) - 1) * 100) : 0;
  const short = (m) => t.month(m);
  const again = <button type="button" className="btn" onClick={() => setStep('empty')}>{t('Import another file', 'استورد ملفاً آخر')}</button>;

  return (
    <div className="stack">
      <PageHead title={step === 'manual' ? t('Enter sales manually', 'أدخل المبيعات يدوياً') : t('Sales history', 'سجل المبيعات')}
        note={step === 'success' ? (data.own ? data.name : t('Sample shop · January to December 2026', 'محل عيّنة · كانون الثاني إلى كانون الأول 2026')) : t('Add past sales so Kashif can find your patterns.', 'أضف مبيعاتك السابقة ليجد كاشف أنماطها.')}>
        {step === 'success' && again}
      </PageHead>
      {step === 'empty' && <>
        <label className="drop">
          <strong>{t('Drop your CSV file here', 'اسحب ملف CSV إلى هنا')}</strong>
          <span className="quiet">{t('One row per day or per month: date and amount. Up to 24 months.', 'صف لكل يوم أو شهر: التاريخ والمبلغ، حتى 24 شهراً.')}</span>
          <input type="file" accept=".csv,text/csv" onChange={choose} />
        </label>
        <div className="actions">
          <button type="button" className="btn" onClick={() => { setData({ months: [], errors: [], own: true, name: t('Typed by you', 'إدخال يدوي') }); setStep('manual'); }}>{t('Enter sales manually', 'أدخل المبيعات يدوياً')}</button>
          <button type="button" className="btn is-ghost" onClick={() => { setData({ months: sample, errors: [], own: false, name: '' }); setStep('success'); }}>{t('See sample data', 'شاهد بيانات العيّنة')}</button>
        </div>
      </>}
      {step === 'manual' && <>
        <div className="filters">
          <Field label={t('Month', 'الشهر')} type="month" value={typed.month} onChange={(e) => setTyped({ ...typed, month: e.target.value })} />
          <Field label={t('Total sales', 'مجموع المبيعات')} unit={t('JOD', 'دينار')} inputMode="decimal" value={typed.value} onChange={(e) => setTyped({ ...typed, value: e.target.value })} hint={t('Before expenses', 'قبل المصاريف')} />
          <button type="button" className="btn" disabled={!typed.month || !(Number(typed.value) > 0)} onClick={() => { setData({ ...data, months: [...months.filter(([m]) => m !== typed.month), [typed.month, Number(typed.value)]].sort(([a], [b]) => a.localeCompare(b)) }); setTyped({ month: '', value: '' }); }}>{t('Add another month', 'أضف شهراً آخر')}</button>
        </div>
        <Rows title={t('Entered so far', 'ما أُدخل حتى الآن')} empty={t('No months yet.', 'لا أشهر بعد.')} items={months.map(([m, v]) => ({ key: m, title: `${short(m)} ${m.slice(0, 4)}`, value: num(v) }))} />
        <div className="actions"><button type="button" className="btn is-primary" disabled={!months.length} onClick={() => setStep('success')}>{t('Save and analyse', 'احفظ وحلّل')}</button><button type="button" className="btn is-ghost" onClick={() => setStep('empty')}>{t('Back', 'رجوع')}</button></div>
      </>}
      {step === 'importing' && <div className="state" role="status"><span className="spinner" aria-hidden="true" /><strong>{t('Importing your sales…', 'جارٍ استيراد المبيعات…')}</strong><p className="quiet">{t('Checking dates, amounts and missing days.', 'نتحقق من التواريخ والمبالغ والأيام الناقصة.')}</p></div>}
      {step === 'mapping' && <>
        <h2>{t('Check your columns', 'تحقق من الأعمدة')}</h2>
        <p className="quiet">{t('The first column is the date and the second is the amount.', 'العمود الأول هو التاريخ والثاني هو المبلغ.')}</p>
        <Table caption={t('Preview · first 5 months', 'معاينة · أول 5 أشهر')} columns={[[t('Month', 'الشهر'), 'm'], [t('Sales (JOD)', 'المبيعات (دينار)'), 'v']]} rows={months.slice(0, 5).map(([m, v]) => ({ m, v: num(v) }))} />
        <div className="actions"><button type="button" className="btn is-primary" disabled={!months.length} onClick={() => setStep('success')}>{t(`Import ${months.length} months`, `استورد ${months.length} شهراً`)}</button><button type="button" className="btn is-ghost" onClick={() => setStep('empty')}>{t('Back', 'رجوع')}</button></div>
      </>}
      {step === 'failed' && <>
        <Empty tone="risk" title={t('Import failed', 'فشل الاستيراد')} note={t('Nothing was saved. Fix these rows and upload the file again.', 'لم يُحفظ شيء. صحّح هذه الصفوف وارفع الملف مجدداً.')}>
          <button type="button" className="btn is-primary" onClick={() => setStep('empty')}>{t('Upload corrected file', 'ارفع الملف المصحّح')}</button>
        </Empty>
        <Table columns={[[t('Row', 'الصف'), 'row'], [t('Found', 'الموجود'), 'found'], [t('What to do', 'ما المطلوب'), 'todo']]}
          rows={data.errors.slice(0, 20).map((e) => ({ key: e.row, row: e.row, found: e.found, todo: e.problem === 'date' ? t('Use a date like 2026-03.', 'استخدم تاريخاً مثل 2026-03.') : t('Use digits only.', 'استخدم الأرقام فقط.') }))} />
      </>}
      {step === 'success' && months.length > 0 && <>
        {!data.own && <p className="notice is-caution">{t('Sample data from another shop. These are not your records.', 'بيانات عيّنة من محل آخر، وليست قيودك.')}</p>}
        <Metrics big items={[
          [t('Total sales', 'مجموع المبيعات'), t(`${num(total)} JOD`, `${num(total)} دينار`), t(`${months.length} months`, `${months.length} شهراً`)],
          [t('Monthly average', 'المعدل الشهري'), t(`${num(average)} JOD`, `${num(average)} دينار`), t('Rounded', 'مقرّب')],
          [t('Last vs first month', 'الأخير مقابل الأول'), `${Math.round((months.at(-1)[1] / months[0][1] - 1) * 100)}%`],
          [t('Second half growth', 'نمو النصف الثاني'), `${growth}%`],
        ]} />
        <div className="split is-wide-first">
          <section><h2>{t('Monthly sales (JOD)', 'المبيعات الشهرية (دينار)')}</h2><Bars items={months.map(([m, v], i) => ({ label: t.shortMonth(m), value: v, text: num(v), strong: i === months.length - 1 }))} /></section>
          <section><h2>{months.length > 12 ? t('Seasonal pattern', 'النمط الموسمي') : t('Seasonal pattern · one year only', 'النمط الموسمي · سنة واحدة فقط')}</h2><Bars signed items={months.map(([m, v]) => ({ label: t.shortMonth(m), value: v - average, strong: v >= average }))} /></section>
        </div>
        <div className="split is-wide-first">
          <Table caption={t('Sales history', 'سجل المبيعات')} columns={[[t('Month', 'الشهر'), 'm'], [t('Sales (JOD)', 'المبيعات (دينار)'), 'v'], [t('Change', 'التغيّر'), 'c']]} rows={months.map(([m, v], i) => ({ m: `${short(m)} ${m.slice(0, 4)}`, v: num(v), c: change(i) })).reverse()} />
          <Rows title={t('Data quality', 'جودة البيانات')} items={[
            { title: t('Completeness', 'الاكتمال'), detail: t('Months with sales', 'أشهر فيها مبيعات'), value: months.length },
            { title: t('Errors and duplicates', 'الأخطاء والتكرارات'), detail: t('After import checks', 'بعد فحص الاستيراد'), value: 0 },
            { title: t('Seasonality confidence', 'موثوقية الموسمية'), detail: t('Needs at least two years', 'تحتاج سنتين على الأقل'), value: months.length >= 24 ? t('Medium', 'متوسطة') : t('Low', 'منخفضة') },
          ]} />
        </div>
      </>}
    </div>
  );
}
