import { useEffect, useState } from 'react';
import { useWords } from './language/language-context.jsx';
import { Compare } from './screens/compare/compare.jsx';
import { MyMoney } from './screens/my-money/my-money.jsx';
import { TryDecision } from './screens/try-decision/try-decision.jsx';
import { TopBar } from './top-bar/top-bar.jsx';
import { sharedWords } from './words/shared-words.js';

const screens = {
  'my-money': MyMoney,
  'try-decision': TryDecision,
  compare: Compare,
};

// An empty or mistyped address opens the first screen instead of a blank page.
function readScreenId() {
  const id = window.location.hash.replace('#/', '');
  return Object.hasOwn(screens, id) ? id : 'my-money';
}

export function App() {
  const words = useWords(sharedWords);
  const [screenId, setScreenId] = useState(readScreenId);

  // The address decides the screen, so the phone's back button and a refresh both work.
  useEffect(() => {
    const showScreen = () => setScreenId(readScreenId());
    window.addEventListener('hashchange', showScreen);
    return () => window.removeEventListener('hashchange', showScreen);
  }, []);

  useEffect(() => {
    document.title = words.appName;
  }, [words.appName]);

  const Screen = screens[screenId];

  return (
    <>
      <TopBar currentScreenId={screenId} />
      <main className="page">
        <Screen />
      </main>
    </>
  );
}
