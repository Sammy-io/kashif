import { demoData, demoScenarios, demoStart, effectiveToday, emptyData, t as translate, todayISO, type Cheque, type Decision, type Dir, type KashifData, type Key, type Lang, type Scenario, type Text, type Txn, type Vars } from '@kashif/core';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { accountId } from './accounts';
import { read, readData, remove, storageWorks, write, writeData } from './storage';

export interface Draft { decision: Decision; scenarioId: string | null; name: Text; dirty: boolean }
export type Pick = { type: 'none' } | { type: 'draft' } | { type: 'scenario'; id: string } | { type: 'custom'; name: Text; decisions: Decision[] };
export type Modal = { type: 'txn'; dir: Dir; item?: Txn } | { type: 'cheque'; dir: Dir; item?: Cheque };
interface Toast { id: number; text: string; undo?: () => void }

function useStore() {
  const [lang, setLangState] = useState<Lang>(() => read<Lang>('lang') ?? 'ar');
  const [theme, setThemeState] = useState<'light' | 'dark'>(() => read<'light' | 'dark'>('theme') ?? 'light');
  const [user, setUser] = useState<string | null>(() => read<string>('session'));
  const [data, setData] = useState<KashifData>(() => (user && readData(user)) || demoData(todayISO()));
  const [draft, setDraft] = useState<Draft | null>(null);
  const [extras, setExtras] = useState<string[]>([]);
  const [picks, setPicks] = useState<{ a: Pick; b: Pick }>({ a: { type: 'none' }, b: { type: 'none' } });
  const [toast, setToast] = useState<Toast | null>(null);
  const [tour, setTour] = useState<number | null>(null);
  const [modal, setModal] = useState<Modal | null>(null);
  const [kept, setKept] = useState(storageWorks);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.dataset.theme = theme;
    document.title = lang === 'ar' ? 'كاشف | اكشف أثر قرارك قبل ما تدفع' : 'Kashif | Know the Impact Before You Commit';
  }, [lang, theme]);
  useEffect(() => { if (user) setKept(writeData(user, data)); }, [user, data]);

  const setLang = (l: Lang) => { setLangState(l); write('lang', l); };
  const setTheme = (v: 'light' | 'dark') => { setThemeState(v); write('theme', v); };
  const t = useCallback((key: Key, vars?: Vars) => translate(lang, key, vars), [lang]);

  const resetWork = (d: KashifData) => {
    const [a, b] = d.scenarios;
    setDraft(null); setExtras([]);
    setPicks({ a: a ? { type: 'scenario', id: a.id } : { type: 'none' }, b: b ? { type: 'scenario', id: b.id } : { type: 'none' } });
  };
  const open = (id: string, d: KashifData) => { setData(d); setUser(id); write('session', id); resetWork(d); };
  useEffect(() => { resetWork(data); /* first load only */ }, []); // eslint-disable-line

  const enterDemo = (fresh = false) => {
    const d = (!fresh && readData('demo')) || demoData(todayISO());
    open('demo', d);
    return d;
  };
  const signIn = (email: string, business?: string) => {
    const id = accountId(email);
    open(id, readData(id) ?? emptyData(business ?? '', todayISO()));
  };
  const signOut = () => { setUser(null); remove('session'); setTour(null); };

  const notify = (text: string, undo?: () => void) => setToast({ id: Date.now(), text, undo });
  /** Every change to records goes through here, with undo. */
  const update = (fn: (d: KashifData) => KashifData, message?: string) => {
    const before = data;
    setData(fn(before));
    if (message) notify(message, () => { setData(before); setToast(null); });
  };
  const openScenario = (s: Scenario) => setDraft({ decision: s.decision, scenarioId: s.id, name: s.name, dirty: false });

  const now = effectiveToday(data, todayISO());
  return {
    lang, setLang, theme, setTheme, t, user, data, update, now, kept,
    draft, setDraft, extras, setExtras, picks, setPicks, openScenario,
    toast, setToast, notify, modal, setModal, tour, setTour, enterDemo, signIn, signOut,
    loadDemo: () => { const d = demoData(todayISO()); setData(d); resetWork(d); },
    demoScenarios: () => demoScenarios(demoStart(todayISO())),
  };
}
export type Store = ReturnType<typeof useStore>;
const Ctx = createContext<Store | null>(null);
export function StoreProvider({ children }: { children: ReactNode }) {
  const store = useStore();
  return <Ctx.Provider value={useMemo(() => store, [store])}>{children}</Ctx.Provider>;
}
export const useApp = () => useContext(Ctx)!;

export const isBlank = (d: KashifData) => d.business.balance === 0 && d.txns.length === 0 && d.cheques.length === 0;

/** Turns a comparison choice into decisions and a name. */
export function resolvePick(p: Pick, s: Pick2Deps): { name: Text; decisions: Decision[] } | null {
  if (p.type === 'none') return { name: { en: translate('en', 'cmp.nothing'), ar: translate('ar', 'cmp.nothing') }, decisions: [] };
  if (p.type === 'custom') return p;
  if (p.type === 'draft') return s.draft && { name: s.draft.name, decisions: [s.draft.decision] };
  const hit = s.data.scenarios.find((x) => x.id === p.id);
  return hit ? { name: hit.name, decisions: [hit.decision] } : null;
}
type Pick2Deps = { draft: Draft | null; data: KashifData };
