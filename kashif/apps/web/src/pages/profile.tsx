import { forecast, isValidDate, say, type Key } from '@kashif/core';
import { useState, type FormEvent } from 'react';
import { useApp } from '../lib/store';
import { Field, MoneyInput, PageHead, RiskBadge } from '../ui/basics';

export function ProfilePage() {
  const { t, lang, data, update } = useApp();
  const b = data.business;
  const [v, setV] = useState({ name: say(b.name, lang), type: say(b.type, lang), city: say(b.city, lang), balance: b.balance, safety: b.safety, date: b.balanceDate });
  const [tried, setTried] = useState(false);
  const e: Partial<Record<keyof typeof v, Key>> = {};
  if (!v.name.trim()) e.name = 'err.required';
  if (!Number.isFinite(v.balance)) e.balance = 'err.amount';
  if (!(v.safety >= 0)) e.safety = 'err.nonneg';
  if (!isValidDate(v.date)) e.date = 'err.date';
  const err = (k: keyof typeof v) => (tried && e[k] ? t(e[k]!) : undefined);
  const keep = (next: string, old: typeof b.name) => (next === say(old, lang) ? old : next.trim());
  const submit = (ev: FormEvent) => {
    ev.preventDefault(); setTried(true);
    if (Object.keys(e).length) return;
    update((d) => ({ ...d, business: { ...d.business, name: keep(v.name, b.name), type: keep(v.type, b.type), city: keep(v.city, b.city), balance: v.balance, safety: v.safety, balanceDate: v.date } }), t('toast.saved'));
  };
  const text = (k: 'name' | 'type' | 'city') => ({ value: v[k], className: 'input', maxLength: 60, onChange: (x: { target: { value: string } }) => setV({ ...v, [k]: x.target.value }) });
  return (
    <>
      <PageHead title={t('nav.profile')} sub={t('prof.sub')}><RiskBadge risk={forecast(data).risk} /></PageHead>
      <form onSubmit={submit} noValidate className="grid lg:grid-cols-2 gap-5 max-w-5xl">
        <section className="panel p-5 sm:p-7 space-y-4"><h2 className="font-bold text-lg">{t('prof.money')}</h2>
          <Field label={t('set.balance')} error={err('balance')}><MoneyInput value={v.balance} onValue={(balance) => setV({ ...v, balance })} /></Field>
          <Field label={t('set.balancedate')} hint={t('set.balance.d')} error={err('date')}><input type="date" className="input" value={v.date} onChange={(x) => setV({ ...v, date: x.target.value })} /></Field>
          <Field label={t('set.safety')} hint={t('limit.d')} error={err('safety')}><MoneyInput value={v.safety} onValue={(safety) => setV({ ...v, safety })} /></Field>
        </section>
        <section className="panel p-5 sm:p-7 space-y-4"><h2 className="font-bold text-lg">{t('set.business')}</h2>
          <Field label={t('set.name')} error={err('name')}><input {...text('name')} /></Field>
          <Field label={t('set.kind')}><input {...text('type')} /></Field>
          <Field label={t('set.city')}><input {...text('city')} /></Field>
          {b.isDemo && <p className="text-sm text-muted">{t('demo.note')}</p>}
        </section>
        <div className="lg:col-span-2"><button className="btn btn-main">{t('btn.save')}</button></div>
      </form>
    </>
  );
}
