import { useWords } from '../../language/language-context.jsx';
import { myMoneyWords } from './my-money-words.js';

export function MyMoney() {
  const words = useWords(myMoneyWords);

  return <h1>{words.heading}</h1>;
}
