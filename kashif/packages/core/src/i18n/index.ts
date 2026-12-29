import { formatDate, formatMoney, say } from '../format';
import type { Lang, Text } from '../types';
import { app } from './app';
import { common } from './common';
import { decide } from './decide';
import { site } from './site';

export const strings = { ...common, ...app, ...decide, ...site };
export type Key = keyof typeof strings;
export type Vars = Record<string, Text | number | undefined>;

export function t(lang: Lang, key: Key, vars: Vars = {}): string {
  const entry = strings[key] as readonly [string, string] | undefined;
  if (!entry) throw new Error(`Missing text: ${key}`);
  return entry[lang === 'ar' ? 1 : 0].replace(/\{(\w+)(?::(\w+))?\}/g, (_, name: string, as?: string) => {
    const v = vars[name];
    if (v === undefined) return '';
    if (as === 'money') return formatMoney(Number(v), lang);
    // Forecast results are estimates, so they are shown in whole dinars.
    if (as === 'est') return formatMoney(Number(v), lang, 0);
    if (as === 'date') return formatDate(String(v), lang);
    if (as === 'full') return formatDate(String(v), lang, 'full');
    return typeof v === 'number' ? String(v) : say(v, lang);
  });
}
export const isRtl = (lang: Lang) => lang === 'ar';
