import { useState } from 'react';
import { Chart } from '../chart.jsx';
import { bounceChanges, FILS, useStored, useT, withChanges } from '../lib.js';
import { Arrow, Choices, Dialog, Drawer, Empty, Field, Metrics, PageHead, Pill, Rows, Table, useToast } from '../ui.jsx';
import { parseDinars } from '../../money/money.js';
import { FinanceTabs } from './finances.jsx';
import { Calendar } from './calendar.jsx';

const DEMO_TODAY = '2027-01-01';

export function Cheques({ model, saved, onBusinessChange, status, setStatus }) {
  const t = useT();
  const [filter, setFilter] = useState('open');
  const [view, setView] = useState('list');
  const [open, setOpen] = useState(null);
  const [adding, setAdding] = useState(null);
  const [asking, setAsking] = useState(null);
  const [simulation, setSimulation] = useState(null);
  // The example lets you look past a due date without waiting for it.
  const [viewing, setAsOf] = useStored('kashif-as-of', DEMO_TODAY);
  const asOf = model.sample ? viewing : new Date().toISOString().slice(0, 10);
  const [toast, say] = useToast();

  const cheques = [...model.all.checks].sort((a, b) => a.date.localeCompare(b.date));
  const stateOf = (c) => status[c.id] ?? 'pending';
  const openOnes = cheques.filter((c) => stateOf(c) === 'pending');
  const sum = (list) => list.reduce((total, c) => total + c.amount, 0);
  const count = (state) => cheques.filter((c) => stateOf(c) === state).length;
  const shown = cheques.filter((c) => ({ open: stateOf(c) === 'pending', in: stateOf(c) === 'pending' && c.direction === 'in', out: stateOf(c) === 'pending' && c.direction === 'out', cleared: stateOf(c) === 'cleared', bounced: stateOf(c) === 'bounced' })[filter]);
  const cheque = cheques.find((c) => c.id === open);
  const directionText = (c) => (c.direction === 'in' ? t('Incoming ↓', 'وارد ↓') : t('Outgoing ↑', 'صادر ↑'));
  const statePill = (c) => ({
    pending: c.date < asOf ? <Pill tone="caution">{t('Awaiting result', 'بانتظار النتيجة')}</Pill> : <Pill>{t('Pending', 'قيد الانتظار')}</Pill>,
    cleared: <Pill tone="safe">{t('Cleared', 'تم صرفه')}</Pill>,
    bounced: <Pill tone="risk">{t('Bounced', 'مرتجع')}</Pill>,
  })[stateOf(c)];

  const overdue = openOnes.filter((c) => c.date < asOf);
  const incoming = openOnes.filter((c) => c.direction === 'in');
  const outgoing = openOnes.filter((c) => c.direction === 'out');

  const mark = (state) => {
    setStatus({ ...status, [cheque.id]: state });
    setAsking(null);
    setOpen(null);
    say(state === 'cleared' ? t('Record updated · cheque cleared', 'حُدّث القيد · تم صرف الشيك') : t('Record updated · cheque bounced', 'حُدّث القيد · ارتجع الشيك'));
  };

  if (simulation) return <Simulation model={model} cheque={simulation.cheque} kind={simulation.kind} onExit={() => setSimulation(null)} />;

  return (
    <div className="stack">
      <PageHead title={t('Cheques', 'الشيكات')} note={t('Every cheque you receive or write.', 'كل شيك تستلمه أو تكتبه.')}>
        <button type="button" className="btn is-primary" onClick={() => setAdding({ direction: 'in', who: '', amount: 0, date: '' })}>{t('Add cheque', 'أضف شيكاً')} +</button>
        <button type="button" className="btn" onClick={() => setView(view === 'list' ? 'calendar' : 'list')}>{view === 'list' ? t('Calendar view', 'عرض التقويم') : t('Table view', 'عرض الجدول')}</button>
      </PageHead>
      <FinanceTabs current="cheques" />
      <Metrics big items={[
        [t('Incoming outstanding', 'وارد غير محصّل'), t.jod(sum(incoming)), t(`${incoming.length} cheques`, `${incoming.length} شيكات`)],
        [t('Outgoing outstanding', 'صادر غير مصروف'), t.jod(sum(outgoing)), t(`${outgoing.length} cheques`, `${outgoing.length} شيكات`)],
        [t('Overdue', 'متأخرة'), overdue.length, overdue.length ? t('Confirm what happened', 'أكّد ما حدث') : t('None late', 'لا متأخرات'), overdue.length ? 'risk' : null],
        [t('Bounced', 'مرتجعة'), count('bounced'), count('bounced') ? null : t('None recorded', 'لم تُسجّل')],
        [t('Cleared', 'مصروفة'), count('cleared'), null, 'safe'],
      ]} />
      {view === 'calendar' ? <Calendar model={model} /> : <>
        <Choices label={t('Filter', 'تصفية')} value={filter} onChange={setFilter} options={[['open', t('Open', 'المفتوحة')], ['in', t('Incoming', 'الواردة')], ['out', t('Outgoing', 'الصادرة')], ['cleared', t('Cleared', 'المصروفة')], ['bounced', t('Bounced', 'المرتجعة')]]} />
        {shown.length ? (
          <Table onRow={(row) => setOpen(row.key)}
            columns={[[t('Due date', 'تاريخ الاستحقاق'), 'date'], [t('Counterparty', 'الطرف الآخر'), 'who'], [t('Direction', 'الاتجاه'), 'direction'], [t('Status', 'الحالة'), 'state'], [t('Amount', 'المبلغ'), 'amount', 'is-end']]}
            rows={shown.map((c) => ({ key: c.id, date: t.day(c.date), who: c.who, direction: directionText(c), state: statePill(c), amount: <b>{t.jod(c.amount)}</b> }))} />
        ) : <Empty title={filter === 'bounced' ? t('No bounced cheques recorded', 'لا شيكات مرتجعة') : t('No cheques here yet', 'لا شيكات هنا بعد')} note={t('Add one and Kashif will watch its due date.', 'أضف شيكاً ليتابع كاشف استحقاقه.')} />}
      </>}

      {cheque && !asking && (
        <Drawer title={t('Cheque details', 'تفاصيل الشيك')} onClose={() => setOpen(null)}
          actions={<button type="button" className="btn" onClick={() => { setAdding(saved.checks.find((c) => c.id === cheque.id)); setOpen(null); }}>{t('Edit cheque', 'تعديل الشيك')}</button>}>
          <Rows items={[[t('Counterparty', 'الطرف الآخر'), cheque.who], [t('Amount', 'المبلغ'), t.jod(cheque.amount)], [t('Direction', 'الاتجاه'), directionText(cheque)], [t('Due date', 'تاريخ الاستحقاق'), t.date(cheque.date)], [t('Cheque number', 'رقم الشيك'), cheque.number || t('Not added', 'غير مضاف')], [t('Bank', 'البنك'), cheque.bank || t('Not added', 'غير مضاف')], [t('Status', 'الحالة'), statePill(cheque)]].map(([title, value]) => ({ title, value }))} />
          {stateOf(cheque) === 'pending' && (cheque.date < asOf ? (
            <div className="panel"><h3>{t('What happened?', 'ماذا حدث؟')}</h3><p className="quiet">{t('These change your actual records.', 'هذا يغيّر قيودك الفعلية.')}</p>
              <div className="actions"><button type="button" className="btn is-primary" onClick={() => setAsking('cleared')}>{t('Mark as cleared', 'تم صرفه')}</button><button type="button" className="btn" onClick={() => setAsking('bounced')}>{t('Record as bounced', 'سجّله مرتجعاً')}</button></div></div>
          ) : (
            <p className="quiet">{t('You can mark it cleared or bounced from its due date.', 'يمكنك تسجيل الصرف أو الارتجاع من تاريخ الاستحقاق.')}</p>
          ))}
          {model.sample && (asOf === DEMO_TODAY
            ? <button type="button" className="btn is-ghost" onClick={() => setAsOf('2027-01-26')}>{t('See the 26 January example', 'شاهد مثال 26 كانون الثاني')} <Arrow /></button>
            : <button type="button" className="btn is-ghost" onClick={() => setAsOf(DEMO_TODAY)}>{t('Back to 1 January', 'العودة إلى 1 كانون الثاني')}</button>)}
          {cheque.direction === 'in' && stateOf(cheque) === 'pending' && (
            <div className="what-if"><strong>{t('What if? · simulation only', 'ماذا لو؟ · محاكاة فقط')}</strong><p className="quiet">{t('Nothing is saved to your records.', 'لا يُحفظ شيء في قيودك.')}</p>
              <div className="actions"><button type="button" className="btn" onClick={() => { setSimulation({ cheque, kind: 'delay' }); setOpen(null); }}>{t('Simulate delay', 'محاكاة التأخر')}</button><button type="button" className="btn" onClick={() => { setSimulation({ cheque, kind: 'bounce' }); setOpen(null); }}>{t('Simulate bounce', 'محاكاة الارتجاع')}</button></div></div>
          )}
        </Drawer>
      )}
      {cheque && asking && (
        <Dialog title={asking === 'cleared' ? t('Mark this cheque as cleared?', 'تسجيل صرف هذا الشيك؟') : t('Record this cheque as bounced?', 'تسجيل هذا الشيك مرتجعاً؟')} onClose={() => setAsking(null)}
          actions={<><button type="button" className="btn is-primary" onClick={() => mark(asking)}>{asking === 'cleared' ? t('Mark as cleared', 'تم صرفه') : t('Record as bounced', 'سجّله مرتجعاً')}</button><button type="button" className="btn" onClick={() => setAsking(null)}>{t('Cancel', 'إلغاء')}</button></>}>
          <p>{asking === 'cleared'
            ? t(`Your actual records will show ${t.jod(cheque.amount)} from ${cheque.who} as settled.`, `ستُظهر قيودك أن ${t.jod(cheque.amount)} من ${cheque.who} قد صُرف.`)
            : t(`This changes your actual records. The ${t.jod(cheque.amount)} is removed from your expected cash.`, `هذا يغيّر قيودك الفعلية، ويُحذف مبلغ ${t.jod(cheque.amount)} من نقدك المتوقع.`)}</p>
        </Dialog>
      )}
      {adding && <ChequeForm cheque={adding} model={model} onClose={() => setAdding(null)}
        onSave={(next) => { onBusinessChange({ ...saved, checks: next.id ? saved.checks.map((c) => (c.id === next.id ? next : c)) : [...saved.checks, { ...next, id: crypto.randomUUID() }] }); setAdding(null); say(t('Cheque saved', 'حُفظ الشيك')); }} />}
      {toast}
    </div>
  );
}

