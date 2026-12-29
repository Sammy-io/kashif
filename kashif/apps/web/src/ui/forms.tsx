import { forecast, isValidDate, say, settleCheque, settleTxn, uid, upsert, type Cheque, type ChequeStatus, type Dir, type KashifData, type Key, type Repeat, type Txn } from '@kashif/core';
import { useState, type FormEvent, type ReactNode } from 'react';
import { useApp } from '../lib/store';
import { Dialog, Field, MoneyInput, Segmented } from './basics';

export const CATEGORIES: Record<Dir, string[]> = {
  in: ['sales', 'customers', 'other_in'],
  out: ['rent', 'salaries', 'utilities', 'suppliers', 'transport', 'marketing', 'maintenance', 'equipment', 'other_out'],
};
const REPEATS: Repeat[] = ['none', 'daily', 'weekly', 'monthly'];
const STATUSES: ChequeStatus[] = ['pending', 'cleared', 'bounced', 'cancelled'];

function Foot({ next, onClose, valid }: { next: KashifData | null; onClose: () => void; valid: boolean }) {
  const { t } = useApp();
  const low = next && valid ? forecast(next).lowest : null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 mt-6">
      <p className="text-[13px] text-muted flex-1 min-w-48">{low && t('money.effect', { amount: low.balance, date: low.date })}</p>
      <div className="flex gap-2"><button type="button" className="btn btn-line" onClick={onClose}>{t('btn.cancel')}</button><button className="btn btn-main">{t('btn.save')}</button></div>
    </div>
  );
}
const Grid = ({ children }: { children: ReactNode }) => <div className="grid sm:grid-cols-2 gap-4">{children}</div>;

function TxnForm({ item, dir: startDir, onClose }: { item?: Txn; dir: Dir; onClose: () => void }) {
  const { t, lang, data, update, now } = useApp();
  const [v, setV] = useState<Txn>(item ?? { id: uid('t'), dir: startDir, amount: NaN, date: now, category: CATEGORIES[startDir][0]!, description: '', repeat: 'none', status: 'expected' });
  const [desc, setDesc] = useState(item ? say(item.description, lang) : '');
  const [tried, setTried] = useState(false);
  const set = (p: Partial<Txn>) => setV({ ...v, ...p });
  const e: Record<string, Key> = {};
  if (!(v.amount > 0)) e.amount = 'err.amount';
  if (!isValidDate(v.date)) e.date = 'err.date';
  if (!desc.trim()) e.desc = 'err.required';
  if (v.repeat !== 'none' && v.until && v.until < v.date) e.until = 'err.until';
  const err = (k: string) => (tried && e[k] ? t(e[k]!) : undefined);
  // Keep both languages of a demo record unless its text was really edited.
  const ready = (): Txn => {
    const description = item && desc === say(item.description, lang) ? item.description : desc.trim();
    const base = { ...v, description, until: v.repeat === 'none' ? undefined : v.until || undefined, canWait: v.dir === 'out' ? v.canWait : undefined };
    if (v.repeat !== 'none') return { ...base, status: 'expected', settledOn: undefined };
    // A new entry dated before the balance date already happened, so it is history and not a late payment.
    if (!item && v.date < data.business.balanceDate) return { ...base, status: 'done', settledOn: v.date };
    return base.status === 'done' ? settleTxn(base, true, now) : base;
  };
  const valid = !Object.keys(e).length;
  const submit = (ev: FormEvent) => {
    ev.preventDefault(); setTried(true);
    if (!valid) return;
    update((d) => ({ ...d, txns: upsert(d.txns, ready()) }), t('toast.saved')); onClose();
  };
  return (
    <form onSubmit={submit} noValidate>
      <div className="mb-4"><Segmented label={t('f.type')} value={v.dir} options={[{ id: 'in', label: t('dir.in') }, { id: 'out', label: t('dir.out') }]} onChange={(dir) => set({ dir, category: CATEGORIES[dir][0]! })} /></div>
      <Grid>
        <Field label={t('f.description')} error={err('desc')} className="sm:col-span-2"><input className="input" value={desc} onChange={(x) => setDesc(x.target.value)} maxLength={120} /></Field>
        <Field label={t('f.amount')} error={err('amount')}><MoneyInput value={v.amount} onValue={(amount) => set({ amount })} /></Field>
        <Field label={t('f.date')} error={err('date')}><input type="date" className="input" value={v.date} onChange={(x) => set({ date: x.target.value })} /></Field>
        <Field label={t('f.category')}><select className="input" value={v.category} onChange={(x) => set({ category: x.target.value })}>{CATEGORIES[v.dir].map((c) => <option key={c} value={c}>{t(`cat.${c}` as Key)}</option>)}</select></Field>
        <Field label={t('f.repeat')}><select className="input" value={v.repeat} onChange={(x) => set({ repeat: x.target.value as Repeat })}>{REPEATS.map((r) => <option key={r} value={r}>{t(`rep.${r}`)}</option>)}</select></Field>
        {v.repeat !== 'none' && <Field label={t('f.until')} error={err('until')}><input type="date" className="input" value={v.until ?? ''} onChange={(x) => set({ until: x.target.value })} /></Field>}
        {v.dir === 'out' && <label className="flex gap-3 items-start sm:col-span-2 text-sm py-1"><input type="checkbox" className="size-5 accent-[var(--primary)]" checked={!!v.canWait} onChange={(x) => set({ canWait: x.target.checked })} />{t('money.canwait')}</label>}
      </Grid>
      <Foot valid={valid} next={valid ? { ...data, txns: upsert(data.txns, ready()) } : null} onClose={onClose} />
    </form>
  );
}

