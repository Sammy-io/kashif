import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { forecast, isValidDate, say, settleCheque, settleTxn, uid, upsert, without, type Cheque, type ChequeStatus, type Key, type Repeat, type Txn } from '@kashif/core';
import { useState } from 'react';
import { Alert, Platform, Switch } from 'react-native';
import type { Routes } from '../nav';
import { useApp } from '../store';
import { Button, Choices, DateField, Field, Input, MoneyInput, Row, Screen, Segmented, T } from '../ui';

const CATS = { in: ['sales', 'customers', 'other_in'], out: ['rent', 'salaries', 'utilities', 'suppliers', 'transport', 'marketing', 'maintenance', 'equipment', 'other_out'] };

function useDelete() {
  const { t } = useApp();
  return (what: string, run: () => void) => {
    if (Platform.OS === 'web') return run();
    Alert.alert(t('btn.delete'), what, [{ text: t('btn.cancel'), style: 'cancel' }, { text: t('btn.delete'), style: 'destructive', onPress: run }]);
  };
}

export function TxnForm({ route, navigation }: NativeStackScreenProps<Routes, 'Txn'>) {
  const { c, t, lang, data, update, now } = useApp();
  const { item, dir } = route.params;
  const ask = useDelete();
  const [v, setV] = useState<Txn>(item ?? { id: uid('t'), dir, amount: NaN, date: now, category: CATS[dir][0]!, description: '', repeat: 'none', status: 'expected' });
  const [desc, setDesc] = useState(item ? say(item.description, lang) : '');
  const [tried, setTried] = useState(false);
  const set = (p: Partial<Txn>) => setV({ ...v, ...p });
  const bad = { amount: !(v.amount > 0), date: !isValidDate(v.date), desc: !desc.trim() };
  const valid = !bad.amount && !bad.date && !bad.desc;
  const ready = (): Txn => {
    const base = { ...v, description: item && desc === say(item.description, lang) ? item.description : desc.trim(), canWait: v.dir === 'out' ? v.canWait : undefined };
    if (v.repeat !== 'none') return { ...base, status: 'expected', settledOn: undefined };
    if (!item && v.date < data.business.balanceDate) return { ...base, status: 'done', settledOn: v.date };
    return settleTxn(base, base.status === 'done', now);
  };
  const low = valid ? forecast({ ...data, txns: upsert(data.txns, ready()) }).lowest : null;
  return (
    <Screen>
      <Segmented value={v.dir} onChange={(d) => set({ dir: d, category: CATS[d][0]! })} options={[{ id: 'in', label: t('dir.in') }, { id: 'out', label: t('dir.out') }]} />
      <Field label={t('f.amount')} error={tried && bad.amount ? t('err.amount') : undefined}><MoneyInput value={v.amount} onValue={(amount) => set({ amount })} error={tried && bad.amount} /></Field>
      <Field label={t('f.description')} error={tried && bad.desc ? t('err.required') : undefined}><Input value={desc} onChangeText={setDesc} maxLength={120} error={tried && bad.desc} /></Field>
      <Field label={t('f.date')} error={tried && bad.date ? t('err.date') : undefined}><DateField value={v.date} onValue={(date) => set({ date })} error={tried && bad.date} /></Field>
      <Field label={t('f.repeat')}><Choices<Repeat> value={v.repeat} onChange={(repeat) => set({ repeat })} options={(['none', 'daily', 'weekly', 'monthly'] as Repeat[]).map((id) => ({ id, label: t(`rep.${id}`) }))} /></Field>
      <Field label={t('f.category')}><Choices value={v.category} onChange={(category) => set({ category })} options={CATS[v.dir].map((id) => ({ id, label: t(`cat.${id}` as Key) }))} /></Field>
      {v.repeat === 'none' && item && <Row style={{ justifyContent: 'space-between' }}><T style={{ flex: 1 }}>{t(v.dir === 'in' ? 'money.done.in' : 'money.done.out')}</T><Switch value={v.status === 'done'} onValueChange={(on) => set({ status: on ? 'done' : 'expected' })} trackColor={{ true: c.teal }} /></Row>}
      {v.dir === 'out' && <Row style={{ justifyContent: 'space-between' }}><T style={{ flex: 1 }}>{t('money.canwait')}</T><Switch value={!!v.canWait} onValueChange={(canWait) => set({ canWait })} trackColor={{ true: c.teal }} /></Row>}
      {low && <T size={14} color={low.balance < data.business.safety ? c.bad : c.muted}>{t('money.effect', { amount: low.balance, date: low.date })}</T>}
      <Button label={t('btn.save')} onPress={() => { setTried(true); if (!valid) return; const x = ready(); update((d) => ({ ...d, txns: upsert(d.txns, x) })); navigation.goBack(); }} />
      {item && <Button kind="bad" icon="trash" label={t('btn.delete')} onPress={() => ask(desc, () => { update((d) => ({ ...d, txns: without(d.txns, item.id) })); navigation.goBack(); })} />}
    </Screen>
  );
}

