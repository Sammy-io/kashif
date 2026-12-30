import { useState } from 'react';
import { FILS, useStored, useT } from '../lib.js';
import { Dialog, Empty, Metrics, PageHead, Pill, Table } from '../ui.jsx';
import { parseDinars } from '../../money/money.js';
import { history, ledgerKey } from './finances.jsx';

export function readCsv(text) {
  const [head = '', ...lines] = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((line) => line.trim());
  return { columns: head.split(',').map((c) => c.trim()), rows: lines.map((line) => line.split(',').map((c) => c.trim())) };
}

const validDate = (text) => /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text));

export function TransactionImport({ example }) {
  const t = useT();
  const [ledger, setLedger] = useStored(ledgerKey(example), example ? history : []);
  const [file, setFile] = useState(null);
  const [map, setMap] = useState({});
  const [step, setStep] = useState('upload');
  const [error, setError] = useState('');

  const choose = async (event) => {
    const chosen = event.target.files[0];
    if (!chosen) return;
    const data = readCsv(await chosen.text());
    if (!data.rows.length || data.columns.length < 2) { setError(t('This file has no rows Kashif can read.', 'لا توجد صفوف يمكن قراءتها في هذا الملف.')); return; }
    const find = (word) => Math.max(0, data.columns.findIndex((c) => c.toLowerCase().includes(word)));
    setFile({ ...data, name: chosen.name });
    setMap({ date: find('date'), amount: find('amount'), type: find('type'), description: find('desc') });
    setError('');
    setStep('map');
  };

  const records = file ? file.rows.map((row, i) => {
    const date = row[map.date] ?? '';
    const fils = parseDinars(row[map.amount] ?? '').fils;
    const out = !/^(income|in|دخل)$/i.test(row[map.type] ?? '');
    const text = row[map.description] || t('Imported', 'مستورد');
    const amount = fils ? (out ? -fils : fils) / FILS : null;
    const problem = !validDate(date) ? t('Date not valid', 'تاريخ غير صالح') : !fils ? t('Amount not valid', 'مبلغ غير صالح') : null;
    const duplicate = !problem && ledger.some((r) => r.date === date && r.amount === amount && (r.en === text || r.ar === text));
    return { id: `import-${Date.now()}-${i}`, date, amount, text, problem, duplicate };
  }) : [];
  const ready = records.filter((r) => !r.problem && !r.duplicate);

  const importNow = () => {
    setLedger([...ready.map((r) => ({ id: r.id, date: r.date, en: r.text, ar: r.text, category: 'other', amount: r.amount })), ...ledger].sort((a, b) => b.date.localeCompare(a.date)));
    setStep('done');
  };

  return (
    <div className="stack">
      <PageHead title={t('Import transactions', 'استيراد الحركات')} note={t('Bring in past income and expenses from a CSV file.', 'أدخل الدخل والمصاريف السابقة من ملف CSV.')} back="#/finances" backLabel={t('My Finances', 'أموالي')} />
      {step === 'upload' && (
        <label className="drop">
          <strong>{t('Add a CSV file', 'أضف ملف CSV')}</strong>
          <span className="quiet">{t('One row per payment: date, amount, type and description.', 'صف لكل دفعة: التاريخ والمبلغ والنوع والوصف.')}</span>
          <input type="file" accept=".csv,text/csv" onChange={choose} />
          {error && <span className="is-risk" role="alert">{error}</span>}
        </label>
      )}
      {step === 'map' && <>
        <p>{t('Check that Kashif read the file correctly.', 'تأكد أن كاشف قرأ الملف بشكل صحيح.')}</p>
        <div className="filters">
          {[['date', t('Date column', 'عمود التاريخ')], ['amount', t('Amount column', 'عمود المبلغ')], ['type', t('Income or expense column', 'عمود النوع')], ['description', t('Description column', 'عمود الوصف')]].map(([key, label]) => (
            <label key={key} className="field"><span>{label}</span><span className="field-box">
              <select value={map[key]} onChange={(e) => setMap({ ...map, [key]: Number(e.target.value) })}>{file.columns.map((c, i) => <option key={c} value={i}>{c}</option>)}</select>
            </span></label>
          ))}
        </div>
        <Table caption={`${file.name} · ${t('first 4 rows', 'أول 4 صفوف')}`} columns={file.columns.map((c, i) => [c, `c${i}`])}
          rows={file.rows.slice(0, 4).map((row) => Object.fromEntries(file.columns.map((_, i) => [`c${i}`, row[i]])))} />
        <div className="actions"><button type="button" className="btn is-primary" onClick={() => setStep('preview')}>{t('Continue', 'متابعة')}</button><button type="button" className="btn is-ghost" onClick={() => setStep('upload')}>{t('Back', 'رجوع')}</button></div>
      </>}
      {(step === 'preview' || step === 'confirm') && <>
        <h2>{t('Check before importing', 'تحقق قبل الاستيراد')}</h2>
        <p>{t(`${records.length} rows · ${ready.length} ready · ${records.filter((r) => r.duplicate).length} duplicates · ${records.filter((r) => r.problem).length} with an error`, `${records.length} صفوف · ${ready.length} جاهزة · ${records.filter((r) => r.duplicate).length} مكررة · ${records.filter((r) => r.problem).length} فيها خطأ`)}</p>
        <Table columns={[[t('Date', 'التاريخ'), 'date'], [t('Description', 'الوصف'), 'text'], [t('Amount', 'المبلغ'), 'amount'], [t('Check', 'الفحص'), 'check', 'is-end']]}
          rows={records.slice(0, 50).map((r) => ({ key: r.id, date: r.date, text: r.text, amount: r.amount === null ? '—' : t.signed(r.amount * FILS), check: r.problem ? <Pill tone="risk">{r.problem}</Pill> : r.duplicate ? <Pill>{t('Duplicate · skipped', 'مكرر · يُتخطى')}</Pill> : <Pill tone="safe">{t('Ready', 'جاهز')}</Pill> }))} />
        <p className="quiet">{t('A duplicate has the same date, amount and description as a record you already have.', 'المكرر له نفس التاريخ والمبلغ والوصف لقيد موجود.')}</p>
        <div className="actions"><button type="button" className="btn is-primary" disabled={!ready.length} onClick={() => setStep('confirm')}>{t(`Import ${ready.length} records`, `استورد ${ready.length} قيود`)}</button><button type="button" className="btn is-ghost" onClick={() => setStep('map')}>{t('Back', 'رجوع')}</button></div>
      </>}
      {step === 'confirm' && (
        <Dialog title={t(`Import ${ready.length} records?`, `استيراد ${ready.length} قيود؟`)} onClose={() => setStep('preview')}
          actions={<><button type="button" className="btn is-primary" onClick={importNow}>{t('Import', 'استيراد')}</button><button type="button" className="btn" onClick={() => setStep('preview')}>{t('Cancel', 'إلغاء')}</button></>}>
          <p>{t('These are past records, so your opening balance does not change.', 'هذه قيود سابقة، لذلك لا يتغير رصيدك الافتتاحي.')}</p>
        </Dialog>
      )}
      {step === 'done' && <>
        <Empty tone="safe" title={t('Import complete', 'اكتمل الاستيراد')} note={t(`${ready.length} records were added.`, `أُضيف ${ready.length} قيود.`)}>
          <a className="btn is-primary" href="#/finances/transactions">{t('View transactions', 'عرض الحركات')}</a>
        </Empty>
        <Metrics items={[[t('Imported', 'المستورد'), ready.length]]} />
      </>}
    </div>
  );
}
