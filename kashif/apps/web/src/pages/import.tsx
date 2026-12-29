import { applyImport, guessColumns, IMPORT_FIELDS, parseCsv, readRow, readRows, REQUIRED_FIELDS, TEMPLATE, undoImport, formatNumber, type Cell, type ColumnMap, type ImportField, type ImportRow, type Key } from '@kashif/core';
import { Download, FileSpreadsheet, TableProperties, Upload } from 'lucide-react';
import { useState, type DragEvent } from 'react';
import { go } from '../lib/router';
import { saveFile } from '../lib/save-file';
import { useApp } from '../lib/store';
import { Chip, Field, PageHead, Segmented } from '../ui/basics';

type Sheet = { name: string; head: Cell[]; rows: Cell[][] };
const FILTERS = ['all', 'ready', 'problems', 'dups'] as const;

async function readFile(file: File): Promise<Cell[][]> {
  if (/\.csv$/i.test(file.name)) return parseCsv(await file.text());
  const { readSheet } = await import('read-excel-file/browser');
  return (await readSheet(file)) as Cell[][];
}

export function ImportPage() {
  const { t, data, update, setToast } = useApp();
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [map, setMap] = useState<ColumnMap>({});
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [skip, setSkip] = useState<Set<number>>(new Set());
  const [error, setError] = useState<Key | null>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [show, setShow] = useState<(typeof FILTERS)[number]>('all');

  const load = (name: string, all: Cell[][]) => {
    const [head, ...body] = all.filter((r) => r.some((c) => c !== null && c !== undefined && String(c).trim() !== ''));
    if (!head || !body.length) return setError('imp.e.empty');
    if (body.length > 2000) return setError('imp.e.big');
    setError(null); setRows(null); setMap(guessColumns(head)); setSheet({ name, head, rows: body });
  };
  const take = async (file?: File) => {
    if (!file) return;
    setBusy(true); setError(null);
    try { load(file.name, await readFile(file)); } catch { setError('imp.e.read'); } finally { setBusy(false); }
  };
  const template = async () => {
    const { default: writeXlsx } = await import('write-excel-file/browser');
    const file = await writeXlsx(TEMPLATE.map((r, i) => r.map((v) => ({ value: v, type: typeof v === 'number' ? Number : String, fontWeight: i ? undefined : 'bold' }))) as never, { columns: [10, 14, 14, 30, 16, 16].map((width) => ({ width })) } as never).toBlob();
    await saveFile(file, 'kashif-template.xlsx').catch(() => setError('imp.e.save'));
  };
  const ok = (r: ImportRow) => !Object.keys(r.errors).length;
  const toCheck = () => { const next = readRows(sheet!.rows, map, data); setRows(next); setSkip(new Set(next.filter((r) => r.duplicate).map((r) => r.line))); setShow('all'); };
  const fix = (r: ImportRow, f: ImportField, v: string) => setRows(rows!.map((x) => (x.line === r.line ? readRow({ ...r.raw, [f]: v }, r.line, data) : x)));
  const chosen = rows?.filter((r) => ok(r) && !skip.has(r.line)) ?? [];
  const confirm = () => {
    const res = applyImport(data, chosen);
    update(() => res.data);
    setToast({ id: Date.now(), text: t('imp.done', { n: res.count }), undo: () => { update((d) => undoImport(d, res.importId)); setToast(null); } });
    go('money');
  };
  const step = rows ? 3 : sheet ? 2 : 1;
  const count = { all: rows?.length ?? 0, ready: rows?.filter(ok).length ?? 0, problems: rows?.filter((r) => !ok(r)).length ?? 0, dups: rows?.filter((r) => r.duplicate).length ?? 0 };
  const visible = rows?.filter((r) => show === 'all' || (show === 'ready' ? ok(r) : show === 'problems' ? !ok(r) : r.duplicate)) ?? [];
  const missing = (['amount', 'date', 'description'] as ImportField[]).some((f) => map[f] === undefined);
  return (
    <>
      <PageHead title={t('nav.import')} sub={t('imp.sub')} />
      <ol className="flex flex-wrap gap-x-8 gap-y-2 mb-5">{([1, 2, 3] as const).map((n) => <li key={n} aria-current={n === step ? 'step' : undefined} className={`flex items-center gap-2 font-semibold ${n === step ? '' : 'text-muted'}`}><span className={`num grid place-items-center size-7 rounded-full text-sm ${n <= step ? 'bg-primary text-white' : 'bg-sunken'}`}>{n}</span>{t(`imp.step${n}`)}</li>)}</ol>
      {error && <p role="alert" className="bg-bad-bg text-bad font-semibold rounded-2xl p-4 mb-5">{t(error)}</p>}

      {step === 1 && (
        <div onDragOver={(e: DragEvent) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e: DragEvent) => { e.preventDefault(); setOver(false); void take(e.dataTransfer.files[0]); }}
          className={`panel border-2 border-dashed p-10 sm:p-16 text-center ${over ? '!border-link bg-info-bg' : ''}`}>
          <FileSpreadsheet size={44} strokeWidth={1.4} className="mx-auto text-teal mb-4" aria-hidden /><p className="font-bold text-lg" aria-live="polite">{busy ? t('imp.reading') : t('imp.drop')}</p><p className="text-muted text-sm mt-1">{t('imp.dates')}</p>
          <div className="flex flex-wrap justify-center gap-2 mt-6">
            <label className="btn btn-main has-focus-visible:outline-2"><Upload size={17} aria-hidden />{t('imp.browse')}<input type="file" accept=".xlsx,.csv" className="sr-only" onChange={(e) => { void take(e.target.files?.[0]); e.target.value = ''; }} /></label>
            <button type="button" className="btn btn-line" onClick={() => void template()}><Download size={17} aria-hidden />{t('imp.template')}</button>
            <button type="button" className="btn btn-plain" onClick={() => load(t('imp.sample.name'), TEMPLATE)}><TableProperties size={17} aria-hidden />{t('imp.sample')}</button>
          </div>
        </div>
      )}

      {step === 2 && sheet && (
        <div className="grid lg:grid-cols-[380px_minmax(0,1fr)] gap-5 items-start">
          <section className="panel p-5 sm:p-6 space-y-3.5"><p className="text-muted">{t('imp.map.d')}</p>
            {IMPORT_FIELDS.map((f) => <Field key={f} label={<>{t(`imp.f.${f}`)}{!REQUIRED_FIELDS.includes(f) && <span className="font-normal text-muted"> ({t('imp.optional')})</span>}</>}>
              <select className="input" value={map[f] ?? ''} onChange={(e) => setMap({ ...map, [f]: e.target.value === '' ? undefined : Number(e.target.value) })}><option value="">{t('imp.notused')}</option>{sheet.head.map((h, i) => <option key={i} value={i}>{String(h ?? i + 1)}</option>)}</select></Field>)}
            {missing && <p className="text-warn text-sm font-semibold">{t('imp.needcols')}</p>}
            <div className="flex gap-2 pt-2"><button type="button" className="btn btn-line" onClick={() => setSheet(null)}>{t('btn.back')}</button><button type="button" className="btn btn-main flex-1" disabled={missing} onClick={toCheck}>{t('btn.next')}</button></div></section>
          <section className="panel overflow-x-auto"><p className="p-4 font-bold">{sheet.name}</p><table className="w-full text-sm"><thead><tr>{sheet.head.map((h, i) => <th key={i} className="th">{String(h ?? '')}</th>)}</tr></thead>
            <tbody>{sheet.rows.slice(0, 8).map((r, i) => <tr key={i}>{sheet.head.map((_, j) => { const v = r[j]; return <td key={j} className="td whitespace-nowrap">{v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? '')}</td>; })}</tr>)}</tbody></table></section>
        </div>
      )}

      {step === 3 && rows && (
        <section className="panel"><div className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <Segmented label={t('imp.step3')} value={show} onChange={setShow} options={FILTERS.map((id) => ({ id, label: `${t(id === 'all' ? 'money.all' : `imp.${id}`)} (${count[id]})` }))} />
          <div className="flex gap-2"><button type="button" className="btn btn-line" onClick={() => setRows(null)}>{t('btn.back')}</button><button type="button" className="btn btn-main" disabled={!chosen.length} onClick={confirm}>{t('imp.confirm', { n: chosen.length })}</button></div></div>
          {count.problems > 0 && <p className="px-5 pb-3 text-muted">{t('imp.fix')}</p>}
          <div className="overflow-x-auto"><table className="w-full text-sm min-w-[860px]"><thead><tr><th className="th ps-5">{t('imp.line')}</th>{IMPORT_FIELDS.map((f) => <th key={f} className="th">{t(`imp.f.${f}`)}</th>)}<th className="th">{t('f.status')}</th></tr></thead>
            <tbody>{visible.map((r) => <tr key={r.line} className={skip.has(r.line) ? 'opacity-60' : ''}>
              <td className="td ps-5"><label className="flex items-center gap-2 num"><input type="checkbox" className="size-5 accent-[var(--primary)]" aria-label={`${t('imp.include')} ${r.line}`} disabled={!ok(r)} checked={ok(r) && !skip.has(r.line)} onChange={(e) => { const s = new Set(skip); if (e.target.checked) s.delete(r.line); else s.add(r.line); setSkip(s); }} />{r.line}</label></td>
              {IMPORT_FIELDS.map((f) => <td key={f} className="td align-top">{r.errors[f] ? <><input className="input !min-h-10 min-w-28" aria-label={`${t(`imp.f.${f}`)} ${r.line}`} aria-invalid defaultValue={r.raw[f]} onBlur={(e) => e.target.value !== r.raw[f] && fix(r, f, e.target.value)} /><span className="text-bad text-[13px]">{t(r.errors[f] as Key)}</span></>
                : f === 'type' ? t(r.value.dir === 'in' ? 'dir.in' : 'dir.out') : f === 'amount' ? <b className="num">{formatNumber(r.value.amount ?? 0, 3)}</b> : f === 'date' ? <span className="num">{r.value.date}</span> : f === 'category' ? t(`cat.${r.value.category}` as Key) : r.value[f]}</td>)}
              <td className="td">{!ok(r) ? <Chip tone="bad">{t('imp.problems')}</Chip> : r.duplicate ? <Chip tone="warn">{t('imp.dups')}</Chip> : <Chip tone="good">{t('imp.ready')}</Chip>}</td></tr>)}</tbody></table></div>
        </section>
      )}
    </>
  );
}
