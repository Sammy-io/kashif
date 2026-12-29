import { altName, decisionName, defaultDecision, uid, upsert, validateDecision, without, type Decision, type Scenario } from '@kashif/core';
import { GitCompareArrows, Save, Trash2, Undo2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { go } from '../lib/router';
import { useApp, type Pick } from '../lib/store';
import { Chip, Dialog, Field, PageHead, Say } from '../ui/basics';
import { DecisionForm, KindPicker } from './decision-form';
import { ResultPanel } from './result-panel';

export function SimulatorPage() {
  const app = useApp();
  const { t, lang, data, draft, setDraft, extras, setExtras, update, setPicks } = app;
  const [touched, setTouched] = useState(true);
  const [naming, setNaming] = useState<string | null>(null);

  // Start with the first saved decision, or a blank purchase.
  useEffect(() => {
    if (draft) return;
    const first = data.scenarios[0];
    if (first) app.openScenario(first);
    else { setTouched(false); const d = defaultDecision('equipment', data); setDraft({ decision: d, scenarioId: null, name: decisionName(d, data), dirty: true }); }
  }, [draft]); // eslint-disable-line
  if (!draft) return null;

  const saved = data.scenarios.find((s) => s.id === draft.scenarioId);
  const errors = validateDecision(draft.decision, data);
  const valid = !Object.keys(errors).length;
  const change = (decision: Decision) => { setTouched(true); setDraft({ ...draft, decision, dirty: true, name: saved ? draft.name : decisionName(decision, data) }); };
  const pickKind = (decision: Decision) => { setTouched(false); setDraft({ decision, scenarioId: null, dirty: true, name: decisionName(decision, data) }); };
  const others = data.scenarios.filter((s) => s.id !== draft.scenarioId);
  const on = others.filter((s) => extras.includes(s.id) && !Object.keys(validateDecision(s.decision, data)).length);

  const store = (s: Scenario) => { update((d) => ({ ...d, scenarios: upsert(d.scenarios, s) }), t('toast.saved')); setDraft({ decision: s.decision, scenarioId: s.id, name: s.name, dirty: false }); };
  const save = () => { setTouched(true); if (!valid) return; if (saved) store({ ...saved, decision: draft.decision, updatedAt: new Date().toISOString() }); else setNaming(typeof draft.name === 'string' ? draft.name : draft.name[lang]); };
  const saveNew = (name: string) => { store({ id: uid('s'), name: typeof draft.name !== 'string' && draft.name[lang] === name ? draft.name : name, decision: draft.decision, updatedAt: new Date().toISOString() }); setNaming(null); };
  const discard = () => { if (saved && draft.dirty) app.openScenario(saved); else { setTouched(false); setDraft(null); setExtras([]); } };
  const compare = (b: Pick) => { setPicks({ a: draft.dirty || !saved ? { type: 'draft' } : { type: 'scenario', id: saved.id }, b }); go('compare'); };

  return (
    <>
      <PageHead title={t('nav.simulator')} sub={t('sim.sub')} />
      <KindPicker value={draft.decision.kind} onPick={pickKind} />
      <div className="grid xl:grid-cols-[360px_minmax(0,1fr)] gap-5 mt-5 items-start">
        <div className="space-y-5 order-2 xl:order-1">
          <section className="panel p-5 sm:p-6">
            <div className="flex items-start justify-between gap-2 mb-4"><h2 className="font-bold text-lg leading-snug"><Say v={draft.name} /></h2>{draft.dirty && <Chip tone="warn">{t('sim.unsaved')}</Chip>}</div>
            <DecisionForm d={draft.decision} onChange={change} errors={errors} touched={touched} />
            <div className="flex flex-wrap gap-2 mt-6">
              <button type="button" className="btn btn-main flex-1" onClick={save} disabled={!!saved && !draft.dirty}><Save size={17} aria-hidden />{t(saved ? 'sim.update' : 'sim.save')}</button>
              <button type="button" className="btn btn-line" onClick={discard}><Undo2 size={17} aria-hidden />{t('sim.discard')}</button>
              {saved && draft.dirty && valid && <button type="button" className="btn btn-plain" onClick={() => setNaming(typeof draft.name === 'string' ? draft.name : draft.name[lang])}>{t('sim.saveas')}</button>}
            </div>
          </section>
          <section className="panel p-5 sm:p-6"><h2 className="font-bold text-lg mb-2">{t('sim.saved')}</h2>
            {!data.scenarios.length && <p className="text-muted text-sm">{t('sim.nosaved')}</p>}
            <ul>{data.scenarios.map((s) => (
              <li key={s.id} className="flex items-center border-t border-line first:border-0">
                <button type="button" aria-current={s.id === draft.scenarioId || undefined} className={`flex-1 text-start py-3 font-semibold ${s.id === draft.scenarioId ? 'text-link' : ''}`} onClick={() => { setTouched(true); app.openScenario(s); setExtras(extras.filter((x) => x !== s.id)); }}><Say v={s.name} /></button>
                <button type="button" className="btn btn-bad !px-2.5" aria-label={t('btn.delete')} onClick={() => { update((d) => ({ ...d, scenarios: without(d.scenarios, s.id) }), t('toast.deleted')); setExtras(extras.filter((x) => x !== s.id)); if (s.id === draft.scenarioId) setDraft({ ...draft, scenarioId: null, dirty: true }); }}><Trash2 size={16} /></button>
              </li>))}</ul>
          </section>
          {others.length > 0 && <section className="panel p-5 sm:p-6"><h2 className="font-bold text-lg">{t('sim.alsoon')}</h2><p className="text-muted text-sm mb-2">{t('sim.alsoon.d')}</p>
            {others.map((s) => <label key={s.id} className="flex items-center gap-3 py-2 text-[15px]"><input type="checkbox" className="size-5 accent-[var(--primary)]" checked={extras.includes(s.id)} onChange={(e) => setExtras(e.target.checked ? [...extras, s.id] : extras.filter((x) => x !== s.id))} /><Say v={s.name} /></label>)}</section>}
        </div>
        <div className="order-1 xl:order-2 min-w-0">
          {valid ? <ResultPanel decision={draft.decision} others={on.map((s) => s.decision)} name={draft.name} onCompare={(a) => compare({ type: 'custom', name: altName(a), decisions: a.decisions })} />
            : <div className="panel p-10 text-center"><p className="font-bold text-lg">{t('sim.fix')}</p><p className="text-muted mt-1">{t('sim.invalid')}</p></div>}
          {valid && <button type="button" className="btn btn-line mt-5" onClick={() => compare({ type: 'none' })}><GitCompareArrows size={17} aria-hidden />{t('sim.compare')}</button>}
        </div>
      </div>
      {naming !== null && <Dialog title={t('sim.save')} onClose={() => setNaming(null)}>
        <form onSubmit={(e) => { e.preventDefault(); if (naming.trim()) saveNew(naming.trim()); }}><Field label={t('sim.name')} error={naming.trim() ? undefined : t('err.required')}><input className="input" autoFocus value={naming} maxLength={80} onChange={(e) => setNaming(e.target.value)} /></Field>
          <div className="flex justify-end gap-2 mt-6"><button type="button" className="btn btn-line" onClick={() => setNaming(null)}>{t('btn.cancel')}</button><button className="btn btn-main">{t('btn.save')}</button></div></form></Dialog>}
    </>
  );
}
