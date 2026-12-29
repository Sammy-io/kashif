import { useState } from 'react';
import { readRecords } from '../../history/records-file.js';
import { useLanguage, useWords } from '../../language/language-context.jsx';
import { fillWords, monthName } from './forecast-labels.js';
import { historyWords } from './history-words.js';

const LARGEST_FILE = 2_000_000;

/** Lets the owner swap our guesses for the shop's own records. */
export function PastSales({ business, history, learned, saved, onChange }) {
  const words = useWords(historyWords);
  const { language } = useLanguage();
  const [problems, setProblems] = useState([]);

  async function readFile(event) {
    const [file] = event.target.files;
    event.target.value = ''; // Choosing the same corrected file again must still count as a change.
    if (!file) return;
    if (file.size > LARGEST_FILE) { setProblems([{ row: 1, code: 'too-big' }]); return; }
    try {
      const { sales, checks, problems: found } = readRecords(await file.text());
      setProblems(found);
      if (!found.length) onChange({ sales, checks });
    } catch (error) {
      console.error(error);
      setProblems([{ row: 1, code: 'unreadable' }]);
    }
  }

  return <>
    {!learned && <p>{words.hint}</p>}
    <p className="insights-note">{words.format}</p>
    <div className="insights-settings">
      <label>{words.choose}<input type="file" accept=".csv,.txt,text/csv,text/plain" onChange={readFile} /></label>
    </div>
    {problems.map(({ row, code }) => <p key={`${row}-${code}`} role="alert" className="insights-problem">{fillWords(words[`problem-${code}`], { row })}</p>)}
    {history && !learned && <p>{fillWords(words.tooOld, { month: monthName(business.firstMonth, language) })}</p>}
    {learned && <>
      <p>{fillWords(words.using, { days: learned.daysUsed, checks: learned.checksUsed })} {words[learned.confidence]}</p>
      {learned.overdue.length > 0 && <p>{fillWords(words.overdue, { count: learned.overdue.length })}</p>}
    </>}
    {history && !saved && <p role="alert">{words.notSaved}</p>}
    {history && <button type="button" className="notice-action" onClick={() => { setProblems([]); onChange(null); }}>{words.remove}</button>}
  </>;
}
