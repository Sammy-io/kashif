import { actualCash, buildAlerts, forecast, formatMonth, riskOf, say, summarise, todayISO, type Alert, type Key } from '@kashif/core';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { CashChart } from '../chart';
import { useNav } from '../nav';
import { isBlank, useApp } from '../store';
import { riskColors } from '../theme';
import { Badge, Button, Card, Field, Icon, Money, MoneyInput, RiskBadge, RiskIcon, Row, Screen, T, Tap, type IconName } from '../ui';

function Stat({ icon, label, v }: { icon: IconName; label: string; v: number }) {
  const { c } = useApp();
  return <Card style={{ flexBasis: '47%', flexGrow: 1, padding: 14 }}><View style={{ width: 36, height: 36, borderRadius: 13, backgroundColor: c.infoBg, alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}><Icon name={icon} size={19} color={c.link} /></View><T size={13} w={600} color={c.muted}>{label}</T><Money v={v} size={19} w={700} /></Card>;
}
function AlertRow({ a, first }: { a: Alert; first: boolean }) {
  const { c, t } = useApp();
  const [open, setOpen] = useState(false);
  const nav = useNav();
  const [fg, bg] = a.level === 'red' ? [c.bad, c.badBg] : a.level === 'amber' ? [c.warn, c.warnBg] : [c.link, c.infoBg];
  const k = (s: string) => `alert.${a.type}.${s}` as Key;
  return (
    <View style={{ borderTopWidth: first ? 0 : 1, borderColor: c.line }}>
      <Tap onPress={() => setOpen(!open)} style={{ flexDirection: 'row', gap: 12, paddingVertical: 12 }}>
        <View style={{ width: 36, height: 36, borderRadius: 13, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}><Icon name={a.level === 'red' ? 'danger' : a.level === 'amber' ? 'watch' : 'info'} size={19} color={fg} /></View>
        <View style={{ flex: 1 }}><T w={600}>{t(k('what'), a.vars)}</T><T size={14} color={c.muted}>{t(k('when'), a.vars)}</T></View>
      </Tap>
      {open && <View style={{ paddingStart: 48, paddingBottom: 12, gap: 4 }}><T size={14}>{t(k('why'), a.vars)}</T><T size={14} w={600}>{t(k('do'), a.vars)}</T>
        <Button kind="line" style={{ alignSelf: 'flex-start', marginTop: 6 }} label={t(`nav.${a.route}` as Key)} onPress={() => nav.navigate('Tabs', { screen: a.route === 'money' ? 'Money' : a.route === 'simulator' ? 'Decide' : 'Cheques' })} /></View>}
    </View>
  );
}

/** Two numbers are enough to start. */
export function StartCard() {
  const { t, update, loadDemo } = useApp();
  const [b, setB] = useState(NaN);
  const [s, setS] = useState(NaN);
  const [tried, setTried] = useState(false);
  return (
    <Screen><Card style={{ gap: 14 }}><T size={21} w={700}>{t('start.title')}</T><T>{t('start.body')}</T>
      <Field label={t('set.balance')} error={tried && !(b > 0) ? t('err.amount') : undefined}><MoneyInput value={b} onValue={setB} error={tried && !(b > 0)} /></Field>
      <Field label={t('set.safety')} hint={t('limit.d')} error={tried && !(s >= 0) ? t('err.nonneg') : undefined}><MoneyInput value={s} onValue={setS} error={tried && !(s >= 0)} /></Field>
      <Button label={t('start.go')} onPress={() => { setTried(true); if (b > 0 && s >= 0) update((d) => ({ ...d, business: { ...d.business, balance: b, safety: s } })); }} />
      <T center size={14}>{t('start.or')}</T><Button kind="line" label={t('set.loaddemo')} onPress={loadDemo} /></Card></Screen>
  );
}

export function HomeScreen() {
  const app = useApp();
  const { c, t, lang, data, now } = app;
  const nav = useNav();
  const [all, setAll] = useState(false);
  if (isBlank(data)) return <StartCard />;
  const r = forecast(data);
  const s = summarise(r, now);
  const cash = actualCash(data, now);
  const alerts = buildAlerts(data, todayISO());
  const [fg, bg] = riskColors(c, r.risk);
  const p = r.firstBreach ?? r.lowest;
  return (
    <Screen>
      <View style={{ borderRadius: 24, backgroundColor: c.hero, padding: 20 }}>
        <Row style={{ justifyContent: 'space-between' }}><T w={600} color="rgba(255,255,255,.9)">{t('dash.cash')}</T><Badge text={t('cash.confirmed')} fg="#fff" bg="rgba(255,255,255,.14)" /></Row>
        <Money v={cash} size={38} w={700} color="#fff" /><T size={13} color="rgba(255,255,255,.8)">{t('dash.asof', { date: data.business.balanceDate })}</T>
        <T size={13} w={600} color={c.mint}>{`${say(data.business.name, lang)}${data.business.isDemo ? `, ${t('demo.badge')}` : ''}`}</T>
      </View>
      <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', gap: 12, borderRadius: 20, padding: 16, backgroundColor: bg }}><RiskIcon risk={r.risk} size={26} color={fg} /><T w={600} size={16} style={{ flex: 1 }}>{t(r.firstBreach ? 'dash.bad' : r.risk === 'watch' ? 'dash.watch' : 'dash.safe', { date: p.date, amount: p.balance, short: r.firstBreach?.short ?? 0 })}</T></View>
      <Button icon="decide" label={t('qa.scenario')} onPress={() => nav.navigate('Tabs', { screen: 'Decide' })} />
      <Card><T size={17} w={700} style={{ marginBottom: 6 }}>{t('dash.forecast')}</T><CashChart series={[{ name: { en: 'Expected', ar: 'متوقع' }, result: r, tone: 'a' }]} /></Card>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}><Stat icon="in" label={t('dash.in')} v={s.in30} /><Stat icon="out" label={t('dash.out')} v={s.out30} /><Stat icon="wallet" label={t('dash.after')} v={cash - s.out30} /><Stat icon="shield" label={t('limit')} v={data.business.safety} /></View>
      <Card><T size={17} w={700}>{t('dash.alerts')}</T>{alerts.length ? (all ? alerts : alerts.slice(0, 3)).map((a, i) => <AlertRow key={a.id} a={a} first={!i} />) : <T color={c.muted}>{t('dash.noalerts')}</T>}
        {alerts.length > 3 && <Button kind="plain" label={all ? t('dash.showless') : t('dash.showall', { n: alerts.length })} onPress={() => setAll(!all)} />}</Card>
      <T size={17} w={700}>{t('dash.months')}</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 10, paddingHorizontal: 16 }}>
        {r.months.map((m) => <Card key={m.key} style={{ width: 178, gap: 2 }}><T w={700}>{formatMonth(m.key, lang)}</T>
          {([['m.s.in', m.in], ['m.s.out', m.out], ['m.s.close', m.close], ['m.s.low', m.low]] as [Key, number][]).map(([k, v]) => <Row key={k} style={{ justifyContent: 'space-between' }}><T size={13} color={c.muted}>{t(k)}</T><Money v={v} size={13} w={600} /></Row>)}
          <View style={{ marginTop: 6 }}><RiskBadge risk={riskOf(m.low, r.safety)} /></View></Card>)}
      </ScrollView>
      {data.scenarios.length > 0 && <Card><T size={17} w={700} style={{ marginBottom: 4 }}>{t('dash.try')}</T>{data.scenarios.slice(0, 4).map((x, i) => { const f = forecast(data, [x.decision]); return (
        <Tap key={x.id} onPress={() => { app.openScenario(x); nav.navigate('Tabs', { screen: 'Decide' }); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderColor: c.line }}><RiskIcon risk={f.risk} color={riskColors(c, f.risk)[0]} /><View style={{ flex: 1 }}><T w={600}>{say(x.name, lang)}</T><T size={13} color={c.muted}>{t(`risk.${f.risk}`)}</T></View><Icon name="next" size={18} color={c.muted} /></Tap>); })}</Card>}
      <T size={13} color={c.muted}>{t('disclaimer')}</T>
    </Screen>
  );
}
