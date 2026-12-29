import { addDays, DECISION_KINDS, defaultDecision, firstPayday, formatDate, formatMoney, hireCost, openReceivables, say, type Decision, type FieldErrors, type Key, type Lang, type PayMethod, type Repeat } from '@kashif/core';
import { BadgeX, Clock3, PackagePlus, ReceiptText, UserPlus, type LucideIcon } from 'lucide-react';
import { useApp } from '../lib/store';
import { Field, MoneyInput, NumberInput } from '../ui/basics';

const ICON: Record<string, LucideIcon> = { equipment: PackagePlus, hire: UserPlus, delay: Clock3, bounce: BadgeX, expense: ReceiptText };
const METHODS: PayMethod[] = ['cash', 'transfer', 'cheque'];

export function KindPicker({ value, onPick }: { value: string; onPick: (d: Decision) => void }) {
  const { t, data } = useApp();
  return (
    <div role="radiogroup" aria-label={t('sim.pick')} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
      {DECISION_KINDS.map((k) => { const Icon = ICON[k]!; const on = value === k; return (
        <button key={k} type="button" role="radio" aria-checked={on} onClick={() => !on && onPick(defaultDecision(k, data))}
          className={`flex items-center gap-2.5 p-3 rounded-2xl border text-start font-semibold text-sm min-h-14 ${on ? 'border-link bg-info-bg text-link' : 'border-line bg-surface hover:bg-sunken'}`}><Icon size={20} aria-hidden className="shrink-0" />{t(`kind.${k}`)}</button>); })}
    </div>
  );
}

/** Keeps the demo's second language until the owner really changes the text. */
const text = (v: Decision & { name: unknown }, lang: Lang) => say(v.name as never, lang);

