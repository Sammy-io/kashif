import { addDays, addMonths, chequeView, endOfMonth, formatDate, formatMonth, monthKey, say, startOfMonth, weekday, WEEKDAYS, type Cheque, type ChequeView, type Dir } from '@kashif/core';
import { useState } from 'react';
import { View } from 'react-native';
import { useNav } from '../nav';
import { useApp } from '../store';
import type { Colors } from '../theme';
import { Badge, Button, Card, Fab, Icon, Money, Row, Screen, Segmented, T, Tap } from '../ui';

const tone = (c: Colors, v: ChequeView): [string, string] => (v === 'cleared' ? [c.good, c.goodBg] : v === 'soon' ? [c.warn, c.warnBg] : v === 'bounced' || v === 'overdue' ? [c.bad, c.badBg] : [c.muted, c.sunken]);

export function ChequesScreen() {
  const { c, t, lang, data, now, setDraft } = useApp();
  const nav = useNav();
  const [view, setView] = useState<'calendar' | Dir>('calendar');
  const [month, setMonth] = useState(startOfMonth(now));
  const [day, setDay] = useState<string | null>(null);
  const sorted = [...data.cheques].sort((a, b) => (a.due < b.due ? -1 : 1));
  const inMonth = sorted.filter((x) => monthKey(x.due) === monthKey(month));
  const list = view === 'calendar' ? (day ? inMonth.filter((x) => x.due === day) : inMonth) : sorted.filter((x) => x.dir === view);
  const cells: (string | null)[] = [...Array.from({ length: weekday(month) }, () => null), ...Array.from({ length: Number(endOfMonth(month).slice(8)) }, (_, i) => addDays(month, i))];
  while (cells.length % 7) cells.push(null);
  const move = (n: number) => { setMonth(addMonths(month, n)); setDay(null); };
  const whatIf = (x: Cheque) => {
    const name = (l: 'en' | 'ar') => `${l === 'en' ? 'Cheque bounces' : 'شيك يرجع'}: ${say(x.party, l)}`;
    setDraft({ scenarioId: null, dirty: true, name: { en: name('en'), ar: name('ar') }, decision: { kind: 'bounce', refId: x.id, amount: x.amount, date: x.due, fee: 0 } });
    nav.navigate('Tabs', { screen: 'Decide' });
  };
  return (
    <Screen footer={<Fab label={t('qa.chin')} onPress={() => nav.navigate('Cheque', { dir: view === 'out' ? 'out' : 'in' })} />}>
      <Segmented value={view} onChange={setView} options={[{ id: 'calendar', label: t('ch.cal') }, { id: 'in', label: t('dir.in') }, { id: 'out', label: t('dir.out') }]} />
      <T size={14} color={c.muted}>{t('ch.sub')}</T>
      {view === 'calendar' && <Card style={{ padding: 12 }}>
        <Row style={{ justifyContent: 'space-between', marginBottom: 6 }}><Tap label={t('ch.prev')} onPress={() => move(-1)} style={{ padding: 12 }}><Icon name="prev" /></Tap><T size={17} w={700}>{formatMonth(monthKey(month), lang)}</T><Tap label={t('ch.nextm')} onPress={() => move(1)} style={{ padding: 12 }}><Icon name="next" /></Tap></Row>
        <View style={{ flexDirection: 'row' }}>{WEEKDAYS[lang].map((d) => <View key={d} style={{ flex: 1 }}><T size={11} center color={c.muted}>{d}</T></View>)}</View>
        {Array.from({ length: cells.length / 7 }, (_, w) => <View key={w} style={{ flexDirection: 'row' }}>{cells.slice(w * 7, w * 7 + 7).map((d, i) => {
          const on = d ? inMonth.filter((x) => x.due === d) : [];
          return <View key={i} style={{ flex: 1, padding: 2 }}>{d && <Tap label={`${formatDate(d, lang)}, ${on.length}`} onPress={() => on.length && setDay(day === d ? null : d)} style={{ minHeight: 46, borderRadius: 13, alignItems: 'center', paddingTop: 6, backgroundColor: day === d ? c.infoBg : on.length ? c.sunken : 'transparent', borderWidth: d === now ? 1 : 0, borderColor: c.link }}>
            <T size={14} w={on.length ? 700 : 400} color={on.length ? c.ink : c.muted}>{String(Number(d.slice(8)))}</T><Row style={{ gap: 3, height: 7 }}>{on.map((x) => <View key={x.id} style={{ width: 7, height: 7, borderRadius: x.dir === 'in' ? 4 : 1.5, backgroundColor: x.dir === 'in' ? c.teal : c.warn }} />)}</Row></Tap>}</View>; })}</View>)}
        <Row style={{ gap: 18, marginTop: 10 }}><Row style={{ gap: 6 }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.teal }} /><T size={13}>{t('dir.in')}</T></Row><Row style={{ gap: 6 }}><View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: c.warn }} /><T size={13}>{t('dir.out')}</T></Row></Row>
      </Card>}
      <Card>{!list.length ? <T color={c.muted}>{t(data.cheques.length ? 'ch.none.month' : 'ch.empty')}</T> : list.map((x, i) => { const v = chequeView(x, now); const [fg, bg] = tone(c, v); return (
        <View key={x.id} style={{ borderTopWidth: i ? 1 : 0, borderColor: c.line, paddingVertical: 11 }}>
          <Tap onPress={() => nav.navigate('Cheque', { dir: x.dir, item: x })}><Row style={{ justifyContent: 'space-between' }}><T w={600} style={{ flex: 1 }}>{say(x.party, lang)}</T><Money v={x.amount} d="auto" w={700} /></Row>
            <Row style={{ justifyContent: 'space-between', marginTop: 4 }}><T size={13} color={c.muted}>{`${t(`dir.${x.dir}`)}, ${formatDate(x.due, lang, 'full')}`}</T><Badge text={t(`st.${v}`)} fg={fg} bg={bg} /></Row></Tap>
          {x.dir === 'in' && x.status === 'pending' && x.due >= data.business.balanceDate && <Button kind="line" style={{ alignSelf: 'flex-start', marginTop: 8 }} label={t('ch.whatif')} onPress={() => whatIf(x)} />}
        </View>); })}</Card>
    </Screen>
  );
}
