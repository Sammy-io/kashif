import { useState } from 'react';
import { useT } from '../lib.js';
import { Choices, Rows } from '../ui.jsx';

export function Calendar({ model }) {
  const t = useT();
  const low = model.base.lowestDay;
  const [date, setDate] = useState(low.date);
  const month = date.slice(0, 7);
  const days = model.base.dailyBalances.filter((d) => d.date.startsWith(month));
  const blanks = new Date(`${month}-01T00:00:00Z`).getUTCDay();
  const flows = (d) => model.payments.filter((p) => p.date === d);
  const day = days.find((d) => d.date === date);
  const weekdays = t.language === 'ar' ? ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return (
    <div className="stack">
      <Choices label={t('Month', 'الشهر')} value={month} onChange={(m) => setDate(low.date.startsWith(m) ? low.date : `${m}-01`)} options={model.months.map((m) => [m, t.month(m)])} />
      <div className="split is-wide-first">
        <div className="calendar">
          {weekdays.map((w) => <small key={w}>{w}</small>)}
          {Array.from({ length: blanks }, (_, i) => <span key={`b${i}`} />)}
          {days.map((d) => (
            <button key={d.date} type="button" aria-pressed={d.date === date} aria-label={`${t.date(d.date)} · ${t.jod(d.balance)}`}
              className={d.date === low.date || d.balance < model.limit ? 'is-critical' : undefined} onClick={() => setDate(d.date)}>
              <b>{Number(d.date.slice(8))}</b>
              {d.date === low.date && <em>{t('Lowest', 'الأدنى')}</em>}
              {flows(d.date).filter((p) => p.amount >= 500_000).map((p, i) => <em key={i}>{p.description} {t.num(p.amount)}</em>)}
              <small>{t.num(d.balance)}</small>
            </button>
          ))}
        </div>
        <aside>
          <h2>{t.date(date)}</h2>
          <p className="quiet">{t('Projected balance, end of day', 'الرصيد المتوقع في نهاية اليوم')}</p>
          <p className="big">{t.jod(day.balance)}</p>
          <Rows empty={t('Nothing expected on this day.', 'لا دفعات متوقعة هذا اليوم.')}
            items={flows(date).map((p, i) => ({ key: i, title: p.description, detail: t('Expected, not guaranteed', 'متوقع وغير مضمون'), value: t.signed(p.direction === 'in' ? p.amount : -p.amount) }))} />
        </aside>
      </div>
    </div>
  );
}
