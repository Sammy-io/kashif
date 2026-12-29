import { addDays, altName, DECISION_KINDS, decisionName, defaultDecision, findAlternatives, firstPayday, forecast, formatDate, formatMoney, formatMonth, hireCost, monthKey, openReceivables, say, uid, upsert, validateDecision, type Decision, type FieldErrors, type Key, type PayMethod, type Repeat } from '@kashif/core';
import { useEffect, useMemo } from 'react';
import { ScrollView, View } from 'react-native';
import { CashChart } from '../chart';
import { useNav } from '../nav';
import { isBlank, useApp } from '../store';
import { riskColors } from '../theme';
import { Badge, Button, Card, Choices, DateField, Field, Icon, Input, Money, MoneyInput, NumberField, RiskBadge, RiskIcon, Row, Screen, T, Tap } from '../ui';
import { StartCard } from './home';

function Form({ d, set, errors }: { d: Decision; set: (p: object) => void; errors: FieldErrors }) {
  const { c, t, lang, data } = useApp();
  // A blank amount in a new form is not shouted at; the result area already says what is missing.
  const err = (k: string, v?: unknown) => (errors[k] && !(typeof v === 'number' && Number.isNaN(v)) ? t(errors[k] as Key) : undefined);
  const date = (label: string, v: string, k = 'date') => <Field label={label} error={err(k)}><DateField value={v} onValue={(x) => set({ [k]: x })} error={!!errors[k]} /></Field>;
  const money = (label: string, k: string, v: number) => <Field label={label} error={err(k, v)}><MoneyInput value={v} onValue={(x) => set({ [k]: x })} /></Field>;
  const method = (v: PayMethod) => <Field label={t('f.method')}><Choices<PayMethod> value={v} onChange={(m) => set({ method: m })} options={(['cash', 'transfer', 'cheque'] as PayMethod[]).map((id) => ({ id, label: t(`pay.${id}`) }))} /></Field>;
  switch (d.kind) {
    case 'equipment': return <>
      <Field label={t('d.what')}><Input value={say(d.name, lang)} onChangeText={(name) => set({ name })} maxLength={60} /></Field>{money(t('d.price'), 'price', d.price)}
      <Field label={t('d.plan')} hint={d.parts > 1 && d.price > 0 ? t('d.each', { amount: Math.round(d.price / d.parts), n: d.parts }) : undefined}><Choices value={d.parts} onChange={(parts) => set({ parts })} options={[1, 2, 3, 4, 6, 12].map((id) => ({ id, label: id === 1 ? t('d.once') : t('d.parts', { n: id }) }))} /></Field>
      {date(t(d.method === 'cheque' ? 'd.when.cheque' : 'd.when'), d.date)}{method(d.method)}</>;
    case 'hire': { const h = hireCost(d, data.assumptions); return <>
      {money(t('d.salary'), 'salary', d.salary)}<Field label={t('d.count')} error={err('count', d.count)}><NumberField value={d.count} onValue={(count) => set({ count })} /></Field>{date(t('d.hired'), d.date)}
      <Field label={t('d.ssc')} hint={t('d.assumption')} error={err('sscRate', d.sscRate)}><NumberField value={d.sscRate} onValue={(sscRate) => set({ sscRate })} /></Field>{money(t('d.other'), 'other', d.other)}{money(t('d.setup'), 'setup', d.setup)}
      {!Object.keys(errors).length && <View style={{ backgroundColor: c.infoBg, borderRadius: 16, padding: 14 }}><T w={700}>{t('d.hirecost', { amount: h.monthly })}</T><T size={13} color={c.muted}>{t('d.hirecost.d', { salary: h.salary, ssc: h.ssc, other: h.other, date: firstPayday(d.date, data.assumptions.salaryDay) })}</T></View>}</>; }
    case 'delay': case 'bounce': { const list = openReceivables(data).filter((r) => d.kind === 'delay' || r.cheque); return <>
      <Field label={t(d.kind === 'delay' ? 'd.which.payment' : 'd.which.cheque')} error={err('refId')}><Choices value={d.refId ?? ''} onChange={(id) => { const r = list.find((x) => x.id === id); set(r ? { refId: r.id, amount: r.amount, date: r.date } : { refId: undefined }); }}
        options={[...list.slice(0, 6).map((r) => ({ id: r.id, label: `${say(r.label, lang)}, ${formatDate(r.date, lang, 'short')}` })), { id: '', label: t('d.manual') }]} /></Field>
      {!d.refId && <>{money(t('f.amount'), 'amount', d.amount)}{date(t('d.origdate'), d.date)}</>}
      {d.kind === 'delay' ? <Field label={t('d.days')} error={err('days', d.days)} hint={errors.days ? undefined : t('d.newdate', { date: addDays(d.date, d.days) })}><Choices value={d.days} onChange={(days) => set({ days })} options={[7, 15, 30, 45, 60, 90].map((id) => ({ id, label: String(id) }))} /></Field>
        : <Field label={t('d.recover')} hint={t('d.recover.d')} error={err('recoverOn')}>{d.recoverOn ? <><DateField value={d.recoverOn} onValue={(recoverOn) => set({ recoverOn })} /><Button kind="plain" label={t('btn.delete')} onPress={() => set({ recoverOn: undefined })} /></> : <Button kind="line" label={t('ch.due')} onPress={() => set({ recoverOn: addDays(d.date, 14) })} />}</Field>}</>; }
    case 'expense': return <>
      <Field label={t('d.expname')}><Input value={say(d.name, lang)} onChangeText={(name) => set({ name })} maxLength={60} /></Field>{money(t('f.amount'), 'amount', d.amount)}
      <Field label={t('f.repeat')}><Choices<Repeat> value={d.repeat} onChange={(repeat) => set({ repeat })} options={(['none', 'daily', 'weekly', 'monthly'] as Repeat[]).map((id) => ({ id, label: t(`rep.${id}`) }))} /></Field>{date(t(d.method === 'cheque' ? 'd.when.cheque' : 'f.date'), d.date)}{method(d.method)}</>;
    default: return null;
  }
}