function ChequeForm({ cheque, model, onSave, onClose }) {
  const t = useT();
  const [direction, setDirection] = useState(cheque.direction);
  const [who, setWho] = useState(cheque.who);
  const [value, setValue] = useState(cheque.amount ? String(cheque.amount / FILS) : '');
  const [date, setDate] = useState(cheque.date);
  const [number, setNumber] = useState(cheque.number ?? '');
  const [bank, setBank] = useState(cheque.bank ?? '');
  const [tried, setTried] = useState(false);
  const fils = parseDinars(value).fils;
  const save = () => {
    setTried(true);
    if (!who.trim() || !fils || !date) return;
    const { demoName, number: _number, bank: _bank, ...rest } = cheque;
    onSave({ ...rest, ...(who === cheque.who && demoName ? { demoName } : {}), direction, who: who.trim(), amount: fils, date, ...(number.trim() && { number: number.trim() }), ...(bank.trim() && { bank: bank.trim() }) });
  };
  return (
    <Drawer title={cheque.id ? t('Edit cheque', 'تعديل الشيك') : t('Add cheque', 'أضف شيكاً')} onClose={onClose}
      actions={<><button type="button" className="btn is-primary" onClick={save}>{t('Save cheque', 'حفظ الشيك')}</button><button type="button" className="btn is-ghost" onClick={onClose}>{t('Cancel', 'إلغاء')}</button></>}>
      <Choices label={t('Direction', 'الاتجاه')} value={direction} onChange={setDirection} options={[['in', t('Incoming ↓', 'وارد ↓')], ['out', t('Outgoing ↑', 'صادر ↑')]]} />
      <Field label={t('Who is it from?', 'ممّن هو؟')} value={who} onChange={(e) => setWho(e.target.value)} error={tried && !who.trim() && t('Enter a name', 'أدخل اسماً')} />
      <Field label={t('Amount', 'المبلغ')} unit={t('JOD', 'دينار')} inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} error={tried && !fils && t('Enter an amount above zero', 'أدخل مبلغاً أكبر من صفر')} />
      <Field label={t('Due date', 'تاريخ الاستحقاق')} type="date" min={model.dates[0]} value={date} onChange={(e) => setDate(e.target.value)} hint={t('Choose the date written on the cheque', 'اختر التاريخ المكتوب على الشيك')} error={tried && !date && t('Choose a date', 'اختر تاريخاً')} />
      <Field label={t('Cheque number (optional)', 'رقم الشيك (اختياري)')} placeholder={t('Not added', 'غير مضاف')} inputMode="numeric" dir="ltr" value={number} onChange={(e) => setNumber(e.target.value)} />
      <Field label={t('Bank (optional)', 'البنك (اختياري)')} placeholder={t('Not added', 'غير مضاف')} value={bank} onChange={(e) => setBank(e.target.value)} />
    </Drawer>
  );
}

