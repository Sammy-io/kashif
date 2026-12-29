import type { Lang, Risk } from '@kashif/core';

const light = {
  dark: false, bg: '#f3f7f8', surface: '#ffffff', sunken: '#e8f0f0', ink: '#0b2530', muted: '#506576', line: '#dae4e6',
  primary: '#014331', onPrimary: '#ffffff', link: '#04634a', teal: '#0d9488', hero: '#03282a', mint: '#6ee7b7',
  good: '#15803d', warn: '#a65104', bad: '#dc2626', goodBg: '#e6f5eb', warnBg: '#fef3dd', badBg: '#fdecec', infoBg: '#dff0eb',
  base: '#7b8b9c', a: '#0d9488', b: '#2563eb',
};
export type Colors = typeof light;
const dark: Colors = {
  dark: true, bg: '#061724', surface: '#0f2739', sunken: '#0a1f2f', ink: '#eaf2f3', muted: '#a0b4bf', line: '#234054',
  primary: '#0f7a5b', onPrimary: '#ffffff', link: '#6ee7b7', teal: '#2cc0ae', hero: '#03282a', mint: '#6ee7b7',
  good: '#5fd08a', warn: '#f7b955', bad: '#ff8f8f', goodBg: '#11382e', warnBg: '#3d3018', badBg: '#43232c', infoBg: '#113d38',
  base: '#8296aa', a: '#14a394', b: '#4f8df7',
};
export const palette = { light, dark };
export const riskColors = (c: Colors, r: Risk): [string, string] => (r === 'safe' ? [c.good, c.goodBg] : r === 'watch' ? [c.warn, c.warnBg] : [c.bad, c.badBg]);

export type Weight = 400 | 600 | 700;
const FAMILY: Record<Lang, Record<Weight, string>> = {
  ar: { 400: 'IBMPlexSansArabic_400Regular', 600: 'IBMPlexSansArabic_600SemiBold', 700: 'IBMPlexSansArabic_700Bold' },
  en: { 400: 'PlusJakartaSans_400Regular', 600: 'PlusJakartaSans_600SemiBold', 700: 'PlusJakartaSans_700Bold' },
};
export const font = (lang: Lang, w: Weight = 400) => FAMILY[lang][w];
