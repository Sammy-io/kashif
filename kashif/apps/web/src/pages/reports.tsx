import { todayISO, type Key, type Lang } from '@kashif/core';
import { Download, LoaderCircle, Printer } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { savePdf } from '../lib/pdf';
import { isHosted } from '../lib/save-file';
import { useApp } from '../lib/store';
import { PAGE, ReportPages, SECTIONS, type Section } from '../report/report-pages';
import { PageHead, Segmented } from '../ui/basics';

export function ReportsPage() {
  const { t, lang, data, now, notify } = useApp();
  const [rl, setRl] = useState<Lang>(lang);
  const [sections, setSections] = useState<Section[]>(SECTIONS);
  const [state, setState] = useState<'idle' | 'busy' | 'fail'>('idle');
  const [scale, setScale] = useState(1);
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [h, setH] = useState(0);
  useEffect(() => { setRl(lang); }, [lang]);
  useEffect(() => {
    const ro = new ResizeObserver(() => { const s = Math.min(1, box.current!.clientWidth / PAGE.width); setScale(s); setH(inner.current!.offsetHeight * s); });
    ro.observe(box.current!); ro.observe(inner.current!);
    return () => ro.disconnect();
  }, []);
  const download = async () => {
    setState('busy');
    try { await savePdf([...inner.current!.querySelectorAll<HTMLElement>('.rpt-page')], `kashif-report-${rl}-${now}.pdf`); setState('idle'); notify(t('rpt.ready')); }
    catch (e) { console.warn('PDF failed', e); setState('fail'); }
  };
  return (
    <>
      <PageHead title={t('nav.reports')} sub={t('rpt.sub')}>
        <button type="button" className="btn btn-main" disabled={state === 'busy' || !sections.length} onClick={() => void download()}>{state === 'busy' ? <LoaderCircle size={17} className="animate-spin" aria-hidden /> : <Download size={17} aria-hidden />}{t(state === 'busy' ? 'rpt.working' : 'rpt.download')}</button>
        {!isHosted && <button type="button" className="btn btn-line" onClick={() => print()}><Printer size={17} aria-hidden />{t('rpt.print')}</button>}
      </PageHead>
      {state === 'fail' && <p role="alert" className="bg-bad-bg text-bad font-semibold rounded-2xl p-4 mb-5">{t(isHosted ? 'imp.e.save' : 'rpt.fail')}</p>}
      <div className="grid xl:grid-cols-[280px_minmax(0,1fr)] gap-5 items-start">
        <section className="panel p-5 sm:p-6 space-y-6"><div><p className="text-sm font-semibold mb-2">{t('rpt.lang')}</p><Segmented label={t('rpt.lang')} value={rl} onChange={setRl} options={[{ id: 'ar', label: 'العربية' }, { id: 'en', label: 'English' }]} /></div>
          <fieldset><legend className="text-sm font-semibold mb-1">{t('rpt.include')}</legend>{SECTIONS.map((s) => <label key={s} className="flex items-center gap-3 py-2"><input type="checkbox" className="size-5 accent-[var(--primary)]" checked={sections.includes(s)} onChange={(e) => setSections(SECTIONS.filter((x) => (x === s ? e.target.checked : sections.includes(x))))} />{t(`rpt.s.${s}` as Key)}</label>)}</fieldset></section>
        <div ref={box} className="min-w-0 overflow-hidden" style={{ height: h || undefined }}>
          <div ref={inner} className="print-root w-fit"><div className="rpt-scale space-y-6" style={{ transform: `scale(${scale})`, transformOrigin: rlOrigin(lang), width: PAGE.width }}><ReportPages data={data} lang={rl} sections={sections} today={now} made={todayISO()} /></div></div>
        </div>
      </div>
    </>
  );
}
const rlOrigin = (l: Lang) => (l === 'ar' ? 'top right' : 'top left');