function Simulation({ model, cheque, kind, onExit }) {
  const t = useT();
  const nextMonth = model.months[model.months.indexOf(cheque.date.slice(0, 7)) + 1];
  const arrives = nextMonth ? `${nextMonth}${cheque.date.slice(7)}` : null;
  const changes = bounceChanges([cheque]);
  if (kind === 'delay' && arrives) changes.push({ date: arrives, amount: -cheque.amount });
  const result = withChanges(model, changes);
  return (
    <div className="stack">
      <PageHead title={kind === 'delay' ? t('What if this cheque is late?', 'ماذا لو تأخر هذا الشيك؟') : t('What if this cheque bounces?', 'ماذا لو ارتجع هذا الشيك؟')}
        note={kind === 'delay' && arrives
          ? t(`${t.jod(cheque.amount)} from ${cheque.who} arrives ${t.day(arrives)} instead of ${t.day(cheque.date)}.`, `يصل ${t.jod(cheque.amount)} من ${cheque.who} في ${t.day(arrives)} بدلاً من ${t.day(cheque.date)}.`)
          : t(`${t.jod(cheque.amount)} from ${cheque.who} never arrives. Later cheques are paid.`, `لا يصل ${t.jod(cheque.amount)} من ${cheque.who}، وتُصرف الشيكات اللاحقة.`)}>
        <button type="button" className="btn" onClick={onExit}>{t('Exit simulation', 'إنهاء المحاكاة')}</button>
      </PageHead>
      <p className="what-if"><strong>{t('SIMULATION · Your records are not changed. This cheque is still Pending.', 'محاكاة · لم تتغير قيودك، وما زال الشيك قيد الانتظار.')}</strong></p>
      <Metrics big items={[
        [t('Lowest in this case', 'أدنى رصيد في هذه الحالة'), t.jod(result.lowestDay.balance), t.date(result.lowestDay.date), result.isSafe ? null : 'risk'],
        [t('Your forecast lowest', 'أدنى رصيد في توقعك'), t.jod(model.base.lowestDay.balance), t.date(model.base.lowestDay.date)],
        [t('Balance at the end', 'الرصيد في النهاية'), t.jod(result.closing), t(`Forecast: ${t.num(model.base.closing)}`, `توقعك: ${t.num(model.base.closing)}`)],
      ]} />
      <Chart limit={model.limit} series={[{ name: t('Simulation', 'المحاكاة'), days: result.dailyBalances, tone: result.isSafe ? 'safe' : 'risk' }, { name: t('Your forecast', 'توقعك الحالي'), days: model.base.dailyBalances, tone: 'dashed' }]} />
    </div>
  );
}