export function DecisionForm({ d, onChange, errors, touched }: { d: Decision; onChange: (d: Decision) => void; errors: FieldErrors; touched: boolean }) {
  const { t, lang, data } = useApp();
  const err = (k: string) => (touched && errors[k] ? t(errors[k] as Key) : undefined);
  const set = (p: object) => onChange({ ...d, ...p } as Decision);
  const method = (v: PayMethod) => <Field label={t('f.method')}><select className="input" value={v} onChange={(e) => set({ method: e.target.value })}>{METHODS.map((m) => <option key={m} value={m}>{t(`pay.${m}`)}</option>)}</select></Field>;
  const date = (label: string, key = 'date', value = '') => <Field label={label} error={err(key)}><input type="date" className="input" value={value} onChange={(e) => set({ [key]: e.target.value || undefined })} /></Field>;

  if (d.kind === 'equipment') {
    const plans = [1, 2, 3, 4, 6, 12];
    return (
      <div className="space-y-4">
        <Field label={t('d.what')}><input className="input" value={text(d, lang)} maxLength={60} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label={t('d.price')} error={err('price')}><MoneyInput value={d.price} onValue={(price) => set({ price })} /></Field>
        {method(d.method)}
        {date(t(d.method === 'cheque' ? 'd.when.cheque' : 'd.when'), 'date', d.date)}
        <Field label={t('d.plan')} error={err('parts')} hint={d.parts > 1 && d.price > 0 ? t('d.each', { amount: Math.round(d.price / d.parts), n: d.parts }) : undefined}>
          <select className="input" value={d.parts} onChange={(e) => set({ parts: Number(e.target.value) })}>{plans.map((n) => <option key={n} value={n}>{n === 1 ? t('d.once') : t('d.parts', { n })}</option>)}</select></Field>
      </div>
    );
  }
  if (d.kind === 'hire') {
    const c = hireCost({ ...d, other: d.other || 0, setup: d.setup || 0 }, data.assumptions);
    return (
      <div className="space-y-4">
        <Field label={t('d.salary')} error={err('salary')}><MoneyInput value={d.salary} onValue={(salary) => set({ salary })} /></Field>
        <div className="grid grid-cols-2 gap-3"><Field label={t('d.count')} error={err('count')}><NumberInput min={1} max={100} value={d.count} onValue={(count) => set({ count })} /></Field>{date(t('d.hired'), 'date', d.date)}</div>
        <Field label={t('d.ssc')} error={err('sscRate')} hint={t('d.assumption')}><NumberInput step="0.05" min={0} max={50} value={d.sscRate} onValue={(sscRate) => set({ sscRate })} /></Field>
        <Field label={t('d.other')} error={err('other')}><MoneyInput value={d.other} onValue={(other) => set({ other })} /></Field>
        <Field label={t('d.setup')} error={err('setup')}><MoneyInput value={d.setup} onValue={(setup) => set({ setup })} /></Field>
        {Number.isFinite(c.monthly) && c.monthly > 0 && !errors.date && <div className="rounded-2xl bg-info-bg p-4"><p className="font-bold">{t('d.hirecost', { amount: c.monthly })}</p><p className="text-sm text-muted mt-1">{t('d.hirecost.d', { salary: c.salary, ssc: c.ssc, other: c.other, date: firstPayday(d.date, data.assumptions.salaryDay) })}</p></div>}
      </div>
    );
  }
  if (d.kind === 'delay' || d.kind === 'bounce') {
    const list = openReceivables(data).filter((r) => d.kind === 'delay' || r.cheque);
    const pick = (id: string) => { const r = list.find((x) => x.id === id); set(r ? { refId: r.id, amount: r.amount, date: r.date } : { refId: undefined }); };
    return (
      <div className="space-y-4">
        <Field label={t(d.kind === 'delay' ? 'd.which.payment' : 'd.which.cheque')} error={err('refId')}>
          <select className="input" value={d.refId ?? ''} onChange={(e) => pick(e.target.value)}>
            {list.map((r) => <option key={r.id} value={r.id}>{`${say(r.label, lang)}, ${formatDate(r.date, lang)}, ${formatMoney(r.amount, lang)}`}</option>)}
            <option value="">{t('d.manual')}</option></select></Field>
        {!d.refId && <><Field label={t('f.amount')} error={err('amount')}><MoneyInput value={d.amount} onValue={(amount) => set({ amount })} /></Field>{date(t('d.origdate'), 'date', d.date)}</>}
        {d.kind === 'delay' ? (
          <><Field label={t('d.days')} error={err('days')} hint={!errors.days && !errors.date ? t('d.newdate', { date: addDays(d.date, d.days) }) : undefined}><NumberInput min={1} max={365} value={d.days} onValue={(days) => set({ days })} /></Field>
            <input type="range" aria-label={t('d.days')} min={1} max={120} value={Number.isFinite(d.days) ? Math.min(d.days, 120) : 30} onChange={(e) => set({ days: Number(e.target.value) })} className="w-full accent-[var(--primary)]" /></>
        ) : (
          <><Field label={t('d.recover')} error={err('recoverOn')} hint={t('d.recover.d')}><input type="date" className="input" value={d.recoverOn ?? ''} onChange={(e) => set({ recoverOn: e.target.value || undefined })} /></Field>
            <Field label={t('d.fee')} error={err('fee')}><MoneyInput value={d.fee} onValue={(fee) => set({ fee })} /></Field></>
        )}
      </div>
    );
  }
  if (d.kind === 'expense') {
    return (
      <div className="space-y-4">
        <Field label={t('d.expname')}><input className="input" value={text(d, lang)} maxLength={60} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label={t('f.amount')} error={err('amount')}><MoneyInput value={d.amount} onValue={(amount) => set({ amount })} /></Field>
        <Field label={t('f.repeat')}><select className="input" value={d.repeat} onChange={(e) => set({ repeat: e.target.value as Repeat })}>{(['none', 'daily', 'weekly', 'monthly'] as Repeat[]).map((r) => <option key={r} value={r}>{t(`rep.${r}`)}</option>)}</select></Field>
        {method(d.method)}
        {date(t(d.method === 'cheque' ? 'd.when.cheque' : 'f.date'), 'date', d.date)}
      </div>
    );
  }
  return null;
}
