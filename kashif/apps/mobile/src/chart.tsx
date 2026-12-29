import { chartGeometry, formatDate, formatMoney, formatMonth, formatNumber, monthKey, say, type ForecastResult, type Text } from '@kashif/core';
import { useId, useState } from 'react';
import { PanResponder, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { useApp } from './store';
import { font } from './theme';
import { Row, T } from './ui';

export interface Series { name: Text; result: ForecastResult; tone: 'base' | 'a' | 'b' }

/** Same geometry as the web chart. Drag a finger across it to read any day. */
export function CashChart({ series, height = 240 }: { series: Series[]; height?: number }) {
  const { c, lang, rtl, t } = useApp();
  const id = useId().replace(/[^\w]/g, '');
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState<number | null>(null);
  const r = series[series.length - 1]!.result;
  const g = chartGeometry(series.map((s) => s.result.days), r.safety, { width: Math.max(width, 200), height, top: 14, bottom: 24, start: 46, end: 8 }, rtl);
  const limit = g.y(r.safety);
  /** Until a finger is on the chart, each line shows its own lowest day. */
  const dayOf = (x: ForecastResult) => at ?? x.days.findIndex((d) => d.date === x.lowest.date);
  const below = r.lowest.balance < r.safety;
  const f = font(lang);
  const pan = PanResponder.create({
    onMoveShouldSetPanResponder: (_, m) => Math.abs(m.dx) > Math.abs(m.dy), onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => setAt(g.indexAt(e.nativeEvent.locationX)), onPanResponderMove: (e) => setAt(g.indexAt(e.nativeEvent.locationX)), onPanResponderRelease: () => setAt(null), onPanResponderTerminate: () => setAt(null),
  });
  const x0 = rtl ? 8 : 46;
  const x1 = rtl ? width - 46 : width - 8;
  return (
    <View accessible accessibilityLabel={t('chart.aria', { from: r.start, to: r.end, date: r.lowest.date, amount: r.lowest.balance, limit: r.safety })}>
      <View style={{ minHeight: 24 * series.length + 24, marginBottom: 4 }}>
        <T size={14} w={600}>{at === null ? t('chart.lowest') : formatDate(r.days[at]!.date, lang, 'full')}</T>
        {series.map((s, i) => { const day = s.result.days[dayOf(s.result)]!; return (
          <Row key={i} style={{ gap: 8 }}><View style={{ width: 18, height: 3, borderRadius: 2, backgroundColor: c[s.tone] }} /><T size={14} color={c.muted} style={{ flex: 1 }} lines={1}>{say(s.name, lang)}</T>{at === null && <T size={13} color={c.muted}>{formatDate(day.date, lang, 'short')}</T>}<T size={14} w={700} color={day.balance < r.safety ? c.bad : c.ink}>{formatMoney(day.balance, lang, 0)}</T></Row>); })}
      </View>
      <View style={{ height, direction: 'ltr' }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} {...pan.panHandlers}>
        {width > 0 && <Svg width={width} height={height} pointerEvents="none">
          <Defs><ClipPath id={`${id}u`}><Rect x="0" y="0" width={width} height={Math.max(0, limit)} /></ClipPath><ClipPath id={`${id}d`}><Rect x="0" y={limit} width={width} height={Math.max(0, height - limit)} /></ClipPath></Defs>
          {below && <Rect x={x0} y={limit} width={x1 - x0} height={Math.max(0, height - 24 - limit)} fill={c.badBg} />}
          {g.ticks.map((v) => <G key={v}><Line x1={x0} x2={x1} y1={g.y(v)} y2={g.y(v)} stroke={c.line} /><SvgText x={rtl ? width - 42 : 42} y={g.y(v) + 4} textAnchor={rtl ? 'start' : 'end'} fontSize="11" fontFamily={f} fill={c.muted}>{formatNumber(v, 0)}</SvgText></G>)}
          {g.monthStarts.map((i, n) => { const next = g.monthStarts[n + 1] ?? r.days.length - 1; return next - i < 9 ? null : <SvgText key={i} x={(g.x(i) + g.x(next)) / 2} y={height - 6} textAnchor="middle" fontSize={rtl ? 9.5 : 11} fontFamily={f} fill={c.muted}>{formatMonth(monthKey(r.days[i]!.date), lang, true)}</SvgText>; })}
          <Line x1={x0} x2={x1} y1={limit} y2={limit} stroke={c.bad} strokeWidth="1.5" strokeDasharray="4 4" />
          {series.map((s, i) => (s.tone === 'base' ? <Path key={i} d={g.path(s.result.days)} fill="none" stroke={c.base} strokeWidth="2" /> : <G key={i}>
            <Path d={g.path(s.result.days)} fill="none" stroke={c[s.tone]} strokeWidth="2.5" strokeDasharray={s.tone === 'b' ? '7 4' : undefined} clipPath={`url(#${id}u)`} /><Path d={g.path(s.result.days)} fill="none" stroke={c.bad} strokeWidth="2.5" clipPath={`url(#${id}d)`} /></G>))}
          {at !== null && <Line x1={g.x(at)} x2={g.x(at)} y1={8} y2={height - 24} stroke={c.muted} />}
          {series.map((s, i) => { const n = dayOf(s.result); const v = s.result.days[n]!.balance; return <Circle key={i} cx={g.x(n)} cy={g.y(v)} r="5.5" fill={v < r.safety ? c.bad : c[s.tone]} stroke={c.surface} strokeWidth="2" />; })}
        </Svg>}
      </View>
      <Row style={{ gap: 8, marginTop: 4 }}><View style={{ width: 18, borderTopWidth: 2, borderStyle: 'dashed', borderColor: c.bad }} /><T size={13} color={c.muted}>{`${t('limit')} ${formatMoney(r.safety, lang, 0)}`}</T></Row>
    </View>
  );
}
