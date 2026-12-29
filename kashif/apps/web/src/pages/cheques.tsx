import { chequeView, formatDate, say, settleCheque, upsert, without, type Cheque, type ChequeStatus, type ChequeView, type Dir } from '@kashif/core';
import { FlaskConical, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { go } from '../lib/router';
import { useApp } from '../lib/store';
import { Chip, Empty, Money, PageHead, Say, Segmented } from '../ui/basics';

export const VIEW_TONE: Record<ChequeView, 'good' | 'warn' | 'bad' | 'mute' | 'info'> = { pending: 'mute', soon: 'warn', overdue: 'bad', cleared: 'good', bounced: 'bad', cancelled: 'mute' };
const STATUSES: ChequeStatus[] = ['pending', 'cleared', 'bounced', 'cancelled'];
const FILTERS = ['all', 'pending', 'soon', 'cleared', 'bounced', 'cancelled'] as const;

/** Opens the simulator with this cheque bouncing. The cheque itself is not touched. */
export function useWhatIf() {
  const { setDraft, setExtras } = useApp();
  return (c: Cheque) => {
    const name = (l: 'en' | 'ar') => `${l === 'en' ? 'Cheque bounces' : 'شيك يرجع'}: ${say(c.party, l)}`;
    setExtras([]);
    setDraft({ scenarioId: null, dirty: true, name: { en: name('en'), ar: name('ar') }, decision: { kind: 'bounce', refId: c.id, amount: c.amount, date: c.due, fee: 0 } });
    go('simulator');
  };
}

function ChequesPage({ dir }: { dir: Dir }) {
  const { t, lang, data, now, update, setModal } = useApp();
  const whatIf = useWhatIf();
  const [f, setF] = useState<(typeof FILTERS)[number]>('all');
  const mine = data.cheques.filter((c) => c.dir === dir).sort((a, b) => (a.due < b.due ? -1 : 1));
  const rows = mine.filter((c) => { const v = chequeView(c, now); return f === 'all' || v === f || (f === 'pending' && v === 'overdue'); });
  const sum = (pred: (v: ChequeView) => boolean) => mine.reduce((s, c) => (pred(chequeView(c, now)) ? s + c.amount : s), 0);
  const waiting = sum((v) => v === 'pending' || v === 'soon' || v === 'overdue');
  const cleared = sum((v) => v === 'cleared');
  const next = mine.find((c) => ['pending', 'soon'].includes(chequeView(c, now)));
  const status = (c: Cheque) => (
    <select aria-label={`${t('f.status')}: ${c.number}`} className={`input !min-h-10 !w-auto !rounded-full text-sm font-semibold ${{ pending: '', cleared: '!bg-good-bg text-good', bounced: '!bg-bad-bg text-bad', cancelled: 'text-muted' }[c.status]}`} value={c.status}
      onChange={(e) => update((d) => ({ ...d, cheques: upsert(d.cheques, settleCheque(c, e.target.value as ChequeStatus, now)) }), t('toast.saved'))}>
      {STATUSES.map((s) => <option key={s} value={s}>{t(`st.${s}`)}</option>)}
    </select>
  );
  /** Only shown when the date adds something to the status the owner chose. */
  const chip = (c: Cheque) => { const v = chequeView(c, now); return v === c.status ? null : <Chip tone={VIEW_TONE[v]}>{t(`st.${v}`)}</Chip>; };
  const actions = (c: Cheque) => (
    <div className="flex justify-end">
      {dir === 'in' && c.status === 'pending' && c.due >= data.business.balanceDate && <button type="button" className="btn btn-plain !px-3 xl:!whitespace-normal xl:text-start" onClick={() => whatIf(c)}><FlaskConical size={17} aria-hidden />{t('ch.whatif')}</button>}
      <button type="button" className="btn btn-plain !px-2.5" title={t('btn.edit')} aria-label={`${t('btn.edit')}: ${c.number}`} onClick={() => setModal({ type: 'cheque', dir, item: c })}><Pencil size={17} /></button>
      <button type="button" className="btn btn-bad !px-2.5" title={t('btn.delete')} aria-label={`${t('btn.delete')}: ${c.number}`} onClick={() => update((d) => ({ ...d, cheques: without(d.cheques, c.id) }), t('toast.deleted'))}><Trash2 size={17} /></button>
    </div>
  );
  return (
    <>
      <PageHead title={t(dir === 'in' ? 'nav.incoming' : 'nav.outgoing')} sub={dir === 'in' ? t('ch.sub') : t('ch.out.d')}>
        <button type="button" className="btn btn-main" onClick={() => setModal({ type: 'cheque', dir })}><Plus size={17} aria-hidden />{t(dir === 'in' ? 'qa.chin' : 'qa.chout')}</button>
      </PageHead>
      <div className="grid sm:grid-cols-3 gap-3 sm:gap-4 mb-5">
        <div className="panel p-5 border-dashed"><p className="text-sm font-semibold text-muted">{t(dir === 'in' ? 'ch.sum.expected' : 'ch.sum.owed')}</p><p className="text-2xl font-bold mt-1"><Money v={waiting} /></p></div>
        <div className="panel p-5"><p className="text-sm font-semibold text-muted">{t('ch.sum.confirmed')}</p><p className="text-2xl font-bold mt-1 text-good"><Money v={cleared} /></p></div>
        <div className="panel p-5"><p className="text-sm font-semibold text-muted">{t('dash.upcoming')}</p>{next ? <p className="font-bold mt-1"><Say v={next.party} /><span className="block text-muted font-normal text-sm">{formatDate(next.due, lang, 'full')}<b className="text-ink ms-3"><Money v={next.amount} /></b></span></p> : <p className="text-muted mt-1">{t('dash.nocheques')}</p>}</div>
      </div>
      <div className="panel">
        <div className="p-4 overflow-x-auto"><Segmented label={t('f.status')} value={f} onChange={setF} options={FILTERS.map((id) => ({ id, label: t(id === 'all' ? 'money.all' : `st.${id}`) }))} /></div>
        {!rows.length ? <Empty text={t(mine.length ? 'money.nomatch' : 'ch.empty')} /> : (
          <>
            <table className="hidden xl:table w-full">
              <thead><tr><th className="th ps-5">{t('ch.number')}</th><th className="th">{t(dir === 'in' ? 'ch.from' : 'ch.to')}</th><th className="th">{t('ch.due')}</th><th className="th">{t('f.amount')}</th><th className="th">{t('f.status')}</th><th><span className="sr-only">{t('btn.edit')}</span></th></tr></thead>
              <tbody>{rows.map((c) => (
                <tr key={c.id} className="hover:bg-sunken"><td className="td ps-5 num" dir="ltr" style={{ textAlign: 'start' }}>{c.number}</td><td className="td"><b><Say v={c.party} /></b>{say(c.notes, lang) && <span className="block text-[13px] text-muted"><Say v={c.notes} /></span>}</td><td className="td num whitespace-nowrap">{formatDate(c.due, lang, 'full')}</td><td className="td font-bold"><Money v={c.amount} d={3} /></td>
                  <td className="td"><div className="flex flex-wrap items-center gap-2">{status(c)}{chip(c)}</div></td><td className="td">{actions(c)}</td></tr>))}
              </tbody>
            </table>
            <ul className="xl:hidden">{rows.map((c) => (
              <li key={c.id} className="border-t border-line p-4"><div className="flex justify-between gap-3"><b className="min-w-0"><Say v={c.party} /></b><b><Money v={c.amount} d={3} /></b></div>
                <div className="flex justify-between items-center gap-2 mt-1 mb-2 text-[13px] text-muted"><span>{formatDate(c.due, lang, 'full')}</span>{chip(c)}</div><div className="flex flex-wrap items-center justify-between gap-1">{status(c)}{actions(c)}</div></li>))}
            </ul>
          </>
        )}
      </div>
    </>
  );
}
export const IncomingPage = () => <ChequesPage dir="in" />;
export const OutgoingPage = () => <ChequesPage dir="out" />;
