import type { Key } from '@kashif/core';
import { useState, type FormEvent } from 'react';
import { useApp } from '../lib/store';
import { Dialog, Field, MoneyInput, NumberInput, PageHead, Segmented } from '../ui/basics';

export function SettingsPage() {
  const { t, lang, setLang, theme, setTheme, data, update, loadDemo, notify } = useApp();
  const [a, setA] = useState(data.assumptions);
  const [tried, setTried] = useState(false);
  const [ask, setAsk] = useState(false);
  const e: Partial<Record<keyof typeof a, Key>> = {};
  if (!(a.sscRate >= 0 && a.sscRate <= 50)) e.sscRate = 'err.rate';
  if (!(a.sscCeiling > 0)) e.sscCeiling = 'err.amount';
  if (!Number.isInteger(a.salaryDay) || a.salaryDay < 1 || a.salaryDay > 31) e.salaryDay = 'set.payday.e';
  const err = (k: keyof typeof a) => (tried && e[k] ? t(e[k]!) : undefined);
  const submit = (ev: FormEvent) => { ev.preventDefault(); setTried(true); if (!Object.keys(e).length) update((d) => ({ ...d, assumptions: a }), t('toast.saved')); };
  return (
    <>
      <PageHead title={t('nav.settings')} sub={t('set.sub')} />
      <div className="grid lg:grid-cols-2 gap-5 max-w-5xl items-start">
        <section className="panel p-5 sm:p-7 space-y-5"><h2 className="font-bold text-lg">{t('set.look')}</h2>
          <div><p className="text-sm font-semibold mb-2">{t('set.lang')}</p><Segmented label={t('set.lang')} value={lang} onChange={setLang} options={[{ id: 'ar', label: 'العربية' }, { id: 'en', label: 'English' }]} /></div>
          <Segmented label={t('set.look')} value={theme} onChange={setTheme} options={[{ id: 'light', label: t('theme.light') }, { id: 'dark', label: t('theme.dark') }]} />
        </section>
        <form onSubmit={submit} noValidate className="panel p-5 sm:p-7 space-y-4 lg:row-span-2"><h2 className="font-bold text-lg">{t('set.assume')}</h2>
          <p className="text-sm bg-warn-bg rounded-2xl p-4">{t('set.assume.d')}</p>
          <Field label={t('set.ssc')} error={err('sscRate')}><NumberInput step="0.05" min={0} max={50} value={a.sscRate} onValue={(sscRate) => setA({ ...a, sscRate })} /></Field>
          <Field label={t('set.ceiling')} error={err('sscCeiling')}><MoneyInput value={a.sscCeiling} onValue={(sscCeiling) => setA({ ...a, sscCeiling })} /></Field>
          <Field label={t('set.payday')} error={err('salaryDay')}><NumberInput min={1} max={31} value={a.salaryDay} onValue={(salaryDay) => setA({ ...a, salaryDay })} /></Field>
          <button className="btn btn-main">{t('btn.save')}</button>
        </form>
        <section className="panel p-5 sm:p-7"><h2 className="font-bold text-lg">{t('set.data')}</h2><p className="text-muted mt-1 mb-4">{t('set.data.d')}</p>
          <button type="button" className="btn btn-line" onClick={() => setAsk(true)}>{t(data.business.isDemo ? 'set.resetdemo' : 'set.loaddemo')}</button></section>
      </div>
      {ask && <Dialog title={t(data.business.isDemo ? 'set.resetdemo' : 'set.loaddemo')} onClose={() => setAsk(false)}><p>{t('set.reset.q')}</p>
        <div className="flex justify-end gap-2 mt-6"><button type="button" className="btn btn-line" onClick={() => setAsk(false)}>{t('btn.cancel')}</button><button type="button" className="btn btn-main" onClick={() => { loadDemo(); setAsk(false); notify(t('toast.demo')); }}>{t('set.reset.y')}</button></div></Dialog>}
    </>
  );
}
