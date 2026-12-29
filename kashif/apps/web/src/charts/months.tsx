import { formatMonth, formatNumber, riskOf, type ForecastResult } from '@kashif/core';
import { useApp } from '../lib/store';
import { Money, RiskBadge } from '../ui/basics';

/** One column per month: money in, money out, how it ends and its worst day. */
export function MonthColumns({ result }: { result: ForecastResult }) {
  const { t, lang } = useApp();
  const top = Math.max(...result.months.map((m) => Math.max(m.in, m.out)), 1);
  return (
    <>
      <div className="flex gap-5 text-[13px] text-muted mb-3">
        <span className="inline-flex items-center gap-2"><i className="size-3 rounded-sm bg-[var(--series-a)]" />{t('m.in')}</span>
        <span className="inline-flex items-center gap-2"><i className="size-3 rounded-sm bg-[var(--series-base)]" />{t('m.out')}</span>
        <span className="ms-auto">{t('m.unit')}</span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-x-4 gap-y-6">
        {result.months.map((m) => {
          const risk = riskOf(m.low, result.safety);
          return (
            <div key={m.key} className="min-w-0">
              <div className="h-24 flex items-end gap-0.5 border-b border-line" aria-hidden>
                <div className="flex-1 rounded-t bg-[var(--series-a)]" style={{ height: `${(m.in / top) * 100}%` }} />
                <div className="flex-1 rounded-t bg-[var(--series-base)]" style={{ height: `${(m.out / top) * 100}%` }} />
              </div>
              <p className="font-semibold mt-2">{formatMonth(m.key, lang, true)}</p>
              <dl className="text-[13px] mt-1 grid grid-cols-[1fr_auto] gap-x-2">
                <dt className="text-muted">{t('m.s.in')}</dt><dd><span className="num">{formatNumber(m.in, 0)}</span></dd>
                <dt className="text-muted">{t('m.s.out')}</dt><dd><span className="num">{formatNumber(m.out, 0)}</span></dd>
                <dt className="text-muted">{t('m.s.close')}</dt><dd className="font-semibold"><span className="num">{formatNumber(m.close, 0)}</span></dd>
                <dt className="text-muted">{t('m.s.low')}</dt><dd className={risk === 'safe' ? '' : risk === 'watch' ? 'text-warn font-semibold' : 'text-bad font-semibold'}><span className="num">{formatNumber(m.low, 0)}</span></dd>
              </dl>
              <div className="mt-2"><RiskBadge risk={risk} /></div>
            </div>
          );
        })}
      </div>
    </>
  );
}

export function MonthTable({ results, names }: { results: ForecastResult[]; names: string[] }) {
  const { t, lang } = useApp();
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead><tr><th className="th">{t('m.month')}</th>
          {results.map((_, i) => [<th key={`c${i}`} className="th">{names.length > 1 ? `${names[i]}: ` : ''}{t('m.close')}</th>, <th key={`l${i}`} className="th">{t('m.lowest')}</th>])}
        </tr></thead>
        <tbody>
          {results[0]!.months.map((m, row) => (
            <tr key={m.key}><th scope="row" className="td text-start font-semibold whitespace-nowrap">{formatMonth(m.key, lang)}</th>
              {results.map((r, i) => { const x = r.months[row]!; return [<td key={`c${i}`} className="td"><Money v={x.close} d={0} /></td>, <td key={`l${i}`} className={`td ${x.low < r.safety ? 'text-bad font-semibold' : ''}`}><Money v={x.low} d={0} /></td>]; })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
