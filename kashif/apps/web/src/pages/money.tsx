import { formatDate, isOverdue, say, settleTxn, toLatinDigits, upsert, without, type Dir, type Key, type Txn } from '@kashif/core';
import { Check, Minus, Pencil, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../lib/store';
import { Chip, Empty, Field, Money, PageHead, Say, Segmented } from '../ui/basics';
import { CATEGORIES } from '../ui/forms';

export function MoneyPage() {
  const { t, lang, data, now, update, setModal } = useApp();
  const [dir, setDir] = useState<'all' | Dir>('all');
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const needle = toLatinDigits(q.trim().toLowerCase());
  const rows = data.txns.filter((x) => (dir === 'all' || x.dir === dir) && (!cat || x.category === cat)
    && (!needle || say(x.description, lang).toLowerCase().includes(needle))
    // A repeating item matches a date range if any of its repeats can fall inside it.
    && (!from || x.date >= from || (x.repeat !== 'none' && (!x.until || x.until >= from))) && (!to || x.date <= to))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const filtered = dir !== 'all' || cat || q || from || to;
  const clear = () => { setDir('all'); setCat(''); setQ(''); setFrom(''); setTo(''); };
  const catName = (c: string) => t((`cat.${c}` in CAT_OK ? `cat.${c}` : 'cat.other_out') as Key);
  const state = (x: Txn) => x.repeat !== 'none' ? <Chip tone="info">{t(`rep.${x.repeat}`)}</Chip>
    : x.status === 'done' ? <Chip tone="good"><Check size={13} aria-hidden />{t(x.dir === 'in' ? 'money.done.in' : 'money.done.out')}</Chip>
      : isOverdue(x, now) ? <Chip tone="bad">{t('money.late')}</Chip> : <Chip tone="mute">{t('cash.expected')}</Chip>;
  const actions = (x: Txn) => (
    <div className="flex justify-end">
      {x.repeat === 'none' && <button type="button" className="btn btn-plain !px-2.5" title={t(x.status === 'done' ? 'money.unmark' : x.dir === 'in' ? 'money.mark.in' : 'money.mark.out')} aria-label={t(x.status === 'done' ? 'money.unmark' : x.dir === 'in' ? 'money.mark.in' : 'money.mark.out')}
        onClick={() => update((d) => ({ ...d, txns: upsert(d.txns, settleTxn(x, x.status !== 'done', now)) }), t('toast.saved'))}>{x.status === 'done' ? <RotateCcw size={17} /> : <Check size={18} />}</button>}
      <button type="button" className="btn btn-plain !px-2.5" title={t('btn.edit')} aria-label={`${t('btn.edit')}: ${say(x.description, lang)}`} onClick={() => setModal({ type: 'txn', dir: x.dir, item: x })}><Pencil size={17} /></button>
      <button type="button" className="btn btn-bad !px-2.5" title={t('btn.delete')} aria-label={`${t('btn.delete')}: ${say(x.description, lang)}`} onClick={() => update((d) => ({ ...d, txns: without(d.txns, x.id) }), t('toast.deleted'))}><Trash2 size={17} /></button>
    </div>
  );
  const amount = (x: Txn) => <b className={x.dir === 'in' ? 'text-good' : ''}>{x.dir === 'in' ? '+' : '-'}<Money v={x.amount} d={3} /></b>;
  return (
    <>
      <PageHead title={t('nav.money')} sub={t('money.sub')}>
        <button type="button" className="btn btn-main" onClick={() => setModal({ type: 'txn', dir: 'in' })}><Plus size={17} aria-hidden />{t('money.addin')}</button>
        <button type="button" className="btn btn-line" onClick={() => setModal({ type: 'txn', dir: 'out' })}><Minus size={17} aria-hidden />{t('money.addout')}</button>
      </PageHead>
      <div className="panel">
        <div className="p-4 sm:p-5 grid gap-4 md:grid-cols-2 xl:grid-cols-[auto_1.4fr_1fr_160px_160px] items-end">
          <Segmented label={t('f.type')} value={dir} onChange={(v) => { setDir(v); setCat(''); }} options={[{ id: 'all', label: t('money.all') }, { id: 'in', label: t('dir.in') }, { id: 'out', label: t('dir.out') }]} />
          <div className="relative"><Search size={18} className="absolute start-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden /><input className="input !ps-11" type="search" placeholder={t('money.search')} aria-label={t('money.search')} value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <select className="input" aria-label={t('f.category')} value={cat} onChange={(e) => setCat(e.target.value)}><option value="">{t('money.allcats')}</option>{(dir === 'all' ? [...CATEGORIES.in, ...CATEGORIES.out] : CATEGORIES[dir]).map((c) => <option key={c} value={c}>{catName(c)}</option>)}</select>
          <Field label={t('money.from')}><input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label={t('money.to')}><input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
          {filtered && <button type="button" className="btn btn-plain w-fit" onClick={clear}>{t('btn.clear')}</button>}
        </div>
        {!rows.length ? <Empty text={t(data.txns.length ? 'money.nomatch' : 'money.empty')} /> : (
          <>
            <table className="hidden xl:table w-full">
              <thead><tr>{(['f.date', 'f.description', 'f.category', 'f.status', 'f.amount'] as Key[]).map((k) => <th key={k} className="th first:ps-5">{t(k)}</th>)}<th><span className="sr-only">{t('btn.edit')}</span></th></tr></thead>
              <tbody>{rows.map((x) => (
                <tr key={x.id} className="hover:bg-sunken"><td className="td ps-5 whitespace-nowrap num">{formatDate(x.date, lang, 'full')}</td><td className="td font-semibold"><Say v={x.description} /></td><td className="td text-muted">{catName(x.category)}</td><td className="td">{state(x)}</td><td className="td whitespace-nowrap">{amount(x)}</td><td className="td">{actions(x)}</td></tr>))}
              </tbody>
            </table>
            <ul className="xl:hidden">{rows.map((x) => (
              <li key={x.id} className="border-t border-line p-4"><div className="flex justify-between gap-3"><span className="font-semibold min-w-0"><Say v={x.description} /></span>{amount(x)}</div>
                <div className="flex justify-between items-center gap-2 mt-1"><span className="text-[13px] text-muted">{formatDate(x.date, lang, 'full')}</span>{state(x)}</div>{actions(x)}</li>))}
            </ul>
          </>
        )}
      </div>
    </>
  );
}
const CAT_OK = Object.fromEntries([...CATEGORIES.in, ...CATEGORIES.out].map((c) => [`cat.${c}`, 1]));
