import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { compareResults, forecast, formatDate, formatMoney, formatMonth, obligation, say, t as translate, validateDecision, type Key } from '@kashif/core';
import { useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { CashChart } from '../chart';
import type { Routes } from '../nav';
import { useApp, type Option } from '../store';
import { Card, Icon, RiskBadge, Row, Screen, T, Tap } from '../ui';

export function CompareScreen({ route }: NativeStackScreenProps<Routes, 'Compare'>) {
  const { c, t, lang, data } = useApp();
  const nothing: Option = { name: { en: translate('en', 'cmp.nothing'), ar: translate('ar', 'cmp.nothing') }, decisions: [] };
  const given = [route.params?.a, route.params?.b].filter((x): x is Option => !!x);
  const saved = data.scenarios.filter((s) => !Object.keys(validateDecision(s.decision, data)).length).map((s): Option => ({ name: s.name, decisions: [s.decision] }));
  const same = (x: Option, y: Option) => JSON.stringify(x.decisions) === JSON.stringify(y.decisions);
  const options = [...given, ...saved, nothing].filter((x, i, l) => l.findIndex((y) => same(x, y)) === i);
  const [A, setA] = useState<Option>(route.params?.a ?? saved[0] ?? nothing);
  const [B, setB] = useState<Option>(route.params?.b ?? options.find((x) => !same(x, A)) ?? nothing);
  const a = forecast(data, A.decisions);
  const b = forecast(data, B.decisions);
  const k = compareResults(a, b);
  const equal = same(A, B);
  const [win, w, l] = k.winner === 'a' ? [A, a, b] : [B, b, a];
  const m = (v: number) => formatMoney(v, lang, 0);
  const pick = (side: 'a' | 'b', value: Option, set: (o: Option) => void) => (
    <View style={{ gap: 8 }}><Row style={{ gap: 8 }}><View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: c[side] }} /><T size={14} w={700}>{t(`cmp.${side}`)}</T></Row>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>{options.map((o, i) => { const on = same(o, value); return <Tap key={i} onPress={() => set(o)} style={{ minHeight: 44, maxWidth: 270, borderRadius: 22, paddingHorizontal: 15, justifyContent: 'center', borderWidth: on ? 2 : 1, borderColor: on ? c[side] : c.line, backgroundColor: c.surface }}><T size={14} w={600} lines={1}>{say(o.name, lang)}</T></Tap>; })}</ScrollView></View>
  );
  const cell = (x: ReactNode, on: boolean) => <View style={{ flex: 1, padding: 8, backgroundColor: on ? c.goodBg : 'transparent' }}>{typeof x === 'string' ? <T size={14} w={700}>{x}</T> : x}</View>;
  const row = (label: string, x: ReactNode, y: ReactNode) => <View key={label} style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: c.line }}><View style={{ flex: 1, padding: 8, justifyContent: 'center' }}><T size={13} color={c.muted}>{label}</T></View>{cell(x, k.winner === 'a')}{cell(y, k.winner === 'b')}</View>;
  const pay = (o: Option) => { const x = obligation(data, o.decisions); return m(x.ongoing ? x.inWindow : x.total); };
  return (
    <Screen>
      {pick('a', A, setA)}{pick('b', B, setB)}
      {equal ? <Card><T center>{t('cmp.same')}</T></Card> : <>
        <View style={{ backgroundColor: c.hero, borderRadius: 22, padding: 18, flexDirection: 'row', gap: 12 }}><Icon name="shield" size={28} color={c.mint} /><View style={{ flex: 1, gap: 4 }}><T size={18} w={700} color="#fff">{k.winner === 'tie' ? t('cmp.tie') : t('cmp.safer', { name: win.name })}</T>
          <T size={14} color="rgba(255,255,255,.85)">{t(`cmp.why.${k.reason}` as Key, { x: w.daysBelow, y: l.daysBelow, lowx: w.lowest.balance, lowy: l.lowest.balance })}</T>{w.firstBreach && <T size={14} w={600} color="#ffc9c0">{t('cmp.warn')}</T>}</View></View>
        <Card><CashChart height={260} series={[{ name: A.name, result: a, tone: 'a' }, { name: B.name, result: b, tone: 'b' }]} /></Card>
        <Card style={{ padding: 8 }}><View style={{ flexDirection: 'row' }}><View style={{ flex: 1 }} />{[A, B].map((o, i) => <View key={i} style={{ flex: 1, padding: 8 }}><T size={13} w={700}>{say(o.name, lang)}</T></View>)}</View>
          {row(t('sim.risk'), <RiskBadge risk={a.risk} />, <RiskBadge risk={b.risk} />)}{row(t('m.lowest'), m(a.lowest.balance), m(b.lowest.balance))}{row(t('chart.lowest'), formatDate(a.lowest.date, lang), formatDate(b.lowest.date, lang))}{row(t('m.below'), String(a.daysBelow), String(b.daysBelow))}{row(t('cmp.obl'), pay(A), pay(B))}{row(t('m.end'), m(a.endBalance), m(b.endBalance))}
          <View style={{ padding: 8, paddingTop: 18 }}><T w={700}>{t('cmp.monthly')}</T></View>{a.months.map((x, i) => row(formatMonth(x.key, lang), m(x.close), m(b.months[i]!.close)))}</Card></>}
    </Screen>
  );
}
