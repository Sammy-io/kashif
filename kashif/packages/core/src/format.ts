import { parts } from './dates';
import type { Fils, ISODate, Lang, Text } from './types';

const EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** Month names as used in Jordan. */
const AR = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];
export const WEEKDAYS: Record<Lang, string[]> = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  ar: ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'],
};

export const say = (v: Text, lang: Lang) => (typeof v === 'string' ? v : v[lang]);

/** Direction isolates keep "-1,300" and "15" in one piece inside an Arabic sentence. */
const isolate = (s: string) => `\u2066${s}\u2069`;

const group = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
/** 'auto' shows three decimals only when there are fils to show. */
export function formatNumber(v: Fils, decimals: 0 | 3 | 'auto' = 'auto'): string {
  const show = decimals === 3 || (decimals === 'auto' && v % 1000 !== 0);
  const abs = Math.abs(show ? v : Math.round(v / 1000) * 1000);
  const text = group(Math.floor(abs / 1000)) + (show ? `.${String(abs % 1000).padStart(3, '0')}` : '');
  return v < 0 && abs !== 0 ? `-${text}` : text;
}
export const formatMoney = (v: Fils, lang: Lang, decimals: 0 | 3 | 'auto' = 'auto') =>
  lang === 'ar' ? `${isolate(formatNumber(v, decimals))} دينار` : `${formatNumber(v, decimals)} JOD`;

export const monthName = (m: number, lang: Lang, short = false) =>
  lang === 'ar' ? AR[m - 1]! : short ? EN[m - 1]!.slice(0, 3) : EN[m - 1]!;
export function formatDate(d: ISODate, lang: Lang, style: 'long' | 'short' | 'full' = 'long'): string {
  const p = parts(d);
  const base = `${p.d} ${monthName(p.m, lang, style === 'short')}`;
  return style === 'full' ? `${base} ${p.y}` : base;
}
export const formatMonth = (key: string, lang: Lang, short = false) => {
  const [y, m] = key.split('-').map(Number);
  return short ? monthName(m!, lang, true) : `${monthName(m!, lang)} ${y}`;
};