function ChequeForm({ item, dir, onClose }: { item?: Cheque; dir: Dir; onClose: () => void }) {
  const { t, lang, data, update, now } = useApp();
  const [v, setV] = useState<Cheque>(item ?? { id: uid('c'), dir, number: '', amount: NaN, party: '', due: now, status: 'pending', notes: '' });
  const [party, setParty] = useState(item ? say(item.party, lang) : '');
  const [notes, setNotes] = useState(item ? say(item.notes, lang) : '');
  const [tried, setTried] = useState(false);
  const set = (p: Partial<Cheque>) => setV({ ...v, ...p });
  const e: Record<string, Key> = {};
  if (!v.number.trim()) e.number = 'err.required';
  if (!(v.amount > 0)) e.amount = 'err.amount';
  if (!party.trim()) e.party = 'err.required';
  if (!isValidDate(v.due)) e.due = 'err.date';
  const err = (k: string) => (tried && e[k] ? t(e[k]!) : undefined);
  const ready = (): Cheque => settleCheque({
    ...v, party: item && party === say(item.party, lang) ? item.party : party.trim(), notes: item && notes === say(item.notes, lang) ? item.notes : notes.trim(),
  }, v.status, now);
  const valid = !Object.keys(e).length;
  const submit = (ev: FormEvent) => {
    ev.preventDefault(); setTried(true);
    if (!valid) return;
    update((d) => ({ ...d, cheques: upsert(d.cheques, ready()) }), t('toast.saved')); onClose();
  };
  return (
    <form onSubmit={submit} noValidate>
      <Grid>
        <Field label={t(dir === 'in' ? 'ch.party.in' : 'ch.party.out')} error={err('party')} className="sm:col-span-2"><input className="input" value={party} onChange={(x) => setParty(x.target.value)} maxLength={80} /></Field>
        <Field label={t('f.amount')} error={err('amount')}><MoneyInput value={v.amount} onValue={(amount) => set({ amount })} /></Field>
        <Field label={t('ch.due')} error={err('due')}><input type="date" className="input" value={v.due} onChange={(x) => set({ due: x.target.value })} /></Field>
        <Field label={t('ch.number')} error={err('number')}><input className="input num" dir="ltr" value={v.number} onChange={(x) => set({ number: x.target.value })} maxLength={30} /></Field>
        <Field label={t('f.status')}><select className="input" value={v.status} onChange={(x) => set({ status: x.target.value as ChequeStatus })}>{STATUSES.map((s) => <option key={s} value={s}>{t(`st.${s}`)}</option>)}</select></Field>
        <Field label={t('f.notes')} className="sm:col-span-2"><input className="input" value={notes} onChange={(x) => setNotes(x.target.value)} maxLength={200} /></Field>
      </Grid>
      <Foot valid={valid} next={valid ? { ...data, cheques: upsert(data.cheques, ready()) } : null} onClose={onClose} />
    </form>
  );
}

/** Any page can open these through `setModal`. */
export function Modals() {
  const { modal, setModal, t } = useApp();
  if (!modal) return null;
  const close = () => setModal(null);
  const title = modal.type === 'txn' ? t(modal.item ? 'money.edit' : 'qa.txn') : t(modal.item ? 'ch.edit' : modal.dir === 'in' ? 'qa.chin' : 'qa.chout');
  return (
    <Dialog title={title} onClose={close}>
      {modal.type === 'txn' ? <TxnForm item={modal.item} dir={modal.dir} onClose={close} /> : <ChequeForm item={modal.item} dir={modal.dir} onClose={close} />}
    </Dialog>
  );
}