function Result({ decision }: { decision: Decision }) {
  const { c, t, lang, data, draft } = useApp();
  const nav = useNav();
  const { base, after, alts } = useMemo(() => ({ base: forecast(data), after: forecast(data, [decision]), alts: findAlternatives(data, decision) }), [data, decision]);
  const p = after.firstBreach && after.risk === 'danger' ? after.firstBreach : after.lowest;
  const [fg, bg] = riskColors(c, after.risk);
  const event = decision.kind === 'delay' || decision.kind === 'bounce';
  const month = after.firstBreach && after.months.find((m) => m.key === monthKey(after.firstBreach!.date));
  const option = { name: draft!.name, decisions: [decision] };
  const line = (label: string, x: string, y: string, bad?: boolean) => <Row style={{ borderTopWidth: 1, borderColor: c.line, paddingVertical: 9 }}><T size={14} color={c.muted} style={{ flex: 1.2 }}>{label}</T><T size={14} style={{ flex: 1 }}>{x}</T><T size={14} w={700} color={bad ? c.bad : c.ink} style={{ flex: 1 }}>{y}</T></Row>;
  const m = (v: number) => formatMoney(v, lang, 0);
  const first = (r: typeof base) => (r.firstBreach ? formatMonth(monthKey(r.firstBreach.date), lang) : t('sim.never'));
  return <>
    <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', gap: 12, borderRadius: 22, padding: 16, backgroundColor: bg }}><RiskIcon risk={after.risk} size={28} color={fg} />
      <View style={{ flex: 1, gap: 6 }}><T size={18} w={700}>{t(after.risk === 'safe' && event ? 'sim.safe.event' : `sim.${after.risk}`, { date: p.date, amount: p.balance, short: after.firstBreach?.short ?? 0 })}</T>
        {month && month.close >= after.safety && <T size={14}>{t('sim.monthend', { amount: month.close })}</T>}{base.firstBreach && <T size={14} w={600}>{t('sim.basebad')}</T>}</View></View>
    <Card><CashChart series={[{ name: { en: 'Your records', ar: 'سجلاتك' }, result: base, tone: 'base' }, { name: draft!.name, result: after, tone: 'a' }]} /></Card>
    <Card><Row style={{ paddingBottom: 8 }}><View style={{ flex: 1.2 }} /><T size={13} w={600} color={c.muted} style={{ flex: 1 }}>{t('sim.before')}</T><T size={13} w={600} color={c.muted} style={{ flex: 1 }}>{t('sim.after')}</T></Row>
      {line(t('m.lowest'), m(base.lowest.balance), m(after.lowest.balance), !!after.firstBreach)}{line(t('chart.lowest'), formatDate(base.lowest.date, lang), formatDate(after.lowest.date, lang))}{line(t('sim.first'), first(base), first(after), !!after.firstBreach)}{line(t('m.below'), String(base.daysBelow), String(after.daysBelow))}{line(t('m.end'), m(base.endBalance), m(after.endBalance))}{line(t('sim.risk'), t(`risk.${base.risk}`), t(`risk.${after.risk}`), !!after.firstBreach)}</Card>
    {after.firstBreach && <Card><T size={17} w={700}>{t('sim.why')}</T><T size={14} color={c.muted}>{t('sim.why.d', { date: after.firstBreach.date })}</T>{after.firstBreach.causes.map((x, i) => <Row key={i} style={{ paddingVertical: 8, justifyContent: 'space-between' }}><View style={{ flex: 1 }}><T w={600}>{say(x.label, lang)}</T><T size={13} color={c.muted}>{formatDate(x.date, lang)}</T></View><Money v={x.amount} w={700} /></Row>)}</Card>}
    {after.firstBreach && <Card><Row style={{ gap: 8 }}><Icon name="shield" color={c.teal} /><T size={17} w={700}>{t('alt.title')}</T></Row><T size={14} color={c.muted}>{t(alts.some((a) => a.solves) ? 'alt.sub' : 'alt.none')}</T>
      {alts.map((a) => <View key={a.kind} style={{ borderTopWidth: 1, borderColor: c.line, paddingVertical: 12, marginTop: 6, gap: 6 }}><T w={600}>{say(altName(a), lang)}</T><T size={13} color={c.muted}>{t('alt.low', { amount: a.result.lowest.balance, date: a.result.lowest.date })}</T>
        <Row style={{ justifyContent: 'space-between' }}><Badge text={t(a.solves ? 'alt.solves' : 'alt.helps')} fg={a.solves ? c.good : c.warn} bg={a.solves ? c.goodBg : c.warnBg} /><Button kind="line" label={t('alt.compare')} onPress={() => nav.navigate('Compare', { a: option, b: { name: altName(a), decisions: a.decisions } })} /></Row></View>)}</Card>}
    <Button kind="line" icon="compare" label={t('sim.compare')} onPress={() => nav.navigate('Compare', { a: option })} />
  </>;
}

