import { useEffect, useRef, useState } from 'react';

const TYPING_PAUSE_MS = 300;
const START = { status: 'working', answer: null, ranges: null, insights: {}, problems: [] };

/**
 * Asks the worker for a new answer whenever the request changes. Old answers are ignored.
 * request: { business, options, purchase, riskLimit, evidence?, insights? } or null for "nothing to ask".
 * insights: { chosen, profile?, growth?, hardLimits?, weights? } switches on the full analysis, part by part.
 * Returns { status: 'working' | 'ready' | 'failed', answer, ranges, insights, problems }.
 */
export function useFutures(request) {
  const [state, setState] = useState(START);
  const worker = useRef(null);
  const latest = useRef(0);
  const key = JSON.stringify(request);

  useEffect(() => {
    worker.current = new Worker(new URL('./futures-worker.js', import.meta.url), { type: 'module' });
    worker.current.onmessage = ({ data }) => {
      if (data.id !== latest.current) return;
      if (data.type === 'error') setState({ ...START, status: 'failed', problems: data.problems });
      else if (data.type === 'ranges') setState(previous => ({ ...previous, ranges: data.ranges }));
      else if (data.type === 'insight') setState(previous => ({ ...previous, insights: { ...previous.insights, [data.part]: data.result } }));
      else if (data.type === 'insights-done') setState(previous => ({ ...previous, insights: { ...previous.insights, done: true } }));
      else setState({ ...START, status: 'ready', answer: data });
    };
    return () => worker.current.terminate();
  }, []);

  useEffect(() => {
    const id = ++latest.current;
    const next = JSON.parse(key);
    if (!next) { setState(START); return undefined; }
    setState(previous => ({ ...previous, status: 'working' }));
    const timer = setTimeout(() => worker.current.postMessage({ ...next, id, type: 'all' }), TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [key]);

  return state;
}
