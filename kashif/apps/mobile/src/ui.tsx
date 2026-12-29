import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { formatDate, formatMoney, isValidDate, LOGO, LOGO_COLORS, parseAmount, todayISO, type ISODate, type Risk } from '@kashif/core';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { useApp } from './store';
import { font, riskColors, type Weight } from './theme';

/** Phones resolve 'start' from the layout direction set on each screen. The browser preview does not, so it gets the physical side. */
const startAlign = (rtl: boolean) => (Platform.OS === 'web' ? (rtl ? 'right' : 'left') : 'start');

/** Outlined Ionicons on iPhone and Material icons on Android. */
const ICONS = {
  home: ['grid-outline', 'dashboard'], money: ['swap-vertical-outline', 'swap-vert'], decide: ['options-outline', 'tune'], cheques: ['calendar-outline', 'event-note'], more: ['ellipsis-horizontal', 'more-horiz'],
  in: ['arrow-down-outline', 'south'], out: ['arrow-up-outline', 'north'], wallet: ['wallet-outline', 'account-balance-wallet'], shield: ['shield-checkmark-outline', 'verified-user'], add: ['add', 'add'],
  safe: ['checkmark-circle-outline', 'check-circle-outline'], watch: ['alert-circle-outline', 'error-outline'], danger: ['warning-outline', 'warning-amber'], info: ['information-circle-outline', 'info-outline'],
  next: ['chevron-forward', 'chevron-right'], prev: ['chevron-back', 'chevron-left'], compare: ['git-compare-outline', 'compare-arrows'], report: ['document-text-outline', 'description'], settings: ['settings-outline', 'settings'],
  globe: ['globe-outline', 'language'], moon: ['moon-outline', 'dark-mode'], check: ['checkmark', 'check'], trash: ['trash-outline', 'delete-outline'], share: ['share-outline', 'share'], play: ['play-outline', 'play-arrow'],
  equipment: ['cube-outline', 'inventory-2'], hire: ['person-add-outline', 'person-add-alt'], delay: ['time-outline', 'schedule'], bounce: ['close-circle-outline', 'highlight-off'], expense: ['receipt-outline', 'receipt-long'],
} as const;
export type IconName = keyof typeof ICONS;
export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color?: string }) {
  const { c, rtl } = useApp();
  const flip = rtl && (name === 'next' || name === 'prev') ? { transform: [{ scaleX: -1 }] } : undefined;
  const p = { size, color: color ?? c.ink, style: flip };
  return Platform.OS === 'android' ? <MaterialIcons name={ICONS[name][1]} {...p} /> : <Ionicons name={ICONS[name][0]} {...p} />;
}

export function T({ children, size = 15, w = 400, color, style, lines, center }: { children: ReactNode; size?: number; w?: Weight; color?: string; style?: StyleProp<TextStyle>; lines?: number; center?: boolean }) {
  const { lang, rtl, c } = useApp();
  return (
    <Text numberOfLines={lines} maxFontSizeMultiplier={1.4}
      style={[{ fontFamily: font(lang, w), fontSize: size, lineHeight: Math.round(size * (rtl ? 1.55 : 1.4)), color: color ?? c.ink, textAlign: center ? 'center' : startAlign(rtl), writingDirection: rtl ? 'rtl' : 'ltr', fontVariant: ['tabular-nums'] }, style]}>{children}</Text>
  );
}
export const Money = ({ v, d = 0, ...p }: { v: number; d?: 0 | 3 | 'auto' } & Omit<Parameters<typeof T>[0], 'children'>) => <T {...p}>{formatMoney(v, useApp().lang, d)}</T>;

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c } = useApp();
  return <View style={[{ backgroundColor: c.surface, borderRadius: 22, borderWidth: 1, borderColor: c.line, padding: 16 }, style]}>{children}</View>;
}
export const Row = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 12 }, style]}>{children}</View>;

