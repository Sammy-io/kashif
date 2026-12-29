import { useEffect, useState } from 'react';
import { useWords } from './language/language-context.jsx';
import { Compare } from './screens/compare/compare.jsx';
import { MyMoney } from './screens/my-money/my-money.jsx';
import { TryDecision } from './screens/try-decision/try-decision.jsx';
import { clearBusiness, loadBusiness, saveBusiness } from './storage/business-storage.js';
import { createEmptyBusiness } from './storage/empty-business.js';
import { TopBar } from './top-bar/top-bar.jsx';
import { sharedWords } from './words/shared-words.js';

const screens = {
  'my-money': MyMoney,
  'try-decision': TryDecision,
  compare: Compare,
};

// An empty or mistyped address opens the first screen instead of a blank page.
function readScreenId(hash) {
  const id = hash.replace('#/', '').split('?')[0];
  return Object.hasOwn(screens, id) ? id : 'my-money';
}

export function App() {
  const words = useWords(sharedWords);
  const [route, setRoute] = useState(() => window.location.hash);
  const screenId = readScreenId(route);
  const [comparisonDraft, setComparisonDraft] = useState(null);

  // Kept here, above the screens, because all three screens need the same numbers.
  const [saved, setSaved] = useState(loadBusiness);

  const changeBusiness = (business) => {
    setSaved({ business, status: saveBusiness(business) ? 'ready' : 'blocked' });
  };

  const startAgain = () => {
    setSaved({ business: createEmptyBusiness(), status: clearBusiness() ? 'ready' : 'blocked' });
  };

  // The address decides the screen, so the phone's back button and a refresh both work.
  useEffect(() => {
    const showScreen = () => {
      const next = readScreenId(window.location.hash);
      if (next !== 'compare') setComparisonDraft(null);
      setRoute(window.location.hash);
    };
    window.addEventListener('hashchange', showScreen);
    return () => window.removeEventListener('hashchange', showScreen);
  }, []);

  useEffect(() => {
    document.title = words.appName;
  }, [words.appName]);

  const Screen = screens[screenId];
  const comparisonKind = new URLSearchParams(route.split('?')[1] ?? '').get('plan');

  function openComparison(draft, kind) {
    setComparisonDraft(draft);
    window.location.hash = '#/compare?plan=' + encodeURIComponent(kind);
  }

  return (
    <>
      <TopBar currentScreenId={screenId} />
      <main className="page">
        <Screen
          business={saved.business}
          storageStatus={saved.status}
          onBusinessChange={changeBusiness}
          onStartAgain={startAgain}
          onCompare={openComparison}
          comparisonDraft={comparisonDraft}
          comparisonKind={comparisonKind}
        />
      </main>
    </>
  );
}


