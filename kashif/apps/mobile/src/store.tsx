import AsyncStorage from '@react-native-async-storage/async-storage';
import { demoData, effectiveToday, emptyData, t as translate, todayISO, type Decision, type KashifData, type Key, type Lang, type Scenario, type Text, type Vars } from '@kashif/core';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { palette } from './theme';

export interface Draft { decision: Decision; scenarioId: string | null; name: Text; dirty: boolean }
/** One side of a comparison: a name and the decisions it applies. */
export interface Option { name: Text; decisions: Decision[] }
interface Saved { lang: Lang; theme: 'light' | 'dark'; started: boolean; data: KashifData }

const KEY = 'kashif.v1';

function useStore(initial: Saved | null) {
  const [lang, setLang] = useState<Lang>(initial?.lang ?? 'ar');
  const [theme, setTheme] = useState<'light' | 'dark'>(initial?.theme ?? 'light');
  const [started, setStarted] = useState(initial?.started ?? false);
  const [data, setData] = useState<KashifData>(initial?.data ?? demoData(todayISO()));
  const [draft, setDraft] = useState<Draft | null>(null);
  const [kept, setKept] = useState(true);
  useEffect(() => {
    AsyncStorage.setItem(KEY, JSON.stringify({ lang, theme, started, data } satisfies Saved)).then(() => setKept(true), () => setKept(false));
  }, [lang, theme, started, data]);
  const t = useCallback((key: Key, vars?: Vars) => translate(lang, key, vars), [lang]);
  return {
    lang, setLang, rtl: lang === 'ar', theme, setTheme, c: palette[theme], t, started, setStarted, kept,
    data, now: effectiveToday(data, todayISO()), draft, setDraft,
    /** Every change to records goes through here. Trying a decision never does. */
    update: (fn: (d: KashifData) => KashifData) => setData((d) => fn(d)),
    openScenario: (s: Scenario) => setDraft({ decision: s.decision, scenarioId: s.id, name: s.name, dirty: false }),
    loadDemo: () => { setData(demoData(todayISO())); setDraft(null); },
    startEmpty: () => { setData(emptyData('', todayISO())); setDraft(null); },
  };
}
type Store = ReturnType<typeof useStore>;
const Ctx = createContext<Store | null>(null);
export const useApp = () => useContext(Ctx)!;

function Ready({ initial, children }: { initial: Saved | null; children: ReactNode }) {
  const s = useStore(initial);
  return <Ctx.Provider value={useMemo(() => s, [s])}>{children}</Ctx.Provider>;
}
/** Waits for saved numbers before showing anything, so the screen never flashes the wrong data. */
export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ saved: Saved | null } | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw) => {
      const v = raw ? (JSON.parse(raw) as Saved) : null;
      setState({ saved: v?.data?.version === 1 ? v : null });
    }).catch(() => setState({ saved: null }));
  }, []);
  return state ? <Ready initial={state.saved}>{children}</Ready> : null;
}
export const isBlank = (d: KashifData) => d.business.balance === 0 && !d.txns.length && !d.cheques.length;