export function DecideScreen() {
  const app = useApp();
  const { c, t, lang, data, draft, setDraft, update } = app;
  useEffect(() => {
    if (draft || isBlank(data)) return;
    if (data.scenarios[0]) app.openScenario(data.scenarios[0]);
    else { const d = defaultDecision('equipment', data); setDraft({ decision: d, scenarioId: null, name: decisionName(d, data), dirty: true }); }
  }, [draft, data]); // eslint-disable-line
  if (isBlank(data)) return <StartCard />;
  if (!draft) return null;
  const saved = data.scenarios.find((s) => s.id === draft.scenarioId);
  const errors = validateDecision(draft.decision, data);
  const valid = !Object.keys(errors).length;
  const change = (p: object) => { const decision = { ...draft.decision, ...p } as Decision; setDraft({ ...draft, decision, dirty: true, name: saved ? draft.name : decisionName(decision, data) }); };
  const save = () => { const s = { id: saved?.id ?? uid('s'), name: draft.name, decision: draft.decision, updatedAt: new Date().toISOString() }; update((d) => ({ ...d, scenarios: upsert(d.scenarios, s) })); setDraft({ ...draft, scenarioId: s.id, dirty: false }); };
  return (
    <Screen>
      <T color={c.muted}>{t('sim.sub')}</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
        {DECISION_KINDS.map((k) => { const on = draft.decision.kind === k; return <Tap key={k} onPress={() => { if (on) return; const d = defaultDecision(k, data); setDraft({ decision: d, scenarioId: null, name: decisionName(d, data), dirty: true }); }} style={{ width: 118, minHeight: 88, borderRadius: 20, borderWidth: 1, borderColor: on ? c.link : c.line, backgroundColor: on ? c.infoBg : c.surface, padding: 12, justifyContent: 'space-between' }}><Icon name={k} color={on ? c.link : c.ink} /><T size={14} w={600} color={on ? c.link : c.ink}>{t(`kind.${k}`)}</T></Tap>; })}
      </ScrollView>
      {valid ? <Result decision={draft.decision} /> : <Card><T w={700} center>{t('sim.fix')}</T></Card>}
      <Card style={{ gap: 14 }}><Row style={{ justifyContent: 'space-between' }}><T size={17} w={700} style={{ flex: 1 }}>{say(draft.name, lang)}</T>{draft.dirty ? <Badge text={t('sim.unsaved')} fg={c.warn} bg={c.warnBg} /> : valid && <RiskBadge risk={forecast(data, [draft.decision]).risk} />}</Row>
        <Form key={`${draft.scenarioId}${draft.decision.kind}`} d={draft.decision} set={change} errors={errors} />
        <Row><Button style={{ flex: 1 }} label={t(saved ? 'sim.update' : 'sim.save')} disabled={!valid || !draft.dirty} onPress={save} /><Button kind="line" label={t('sim.discard')} onPress={() => (saved && draft.dirty ? app.openScenario(saved) : setDraft(null))} /></Row></Card>
      {data.scenarios.length > 0 && <Card><T size={17} w={700}>{t('sim.saved')}</T>{data.scenarios.map((s, i) => <Row key={s.id} style={{ borderTopWidth: i ? 1 : 0, borderColor: c.line }}><Tap style={{ flex: 1, paddingVertical: 13 }} onPress={() => app.openScenario(s)}><T w={600} color={s.id === draft.scenarioId ? c.link : c.ink}>{say(s.name, lang)}</T></Tap><Tap label={t('btn.delete')} style={{ padding: 12 }} onPress={() => { update((d) => ({ ...d, scenarios: d.scenarios.filter((x) => x.id !== s.id) })); if (s.id === draft.scenarioId) setDraft({ ...draft, scenarioId: null, dirty: true }); }}><Icon name="trash" size={19} color={c.bad} /></Tap></Row>)}</Card>}
    </Screen>
  );
}