export function Button({ label, onPress, kind = 'main', icon, disabled, style }: { label: string; onPress: () => void; kind?: 'main' | 'line' | 'plain' | 'bad' | 'mint'; icon?: IconName; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const { c } = useApp();
  const fg = kind === 'main' ? c.onPrimary : kind === 'mint' ? c.hero : kind === 'bad' ? c.bad : kind === 'plain' ? c.link : c.ink;
  const bg = kind === 'main' ? c.primary : kind === 'mint' ? c.mint : kind === 'line' ? c.surface : 'transparent';
  return (
    <View style={[{ borderRadius: 26, overflow: 'hidden', opacity: disabled ? 0.5 : 1 }, style]}>
      <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} android_ripple={{ color: 'rgba(128,160,150,0.35)' }}
        style={({ pressed }) => ({ minHeight: 48, paddingHorizontal: 18, borderRadius: 26, borderWidth: kind === 'line' ? 1 : 0, borderColor: c.line, backgroundColor: bg, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', opacity: pressed && Platform.OS === 'ios' ? 0.65 : 1 })}>
        {icon && <Icon name={icon} size={19} color={fg} />}<T w={600} color={fg}>{label}</T>
      </Pressable>
    </View>
  );
}
export function Tap({ children, onPress, style, label }: { children: ReactNode; onPress: () => void; style?: StyleProp<ViewStyle>; label?: string }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} android_ripple={{ color: 'rgba(128,160,150,0.2)' }} style={({ pressed }) => [{ opacity: pressed && Platform.OS === 'ios' ? 0.6 : 1 }, style]}>{children}</Pressable>;
}

export function Segmented<V extends string>({ value, options, onChange }: { value: V; options: { id: V; label: string }[]; onChange: (v: V) => void }) {
  const { c } = useApp();
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', backgroundColor: c.sunken, borderRadius: 24, padding: 4 }}>
      {options.map((o) => { const on = o.id === value; return (
        <Pressable key={o.id} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => onChange(o.id)} style={{ flex: 1, minHeight: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, backgroundColor: on ? c.surface : 'transparent' }}><T size={14} w={600} center color={on ? c.ink : c.muted}>{o.label}</T></Pressable>); })}
    </View>
  );
}
/** A wrapping set of choices, used instead of a drop-down. */
export function Choices<V extends string | number>({ value, options, onChange }: { value: V; options: { id: V; label: string }[]; onChange: (v: V) => void }) {
  const { c } = useApp();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((o) => { const on = o.id === value; return (
        <Pressable key={String(o.id)} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => onChange(o.id)} style={{ minHeight: 44, borderRadius: 22, paddingHorizontal: 15, justifyContent: 'center', borderWidth: 1, borderColor: on ? c.link : c.line, backgroundColor: on ? c.infoBg : c.surface }}><T size={14} w={600} color={on ? c.link : c.ink}>{o.label}</T></Pressable>); })}
    </View>
  );
}

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  const { c } = useApp();
  return <View style={{ gap: 6 }}><T size={14} w={600}>{label}</T>{children}{error ? <T size={13} color={c.bad}>{error}</T> : hint ? <T size={13} color={c.muted}>{hint}</T> : null}</View>;
}
export function Input({ error, ltr, ...p }: TextInputProps & { error?: boolean; ltr?: boolean }) {
  const { c, lang, rtl } = useApp();
  return <TextInput placeholderTextColor={c.muted} {...p} style={{ minHeight: 50, borderRadius: 16, borderWidth: 1, borderColor: error ? c.bad : c.line, backgroundColor: c.surface, color: c.ink, paddingHorizontal: 14, fontFamily: font(lang), fontSize: 16, textAlign: startAlign(rtl), writingDirection: ltr ? 'ltr' : rtl ? 'rtl' : 'ltr' }} />;
}
const plain = (v: number) => (Number.isFinite(v) ? String(v / 1000) : '');
/** Takes dinars as typed, Arabic digits included, and gives back whole fils, or NaN while the text is not a number. */
export function MoneyInput({ value, onValue, error }: { value: number; onValue: (v: number) => void; error?: boolean }) {
  const [text, setText] = useState(() => plain(value));
  const sent = useRef(value);
  useEffect(() => { if (!Object.is(value, sent.current)) { sent.current = value; setText(plain(value)); } }, [value]);
  return <Input ltr error={error} keyboardType="decimal-pad" value={text} onChangeText={(x) => { setText(x); const v = parseAmount(x) ?? NaN; sent.current = v; onValue(v); }} />;
}
export function NumberField({ value, onValue, error }: { value: number; onValue: (v: number) => void; error?: boolean }) {
  const [text, setText] = useState(Number.isFinite(value) ? String(value) : '');
  return <Input ltr error={error} keyboardType="decimal-pad" value={text} onChangeText={(x) => { setText(x); const f = parseAmount(x); onValue(f === null ? NaN : f / 1000); }} />;
}

