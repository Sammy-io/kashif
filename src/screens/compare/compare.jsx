import { useWords } from '../../language/language-context.jsx';
import { compareWords } from './compare-words.js';

export function Compare() {
  const words = useWords(compareWords);

  return <h1>{words.heading}</h1>;
}
