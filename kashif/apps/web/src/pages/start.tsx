import type { Key } from '@kashif/core';
import { useState, type FormEvent } from 'react';
import { useApp } from '../lib/store';
import { Field, MoneyInput } from '../ui/basics';

/** First screen of an empty account: two numbers are enough for a forecast. */
export function StartPanel() {
  const { t, update, loadDemo, notify } = useApp();
  const [balance, setBalance] = useState(NaN);
  const [safety, setSafety] = useState(NaN);
  const [tried, setTried] = useState(false);
  const bad = (v: number): Key | null => (v > 0 ? null : 'err.amount');
  const submit = (e: FormEvent) => {
    e.preventDefault(); setTried(true);
    if (bad(balance) || !(safety >= 0)) return;
    update((d) => ({ ...d, business: { ...d.business, balance, safety } }), t('toast.saved'));
  };
  return (
    <div className="max-w-xl mx-auto panel p-6 sm:p-10 mt-6">
      <h1 className="page-title">{t('start.title')}</h1><p className="text-muted mt-1 mb-6">{t('start.body')}</p>
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field label={t('set.balance')} error={tried && bad(balance) ? t(bad(balance)!) : undefined}><MoneyInput value={balance} onValue={setBalance} /></Field>
        <Field label={t('set.safety')} hint={t('limit.d')} error={tried && !(safety >= 0) ? t('err.nonneg') : undefined}><MoneyInput value={safety} onValue={setSafety} /></Field>
        <button className="btn btn-main w-full">{t('start.go')}</button>
      </form>
      <p className="text-center text-muted text-sm mt-6 mb-2">{t('start.or')}</p>
      <button type="button" className="btn btn-line w-full" onClick={() => { loadDemo(); notify(t('toast.demo')); }}>{t('set.loaddemo')}</button>
    </div>
  );
}
