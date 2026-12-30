import { useEffect, useState } from 'react';
import { useLanguage, useWords } from './language/language-context.jsx';
import { Compare } from './screens/compare/compare.jsx';
import { MyMoney } from './screens/my-money/my-money.jsx';
import { TryDecision } from './screens/try-decision/try-decision.jsx';
import { ScreenLoading, StorageRecovery, StorageWarning } from './screens/screen-states.jsx';
import { clearBusiness, loadBusiness, saveBusiness } from './storage/business-storage.js';
import { clearDecisionDraft, loadDecisionDraft, saveDecisionDraft } from './storage/decision-storage.js';
import { clearHistory } from './storage/history-storage.js';
import { createEmptyBusiness } from './storage/empty-business.js';
import { createAmmanBakery } from './demo/amman-bakery.js';
import { adaptDecisionDefaults, createDecisionDraft } from './screens/try-decision/decision-draft.js';
import { SideNav, TopBar } from './shell/app-shell.jsx';
import { Today } from './screens/today/today.jsx';
import { Settings } from './screens/settings/settings.jsx';
import { isUntouchedDemo } from './demo/amman-bakery.js';
import { sharedWords } from './words/shared-words.js';

const screens = { today: Today, settings: Settings, 'my-money': MyMoney, 'try-decision': TryDecision, compare: Compare };

function readScreenId(hash) {
  const id = hash.replace('#/', '').split('?')[0];
  return Object.hasOwn(screens, id) ? id : 'today';
}

export function App() {
  const words = useWords(sharedWords);
  const { language } = useLanguage();
  const [route, setRoute] = useState(() => window.location.hash);
  const screenId = readScreenId(route);
  const [saved, setSaved] = useState(null);
  const [decisionState, setDecisionState] = useState(null);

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
    setSaved({ business, status: saveBusiness(business) ? 'ready' : 'blocked' });
    changeDecision(createDecisionDraft(business, language));
    if (screenId === 'compare') window.location.hash = '#/try-decision';
  };

  const startAgain = () => {
    const business = createEmptyBusiness();
    const businessCleared = clearBusiness();
    const decisionsCleared = clearDecisionDraft();
    clearHistory();
    setSaved({ business, status: businessCleared ? 'ready' : 'blocked' });
    setDecisionState({ draft: createDecisionDraft(business, language), status: decisionsCleared ? 'ready' : 'blocked' });
    window.location.hash = '#/my-money';
  };

  useEffect(() => {
    const showScreen = () => setRoute(window.location.hash);
    window.addEventListener('hashchange', showScreen);
    return () => window.removeEventListener('hashchange', showScreen);
  }, []);

  useEffect(() => { document.title = words.appName; }, [words.appName]);

  const Screen = screens[screenId];
  const comparisonKind = new URLSearchParams(route.split('?')[1] ?? '').get('plan');
  const openComparison = (_draft, kind) => {
    window.location.hash = '#/compare?plan=' + encodeURIComponent(kind);
  };

  return <>
    <SideNav currentScreenId={screenId} />
    <TopBar currentScreenId={screenId} isExample={saved?.status !== 'unreadable' && Boolean(saved) && isUntouchedDemo(saved.business)} />
    <main className="page">
      {!saved || !decisionState ? <ScreenLoading screenId={screenId} /> :
        saved.status === 'unreadable' ? <StorageRecovery screenId={screenId} onStartAgain={startAgain} onLoadDemo={loadDemo} /> :
          <>
            <StorageWarning businessStatus={saved.status} decisionStatus={decisionState.status} />
            <Screen business={saved.business} storageStatus={saved.status}
              onBusinessChange={changeBusiness} onLoadDemo={loadDemo} onStartAgain={startAgain}
              decisionState={decisionState} onDecisionChange={changeDecision}
              onCompare={openComparison} comparisonKind={comparisonKind} />
          </>}
    </main>
  </>;
}



