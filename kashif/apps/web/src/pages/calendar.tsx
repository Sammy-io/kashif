import { addDays, addMonths, chequeView, endOfMonth, formatDate, formatMonth, monthKey, say, startOfMonth, weekday, WEEKDAYS } from '@kashif/core';
import { ArrowDownToLine, ArrowUpFromLine, ChevronLeft, ChevronRight, FlaskConical, Pencil } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../lib/store';
import { Chip, Money, PageHead, Say } from '../ui/basics';
import { useWhatIf, VIEW_TONE } from './cheques';

export function CalendarPage() {
  const { t, lang, data, now, setModal } = useApp();
  const whatIf = useWhatIf();
  const [month, setMonth] = useState(startOfMonth(now));
  const [picked, setPicked] = useState<string | null>(null);
  const last = endOfMonth(month);
  const cheques = data.cheques.filter((c) => monthKey(c.due) === monthKey(month)).sort((a, b) => (a.due < b.due ? -1 : 1));
  const cells: (string | null)[] = [...Array.from({ length: weekday(month) }, () => null), ...Array.from({ length: Number(last.slice(8)) }, (_, i) => addDays(month, i))];
  const list = picked ? cheques.filter((c) => c.due === picked) : cheques;
  const sum = (dir: 'in' | 'out') => cheques.filter((c) => c.dir === dir && !['bounced', 'cancelled'].includes(c.status)).reduce((s, c) => s + c.amount, 0);
  const move = (n: number) => { setMonth(addMonths(month, n)); setPicked(null); };
  return (
    <>
      <PageHead title={t('nav.calendar')} sub={t('ch.sub')}>
        <button type="button" className="btn btn-line" onClick={() => setModal({ type: 'cheque', dir: 'in' })}><ArrowDownToLine size={17} aria-hidden />{t('qa.chin')}</button>
        <button type="button" className="btn btn-line" onClick={() => setModal({ type: 'cheque', dir: 'out' })}><ArrowUpFromLine size={17} aria-hidden />{t('qa.chout')}</button>
      </PageHead>
      <div className="grid xl:grid-cols-[minmax(0,1fr)_380px] gap-5 items-start">
        <section className="panel p-3 sm:p-6">
          <div className="flex items-center justify-between mb-4"><h2 className="font-bold text-xl" aria-live="polite">{formatMonth(monthKey(month), lang)}</h2>
            <div className="flex gap-2"><button type="button" className="btn btn-line !px-3" aria-label={t('ch.prev')} onClick={() => move(-1)}><ChevronLeft size={19} className="rtl:-scale-x-100" /></button><button type="button" className="btn btn-line !px-3" aria-label={t('ch.nextm')} onClick={() => move(1)}><ChevronRight size={19} className="rtl:-scale-x-100" /></button></div></div>
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {WEEKDAYS[lang].map((d) => <p key={d} className="text-center text-[12px] sm:text-[13px] font-semibold text-muted pb-1">{d}</p>)}
            {cells.map((d, i) => {
              if (!d) return <span key={i} />;
              const on = cheques.filter((c) => c.due === d);
              return (
                <button key={d} type="button" disabled={!on.length} aria-pressed={picked === d} aria-label={`${formatDate(d, lang)}${on.length ? `, ${on.length}` : ''}`} onClick={() => setPicked(picked === d ? null : d)}
                  className={`min-h-14 sm:min-h-24 rounded-xl sm:rounded-2xl p-1 sm:p-2 text-start align-top flex flex-col gap-1 min-w-0 border ${picked === d ? 'border-link bg-info-bg' : d === now ? 'border-link' : on.length ? 'border-line hover:bg-sunken' : 'border-transparent bg-sunken/60'}`}>
                  <span className={`num text-sm ${on.length ? 'font-bold' : 'text-muted'}`}>{Number(d.slice(8))}</span>
                  {on.map((c) => <span key={c.id} className={`block w-full truncate rounded-md sm:px-1.5 text-[12px] font-semibold ${['bounced', 'cancelled'].includes(c.status) ? 'line-through text-muted' : c.dir === 'in' ? 'bg-info-bg text-link' : 'bg-warn-bg text-warn'}`}>
                    <span className="hidden sm:inline"><Say v={c.party} /></span><span className="sm:hidden block h-2" /></span>)}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2 mt-5 text-sm">
            <span className="inline-flex items-center gap-2"><i className="size-3 rounded bg-info-bg border border-link" />{t('ch.in')}: <b><Money v={sum('in')} /></b></span>
            <span className="inline-flex items-center gap-2"><i className="size-3 rounded bg-warn-bg border border-warn" />{t('ch.out')}: <b><Money v={sum('out')} /></b></span>
          </div>
        </section>
        <section className="panel p-4 sm:p-6"><h2 className="font-bold text-lg mb-2">{picked ? formatDate(picked, lang, 'full') : formatMonth(monthKey(month), lang)}</h2>
          {!list.length ? <p className="text-muted py-3">{t('ch.none.month')}</p> : <ul>{list.map((c) => { const v = chequeView(c, now); return (
            <li key={c.id} className="py-3.5 border-t border-line first:border-0">
              <div className="flex justify-between gap-3"><b><Say v={c.party} /></b><b><Money v={c.amount} /></b></div>
              <div className="flex justify-between items-center gap-3 text-sm text-muted mt-1"><span>{t(c.dir === 'in' ? 'dir.in' : 'dir.out')}, {formatDate(c.due, lang)}</span><Chip tone={VIEW_TONE[v]}>{t(`st.${v}`)}</Chip></div>
              <div className="flex -ms-3 mt-1"><button type="button" className="btn btn-plain !px-3" onClick={() => setModal({ type: 'cheque', dir: c.dir, item: c })}><Pencil size={16} aria-hidden />{t('btn.edit')}<span className="sr-only">{say(c.party, lang)}</span></button>
                {c.dir === 'in' && c.status === 'pending' && c.due >= data.business.balanceDate && <button type="button" className="btn btn-plain !px-3" onClick={() => whatIf(c)}><FlaskConical size={16} aria-hidden />{t('ch.whatif')}</button>}</div>
            </li>); })}</ul>}
        </section>
      </div>
    </>
  );
}
