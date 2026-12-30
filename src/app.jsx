import { useEffect, useMemo, useState } from 'react';
import { useLanguage, useWords } from './language/language-context.jsx';
import { Compare } from './screens/compare/compare.jsx';
import { MyMoney } from './screens/my-money/my-money.jsx';
import { TryDecision } from './screens/try-decision/try-decision.jsx';
import { canForecast } from './screens/try-decision/forecast-input.js';
import { ScreenLoading, StorageRecovery, StorageWarning } from './screens/screen-states.jsx';
import { clearBusiness, loadBusiness, saveBusiness } from './storage/business-storage.js';
import { clearDecisionDraft, loadDecisionDraft, saveDecisionDraft } from './storage/decision-storage.js';
import { clearHistory } from './storage/history-storage.js';
import { createEmptyBusiness, hasNumbers } from './storage/empty-business.js';
import { createAmmanBakery, isUntouchedDemo } from './demo/amman-bakery.js';
import { adaptDecisionDefaults, createDecisionDraft } from './screens/try-decision/decision-draft.js';
import { SideNav, TopBar } from './shell/app-shell.jsx';
import { sharedWords } from './words/shared-words.js';
import { buildModel, useStored, useT } from './design/lib.js';
import { Dashboard, GettingStarted } from './design/pages/dashboard.jsx';
import { ChooseDecision, Comparison, DecisionLab } from './design/pages/decide.jsx';
import { CashFlow } from './design/pages/cashflow.jsx';
import { Balances, Finances, FinanceTabs, Recurring, Transactions } from './design/pages/finances.jsx';
import { Cheques } from './design/pages/cheques.jsx';
import { Calendar } from './design/pages/calendar.jsx';
import { TransactionImport } from './design/pages/import.jsx';
import { AnalysisHub, Recommendations, Return, Risk, Stress } from './design/pages/analysis.jsx';
import { Sales } from './design/pages/sales.jsx';
import { Settings } from './design/pages/settings.jsx';
import { More } from './design/pages/more.jsx';
import { Auth, Landing, Legal } from './design/pages/public.jsx';
import { Onboarding } from './design/pages/onboarding.jsx';
import { PageHead } from './design/ui.jsx';

const appScreens = ['today', 'finances', 'cash-flow', 'decide', 'compare', 'sales', 'risk', 'stress', 'return', 'recommendations', 'analysis', 'settings', 'more', 'my-money', 'try-decision'];
const authScreens = ['sign-in', 'sign-up', 'verify-email', 'forgot-password', 'reset-password'];
const legalScreens = ['privacy', 'terms', 'contact'];

