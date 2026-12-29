import { isValidDate, say } from '@kashif/core';
import { useState } from 'react';
import { Switch, View } from 'react-native';
import { useNav } from '../nav';
import { useApp } from '../store';
import { Button, Card, DateField, Field, Icon, Input, Logo, MoneyInput, NumberField, Row, Screen, Segmented, T, Tap, type IconName } from '../ui';

export function MoreScreen() {
  const { c, t, lang, setLang, theme, setTheme, data } = useApp();
  const nav = useNav();
  const link = (icon: IconName, label: string, onPress: () => void, first?: boolean) => <Tap onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, borderTopWidth: first ? 0 : 1, borderColor: c.line }}><Icon name={icon} color={c.link} /><T w={600} size={16} style={{ flex: 1 }}>{label}</T><Icon name="next" size={18} color={c.muted} /></Tap>;
  return (
    <Screen>
      <Card style={{ alignItems: 'center', gap: 6, paddingVertical: 22 }}><Logo height={62} /><T w={600} center>{t('tagline')}</T></Card>
      <Card style={{ paddingVertical: 4 }}>{link('compare', t('nav.compare'), () => nav.navigate('Compare'), true)}{link('report', t('nav.reports'), () => nav.navigate('Reports'))}{link('settings', t('nav.settings'), () => nav.navigate('Settings'))}</Card>
      <Card style={{ gap: 14 }}><Field label={t('set.lang')}><Segmented value={lang} onChange={setLang} options={[{ id: 'ar', label: 'العربية' }, { id: 'en', label: 'English' }]} /></Field>
        <Row style={{ justifyContent: 'space-between' }}><Icon name="moon" /><T style={{ flex: 1 }}>{t('theme.dark')}</T><Switch value={theme === 'dark'} onValueChange={(on) => setTheme(on ? 'dark' : 'light')} trackColor={{ true: c.teal }} /></Row></Card>
      {data.business.isDemo && <T size={13} color={c.muted}>{t('demo.note')}</T>}<T size={13} color={c.muted}>{t('disclaimer')}</T><T size={13} color={c.muted}>{t('land.foot.by')}</T>
    </Screen>
  );
}

export function SettingsScreen() {
  const { c, t, lang, data, update, loadDemo, startEmpty } = useApp();
  const nav = useNav();
  const b = data.business;
  const [v, setV] = useState({ name: say(b.name, lang), balance: b.balance, safety: b.safety, date: b.balanceDate, ...data.assumptions });
  const [ask, setAsk] = useState(false);
  const bad = { balance: !Number.isFinite(v.balance), safety: !(v.safety >= 0), date: !isValidDate(v.date), rate: !(v.sscRate >= 0 && v.sscRate <= 50), ceiling: !(v.sscCeiling > 0), day: !Number.isInteger(v.salaryDay) || v.salaryDay < 1 || v.salaryDay > 31 };
  const save = () => {
    if (Object.values(bad).some(Boolean)) return;
    update((d) => ({ ...d, business: { ...d.business, name: v.name === say(b.name, lang) ? b.name : v.name.trim(), balance: v.balance, safety: v.safety, balanceDate: v.date }, assumptions: { sscRate: v.sscRate, sscCeiling: v.sscCeiling, salaryDay: v.salaryDay } }));
    nav.goBack();
  };
  return (
    <Screen>
      <Card style={{ gap: 14 }}><T size={17} w={700}>{t('prof.money')}</T><Field label={t('set.name')}><Input value={v.name} onChangeText={(name) => setV({ ...v, name })} maxLength={60} /></Field>
        <Field label={t('set.balance')} error={bad.balance ? t('err.amount') : undefined}><MoneyInput value={v.balance} onValue={(balance) => setV({ ...v, balance })} /></Field><Field label={t('set.balancedate')} hint={t('set.balance.d')} error={bad.date ? t('err.date') : undefined}><DateField value={v.date} onValue={(date) => setV({ ...v, date })} /></Field>
        <Field label={t('set.safety')} hint={t('limit.d')} error={bad.safety ? t('err.nonneg') : undefined}><MoneyInput value={v.safety} onValue={(safety) => setV({ ...v, safety })} /></Field></Card>
      <Card style={{ gap: 14 }}><T size={17} w={700}>{t('set.assume')}</T><View style={{ backgroundColor: c.warnBg, borderRadius: 16, padding: 14 }}><T size={14}>{t('set.assume.d')}</T></View>
        <Field label={t('set.ssc')} error={bad.rate ? t('err.rate') : undefined}><NumberField value={v.sscRate} onValue={(sscRate) => setV({ ...v, sscRate })} /></Field><Field label={t('set.ceiling')} error={bad.ceiling ? t('err.amount') : undefined}><MoneyInput value={v.sscCeiling} onValue={(sscCeiling) => setV({ ...v, sscCeiling })} /></Field>
        <Field label={t('set.payday')} error={bad.day ? t('set.payday.e') : undefined}><NumberField value={v.salaryDay} onValue={(salaryDay) => setV({ ...v, salaryDay })} /></Field></Card>
      <Button label={t('btn.save')} onPress={save} />
      <Card style={{ gap: 10 }}><T size={17} w={700}>{t('set.data')}</T><T size={14} color={c.muted}>{t('set.data.d')}</T>
        {ask ? <><T w={600}>{t('set.reset.q')}</T><Row><Button style={{ flex: 1 }} kind="line" label={t('btn.cancel')} onPress={() => setAsk(false)} /><Button style={{ flex: 1 }} label={t('set.reset.y')} onPress={() => { loadDemo(); nav.goBack(); }} /></Row></> : <Button kind="line" label={t(b.isDemo ? 'set.resetdemo' : 'set.loaddemo')} onPress={() => setAsk(true)} />}
        {b.isDemo && <Button kind="plain" label={t('start.title')} onPress={() => { startEmpty(); nav.navigate('Tabs', { screen: 'Home' }); }} />}</Card>
    </Screen>
  );
}
