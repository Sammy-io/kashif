import { useState } from 'react';
import { Chart } from '../chart.jsx';
import { monthRows, useT } from '../lib.js';
import { Choices, Dialog, Disclosure, Metrics, PageHead, Rows, Table } from '../ui.jsx';

export function CashFlow({ model }) {
  const t = useT();
  const [mode, setMode] = useState('monthly');
  const [month, setMonth] = useState(null);
  const [event, setEvent] = useState(null);
  const low = model.base.lowestDay;
  const chosen = month ?? low.date.slice(0, 7);
  const days = model.base.dailyBalances.filter((d) => d.date.startsWith(chosen));
  const flows = (date) => model.payments.filter((p) => p.date === date);
  const critical = model.payments.filter((p) => p.amount >= 1_000_000).slice(0, 2);

  return (
    <div className="stack">
      <PageHead title={t('Cash flow forecast', 'توقع التدفق النقدي')} note={t(`${t.date(model.dates[0])} to ${t.date(model.dates.at(-1))}.`, `من ${t.date(model.dates[0])} إلى ${t.date(model.dates.at(-1))}.`)}>
        <Choices kind="segmented" label={t('View', 'العرض')} value={mode} onChange={setMode} options={[['monthly', t('Monthly', 'شهري')], ['daily', t('Daily', 'يومي')]]} />
      </PageHead>
      <Metrics big items={[
        [t('Starting balance', 'الرصيد الافتتاحي'), t.jod(model.opening), t.date(model.dates[0])],
        [t('Minimum projected', 'أدنى رصيد متوقع'), t.jod(low.balance), t.date(low.date), low.balance < model.limit ? 'risk' : null],
        [t('Ending balance', 'الرصيد الختامي'), t.jod(model.base.closing), t.date(model.dates.at(-1))],
        [t('Safety threshold', 'حد الأمان'), t.jod(model.limit), t('Set by you', 'حددته أنت')],
      ]} />
      <Chart limit={model.limit} height={240} series={[{ name: t('Your forecast', 'توقعك الحالي'), days: model.base.dailyBalances, tone: 'main' }]} />
      <div className="split is-wide-first">
        {mode === 'monthly' ? (
          <section>
            <Table caption={t('Monthly breakdown (JOD)', 'التفصيل الشهري (دينار)')}
              columns={[[t('Month', 'الشهر'), 'name'], [t('Incoming', 'الوارد'), 'in'], [t('Outgoing', 'الصادر'), 'out'], [t('Lowest', 'الأدنى'), 'low'], [t('End balance', 'رصيد النهاية'), 'end', 'is-end']]}
              onRow={(row) => { setMonth(row.key); setMode('daily'); }}
              rows={monthRows(model).map((r) => ({ key: r.month, name: t.month(r.month), in: t.num(r.incoming), out: t.num(r.outgoing), low: t.num(r.lowest), end: <b>{t.num(r.end)}</b> }))} />
          </section>
        ) : (
          <section>
            <Choices label={t('Month', 'الشهر')} value={chosen} onChange={setMonth} options={model.months.map((m) => [m, t.month(m)])} />
            <Table columns={[[t('Date', 'التاريخ'), 'date'], [t('Payments', 'الدفعات'), 'what'], [t('Projected balance', 'الرصيد المتوقع'), 'balance', 'is-end']]}
              rows={days.map((d) => ({
                key: d.date,
                date: d.date === low.date ? <b className="is-risk">{t.day(d.date)} · {t('lowest', 'الأدنى')}</b> : t.day(d.date),
                what: <span className="tags">{flows(d.date).map((p, i) => <button key={i} type="button" onClick={() => setEvent(p)}>{p.description} {t.num(p.direction === 'in' ? p.amount : -p.amount)}</button>)}</span>,
                balance: t.num(d.balance),
              }))} />
          </section>
        )}
        <Rows title={t('Critical dates', 'تواريخ مهمة')} items={[
          ...critical.map((p, i) => ({ key: i, title: p.description, detail: `${t.day(p.date)} · ${t('tap for detail', 'اضغط للتفاصيل')}`, value: t.signed(p.direction === 'in' ? p.amount : -p.amount), onClick: () => setEvent(p) })),
          { key: 'low', title: t('Lowest balance', 'أدنى رصيد'), detail: t.day(low.date), value: t.num(low.balance) },
        ]} />
      </div>
      <Disclosure title={t('Forecast assumptions', 'افتراضات التوقعات')}>
        <p>{t('Recurring items repeat every day or month as you entered them. Cheques land on their due date. Nothing else is assumed, and expected money is not guaranteed.', 'تتكرر البنود يومياً أو شهرياً كما أدخلتها، وتُحتسب الشيكات في تاريخ استحقاقها. لا توجد افتراضات أخرى، والمبالغ المتوقعة غير مضمونة.')}</p>
      </Disclosure>
      {event && (
        <Dialog title={event.description} onClose={() => setEvent(null)}>
          <p>{event.direction === 'in' ? t('Money in', 'دفعة واردة') : t('Outgoing payment', 'دفعة صادرة')}</p>
          <p className="big">{t.signed(event.direction === 'in' ? event.amount : -event.amount)}</p>
          <p className="quiet">{t(`Due ${t.date(event.date)}`, `تستحق ${t.date(event.date)}`)}</p>
        </Dialog>
      )}
    </div>
  );
}
