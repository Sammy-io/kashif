import { useWords } from '../../language/language-context.jsx';
import { tryDecisionWords } from './try-decision-words.js';

export function TryDecision() {
  const words = useWords(tryDecisionWords);

  return <h1>{words.heading}</h1>;
}