/** The system date picker of each platform. */
export function DateField({ value, onValue, error }: { value: ISODate; onValue: (v: ISODate) => void; error?: boolean }) {
  const { c, lang } = useApp();
  if (Platform.OS === 'web') return <Input ltr error={error} value={value} onChangeText={onValue} placeholder="2027-01-31" />;
  const [y, m, d] = (isValidDate(value) ? value : todayISO()).split('-').map(Number);
  const date = new Date(y!, m! - 1, d!, 12);
  if (Platform.OS === 'ios') return <View style={{ alignItems: 'flex-start' }}><DateTimePicker value={date} mode="date" display="compact" locale={lang === 'ar' ? 'ar-JO-u-nu-latn' : 'en-GB'} accentColor={c.link} themeVariant={c.dark ? 'dark' : 'light'} onChange={(_, x) => x && onValue(todayISO(x))} /></View>;
  return (
    <Pressable accessibilityRole="button" onPress={() => { Keyboard.dismiss(); DateTimePickerAndroid.open({ value: date, mode: 'date', onChange: (e, x) => { if (e.type === 'set' && x) onValue(todayISO(x)); } }); }}
      style={{ minHeight: 50, borderRadius: 16, borderWidth: 1, borderColor: error ? c.bad : c.line, backgroundColor: c.surface, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <T size={16}>{isValidDate(value) ? formatDate(value, lang, 'full') : ''}</T><Icon name="cheques" size={19} color={c.muted} /></Pressable>
  );
}

export const RiskIcon = ({ risk, size, color }: { risk: Risk; size?: number; color?: string }) => <Icon name={risk === 'critical' ? 'danger' : risk} size={size} color={color} />;
export function Badge({ text, fg, bg }: { text: string; fg: string; bg: string }) { return <View style={{ backgroundColor: bg, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 2, alignSelf: 'flex-start' }}><T size={13} w={600} color={fg}>{text}</T></View>; }
export function RiskBadge({ risk }: { risk: Risk }) { const { c, t } = useApp(); const [fg, bg] = riskColors(c, risk); return <Badge text={t(`risk.${risk}`)} fg={fg} bg={bg} />; }

export function Logo({ height = 44, onDark }: { height?: number; onDark?: boolean }) {
  const { c, t } = useApp();
  const k = onDark ?? c.dark ? LOGO_COLORS.onDark : LOGO_COLORS.onLight;
  const [, , w, h] = LOGO.viewBox.split(' ').map(Number);
  return (
    <Svg accessibilityLabel={t('brand')} viewBox={LOGO.viewBox} height={height} width={(height * w!) / h!}>
      <G fill="none" stroke={k.ink}><Circle cx={LOGO.ring.cx} cy={LOGO.ring.cy} r={LOGO.ring.r} strokeWidth={LOGO.ring.width} /><Path d={LOGO.neck.d} strokeWidth={LOGO.neck.width} /><Path d={LOGO.grip.d} strokeWidth={LOGO.grip.width} strokeLinecap="round" /></G>
      <Path d={LOGO.bars} fill={k.green} /><Path d={LOGO.word} fill={k.ink} fillRule="evenodd" /><Path d={LOGO.sweep} fill={k.green} />
    </Svg>
  );
}

/** Scrolling screen body. Direction is set here so a language change applies at once, without restarting the app. */
export function Screen({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  const { c, rtl, kept, t } = useApp();
  const inset = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90} style={{ flex: 1, backgroundColor: c.bg, direction: rtl ? 'rtl' : 'ltr' }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 + (footer ? 72 : 0) + inset.bottom }}>
        {!kept && <T size={14} w={600} color={c.warn}>{t('err.storage')}</T>}{children}
      </ScrollView>
      {footer}
    </KeyboardAvoidingView>
  );
}
/** Material floating button, Android only. iPhone gets a + in the header instead. */
export function Fab({ onPress, label }: { onPress: () => void; label: string }) {
  const { c } = useApp();
  if (Platform.OS !== 'android') return null;
  return <View style={{ position: 'absolute', bottom: 18, end: 18, borderRadius: 18, overflow: 'hidden', elevation: 5, backgroundColor: c.primary }}><Pressable accessibilityRole="button" accessibilityLabel={label} android_ripple={{ color: 'rgba(255,255,255,.25)' }} onPress={onPress} style={{ width: 58, height: 58, alignItems: 'center', justifyContent: 'center' }}><Icon name="add" size={28} color={c.onPrimary} /></Pressable></View>;
}