export function ChequeForm({ route, navigation }: NativeStackScreenProps<Routes, 'Cheque'>) {
  const { t, lang, update, now } = useApp();
  const { item } = route.params;
  const ask = useDelete();
  const [v, setV] = useState<Cheque>(item ?? { id: uid('c'), dir: route.params.dir, number: '', amount: NaN, party: '', due: now, status: 'pending', notes: '' });
  const [party, setParty] = useState(item ? say(item.party, lang) : '');
  const [notes, setNotes] = useState(item ? say(item.notes, lang) : '');
  const [tried, setTried] = useState(false);
  const set = (p: Partial<Cheque>) => setV({ ...v, ...p });
  const bad = { amount: !(v.amount > 0), due: !isValidDate(v.due), party: !party.trim(), number: !v.number.trim() };
  const save = () => {
    setTried(true);
    if (Object.values(bad).some(Boolean)) return;
    const x = settleCheque({ ...v, party: item && party === say(item.party, lang) ? item.party : party.trim(), notes: item && notes === say(item.notes, lang) ? item.notes : notes.trim() }, v.status, now);
    update((d) => ({ ...d, cheques: upsert(d.cheques, x) })); navigation.goBack();
  };
  return (
    <Screen>
      {!item && <Segmented value={v.dir} onChange={(dir) => set({ dir })} options={[{ id: 'in', label: t('ch.in') }, { id: 'out', label: t('ch.out') }]} />}
      <Field label={t('f.amount')} error={tried && bad.amount ? t('err.amount') : undefined}><MoneyInput value={v.amount} onValue={(amount) => set({ amount })} error={tried && bad.amount} /></Field>
      <Field label={t(v.dir === 'in' ? 'ch.party.in' : 'ch.party.out')} error={tried && bad.party ? t('err.required') : undefined}><Input value={party} onChangeText={setParty} maxLength={80} error={tried && bad.party} /></Field>
      <Field label={t('ch.due')} error={tried && bad.due ? t('err.date') : undefined}><DateField value={v.due} onValue={(due) => set({ due })} error={tried && bad.due} /></Field>
      <Field label={t('ch.number')} error={tried && bad.number ? t('err.required') : undefined}><Input ltr value={v.number} onChangeText={(number) => set({ number })} maxLength={30} error={tried && bad.number} /></Field>
      <Field label={t('f.status')}><Choices<ChequeStatus> value={v.status} onChange={(status) => set({ status })} options={(['pending', 'cleared', 'bounced', 'cancelled'] as ChequeStatus[]).map((id) => ({ id, label: t(`st.${id}`) }))} /></Field>
      <Field label={t('f.notes')}><Input value={notes} onChangeText={setNotes} maxLength={200} /></Field>
      <Button label={t('btn.save')} onPress={save} />
      {item && <Button kind="bad" icon="trash" label={t('btn.delete')} onPress={() => ask(party, () => { update((d) => ({ ...d, cheques: without(d.cheques, item.id) })); navigation.goBack(); })} />}
    </Screen>
  );
}