// "#/finances/cheques?add" is the screen, the part inside it, and what was asked of it.
function readRoute(hash) {
  const [path, query = ''] = hash.replace(/^#\/?/, '').split('?');
  const [id = '', part = ''] = path.split('/');
  return { id, part, query: new URLSearchParams(query) };
}

export function App() {
  const words = useWords(sharedWords);
  const { language } = useLanguage();
  const t = useT();
  const [hash, setHash] = useState(() => window.location.hash);
  const route = readRoute(hash);
  const [saved, setSaved] = useState(null);
  const [decisionState, setDecisionState] = useState(null);
  const [chequeStatus, setChequeStatus] = useStored('kashif-cheque-status', {});

  const isPublic = route.id === '' || authScreens.includes(route.id) || legalScreens.includes(route.id);
  const screenId = appScreens.includes(route.id) ? route.id : 'today';

  // Load once when the app opens, with a real loading frame and no artificial delay.
  useEffect(() => {
    const loaded = loadBusiness();
    setSaved(loaded);
    setDecisionState(loadDecisionDraft(loaded.business, language));
  }, []);

  const changeBusiness = business => {
    setSaved({ business, status: saveBusiness(business) ? 'ready' : 'blocked' });
    if (decisionState.status !== 'unreadable') {
      const draft = adaptDecisionDefaults(decisionState.draft, saved.business, business);
      if (draft !== decisionState.draft) changeDecision(draft);
    }
  };

  const changeDecision = draft => {
    setDecisionState({ draft, status: saveDecisionDraft(draft) ? 'ready' : 'blocked' });
  };

  // Replacing the business is explicit. Old hypothetical purchases and checks belong to the old records.
  const loadDemo = () => {
    const business = createAmmanBakery(language);
    clearHistory(); // Another shop's past sales must not shape this one.
    setChequeStatus({});
    setSaved({ business, status: saveBusiness(business) ? 'ready' : 'blocked' });
    changeDecision(createDecisionDraft(business, language));
    if (screenId === 'compare') window.location.hash = '#/try-decision';
  };

  const startAgain = () => {
    const business = createEmptyBusiness();
    const businessCleared = clearBusiness();
    const decisionsCleared = clearDecisionDraft();
    clearHistory();
    setChequeStatus({});
    setSaved({ business, status: businessCleared ? 'ready' : 'blocked' });
    setDecisionState({ draft: createDecisionDraft(business, language), status: decisionsCleared ? 'ready' : 'blocked' });
    window.location.hash = '#/my-money';
  };

  // "Try the demo" fills in the example only when there is nothing of the owner's to replace.
  useEffect(() => {
    if (route.query.has('demo') && saved?.status === 'ready' && decisionState && !hasNumbers(saved.business)) loadDemo();
  }, [hash, saved, decisionState]);

  useEffect(() => {
    const showScreen = () => setHash(window.location.hash);
    window.addEventListener('hashchange', showScreen);
    return () => window.removeEventListener('hashchange', showScreen);
  }, []);

  useEffect(() => { window.scrollTo(0, 0); }, [route.id, route.part]);

  useEffect(() => { document.title = words.appName; }, [words.appName]);

  const model = useMemo(() => {
    if (!saved || !canForecast(saved.business)) return null;
    try {
      const bounced = Object.keys(chequeStatus).filter((id) => chequeStatus[id] === 'bounced');
      return buildModel(saved.business, language, bounced);
    } catch (error) {
      console.error(error);
      return null;
    }
  }, [saved, language, chequeStatus]);

  if (route.id === '') return <Landing />;
  if (authScreens.includes(route.id)) {
    return <Auth key={hash} page={route.id} expired={['expired', 'sent', 'done'].some((key) => route.query.has(key))} />;
  }
  if (isPublic) return <Legal page={route.id} />;
  if (route.id === 'onboarding' && saved && decisionState) return <Onboarding business={saved.business} onBusinessChange={changeBusiness} onLoadDemo={loadDemo} />;

  const comparisonKind = route.query.get('plan');
  const openComparison = (_draft, kind) => {
    window.location.hash = '#/compare?plan=' + encodeURIComponent(kind);
  };

  // The screens that edit the forecast inputs, and the report built from the decision workspace.
  const workspace = { 'my-money': MyMoney, 'try-decision': TryDecision, ...(comparisonKind && { compare: Compare }) };

  const screen = () => {
    const Workspace = workspace[screenId];
    if (Workspace) {
      return <Workspace business={saved.business} storageStatus={saved.status}
        onBusinessChange={changeBusiness} onLoadDemo={loadDemo} onStartAgain={startAgain}
        decisionState={decisionState} onDecisionChange={changeDecision}
        onCompare={openComparison} comparisonKind={comparisonKind} />;
    }
    const data = { business: saved.business, onBusinessChange: changeBusiness };
    if (screenId === 'settings') {
      return <Settings {...data} section={route.part || undefined} model={model} onStartAgain={startAgain} onLoadDemo={loadDemo} />;
    }
    if (screenId === 'sales') return <Sales />;
    if (screenId === 'more') return <More model={model} />;
    if (screenId === 'finances' && route.part === 'import') return <TransactionImport example={model?.sample} />;
    if (!model) return <GettingStarted business={saved.business} onLoadDemo={loadDemo} />;
    if (screenId === 'finances') {
      if (route.part === 'transactions') return <Transactions key={hash} example={model.sample} addNow={route.query.has('add')} />;
      if (route.part === 'recurring') return <Recurring model={model} saved={saved.business} onBusinessChange={changeBusiness} />;
      if (route.part === 'cheques') return <Cheques model={model} saved={saved.business} onBusinessChange={changeBusiness} status={chequeStatus} setStatus={setChequeStatus} />;
      if (route.part === 'balances') return <Balances model={model} sample={route.query.has('sample')} />;
      if (route.part === 'calendar') {
        return <div className="stack">
          <PageHead title={t('Financial calendar', 'التقويم المالي')} note={t('What is due, and what you will have, day by day.', 'ما يستحق وما سيبقى لديك يوماً بيوم.')} />
          <FinanceTabs current="calendar" />
          <Calendar model={model} />
        </div>;
      }
      return <Finances model={model} />;
    }
    if (screenId === 'cash-flow') return <CashFlow model={model} />;
    if (screenId === 'decide') {
      return ['equipment', 'hiring', 'cheque'].includes(route.part)
        ? <DecisionLab key={route.part} kind={route.part} view={route.query.get('view')} model={model} />
        : <ChooseDecision model={model} />;
    }
    if (screenId === 'compare') return <Comparison key={hash} subject={route.query.get('s')} model={model} />;
    if (screenId === 'analysis') return <AnalysisHub model={model} />;
    if (screenId === 'recommendations') return <Recommendations model={model} />;
    if (screenId === 'stress') return <Stress model={model} />;
    if (screenId === 'return') return <Return model={model} />;
    if (screenId === 'risk') return <Risk model={model} />;
    return <Dashboard model={model} />;
  };

  return <>
    <SideNav currentScreenId={screenId} />
    <TopBar currentScreenId={screenId} isExample={saved?.status !== 'unreadable' && Boolean(saved) && isUntouchedDemo(saved.business)} />
    <main className="page">
      {!saved || !decisionState ? <ScreenLoading screenId={screenId} /> :
        saved.status === 'unreadable' ? <StorageRecovery screenId={screenId} onStartAgain={startAgain} onLoadDemo={loadDemo} /> :
          <>
            <StorageWarning businessStatus={saved.status} decisionStatus={decisionState.status} />
            {screen()}
          </>}
    </main>
  </>;
}
