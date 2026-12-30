import { useState } from 'react';
import { bounceChanges, equipmentChanges, FILS, hiringChanges, incomingCheques, useT, withChanges } from '../lib.js';
import { Arrow, Choices, Disclosure, Empty, Field, Metrics, PageHead, Rows } from '../ui.jsx';
import { parseDinars } from '../../money/money.js';
import { exampleCases } from './dashboard.jsx';

export function AnalysisHub({ model }) {
  const t = useT();
  const [mode, setMode] = useState('simple');
  const low = model.base.lowestDay;
  const { upfront, split } = exampleCases(model);
  return (
    <div className="stack">
      <PageHead title={t('Understand your money', 'افهم أموالك')} note={mode === 'simple' ? t('Start with a question.', 'ابدأ بسؤال.') : t('The figures behind the answers, and what is not available yet.', 'الأرقام خلف الإجابات، وما لم يتوفر بعد.')}>
        <Choices kind="segmented" label={t('Level', 'المستوى')} value={mode} onChange={setMode} options={[['simple', t('Simple', 'مبسّط')], ['advanced', t('Advanced analysis', 'تحليل متقدم')]]} />
      </PageHead>
      {mode === 'simple' ? (
        <div className="split">
          <Rows title={t('Your questions', 'أسئلتك')} items={[
            { title: t('Will my cash last?', 'هل تكفيني السيولة؟'), detail: t(`Lowest ${t.jod(low.balance)} on ${t.day(low.date)}`, `أدنى رصيد ${t.jod(low.balance)} في ${t.day(low.date)}`), href: '#/cash-flow' },
            { title: t('What should I do next?', 'ماذا أفعل الآن؟'), detail: t('Suggestions, explained', 'اقتراحات مع أسبابها'), href: '#/recommendations' },
            { title: t('How much room do I have?', 'ما هو هامش الأمان؟'), detail: t(`${t.jod(low.balance - model.limit)} above your limit`, `${t.jod(low.balance - model.limit)} فوق الحد`), href: '#/stress' },
            { title: t('Is this purchase worth it?', 'هل هذا الشراء مجدٍ؟'), detail: t('Payback and return', 'فترة الاسترداد والعائد'), href: '#/return' },
            { title: t('What could go wrong?', 'ما الذي قد يتغيّر؟'), detail: t('Risk drivers in plain words', 'أسباب المخاطرة بكلمات بسيطة'), href: '#/risk' },
          ]} />
          <Rows title={t('Compare decisions', 'قارن القرارات')} items={[
            { title: t('Oven: upfront or instalments', 'الفرن: دفعة أو أقساط'), detail: t(`${t.num(upfront.lowestDay.balance)} vs ${t.num(split.lowestDay.balance)} lowest`, `أدنى رصيد ${t.num(upfront.lowestDay.balance)} مقابل ${t.num(split.lowestDay.balance)}`), href: '#/compare?s=equipment' },
            { title: t('Hiring bakers', 'توظيف الخبّازين'), detail: t('Two now or staggered', 'الآن أو على مرحلتين'), href: '#/compare?s=hiring' },
            { title: t('Bounced cheque', 'الشيك المرتجع'), detail: t('What protects your balance', 'ما الذي يحمي رصيدك'), href: '#/compare?s=cheque' },
            { title: t('Sales history', 'سجل المبيعات'), detail: t('Import or type your sales', 'استورد أو اكتب مبيعاتك'), href: '#/sales' },
          ]} />
        </div>
      ) : (
        <div className="split">
          <Rows title={t('Analysis tools', 'أدوات التحليل')} items={[
            { title: t('Scenario comparison', 'مقارنة السيناريوهات'), detail: t('Example figures', 'أرقام المثال'), href: '#/compare' },
            { title: t('Reverse stress testing', 'اختبار التحمّل العكسي'), detail: t('Arithmetic on your figures', 'حساب مباشر على أرقامك'), href: '#/stress' },
            { title: t('Investment return analysis', 'تحليل عائد الاستثمار'), detail: t('Your estimates', 'تقديراتك'), href: '#/return' },
            { title: t('Monte Carlo and risk analysis', 'محاكاة مونت كارلو وتحليل المخاطر'), detail: t('Sample preview only', 'معاينة توضيحية فقط'), href: '#/risk' },
            { title: t('Full decision workspace', 'مساحة القرارات الكاملة'), detail: t('Safer plans and past sales', 'خطط أكثر أماناً ومبيعات سابقة'), href: '#/try-decision' },
          ]} />
          <Disclosure title={t('Assumptions behind these figures', 'الافتراضات خلف هذه الأرقام')} open>
            <p>{t('Figures are arithmetic on what you entered. They are estimates, not financial advice.', 'الأرقام حساب مباشر على ما أدخلته. هي تقديرات وليست نصيحة مالية.')}</p>
          </Disclosure>
        </div>
      )}
    </div>
  );
}

export function Recommendations({ model }) {
  const t = useT();
  const { price, upfront, split, cheque } = exampleCases(model);
  const two = withChanges(model, bounceChanges(incomingCheques(model).slice(0, 2)));
  const month = model.months[0];
  const both = withChanges(model, hiringChanges(model, 700 * FILS, [month, month]));
  const later = withChanges(model, hiringChanges(model, 700 * FILS, [month, model.months[4]]));
  const room = Math.max(0, model.base.lowestDay.balance - model.limit);
  const items = [
    model.example && !upfront.isSafe && {
      title: t('Do not pay for the oven all at once', 'لا تدفع ثمن الفرن دفعة واحدة'), detail: t(`Lowest balance ${t.num(upfront.lowestDay.balance)} → ${t.num(split.lowestDay.balance)} with 3 × ${t.num(price / 3)}`, `أدنى رصيد من ${t.num(upfront.lowestDay.balance)} إلى ${t.num(split.lowestDay.balance)} عبر 3 دفعات`), when: t(`From ${t.day(upfront.lowestDay.date)}`, `من ${t.day(upfront.lowestDay.date)}`),
      why: t(`Paying ${t.num(price)} upfront leaves you below your limit on ${upfront.daysBelow} days.`, `دفع ${t.num(price)} مرة واحدة يُبقيك دون الحد ${upfront.daysBelow} أيام.`), assume: t('No fees. No extra sales from the oven.', 'دون رسوم ودون مبيعات إضافية من الفرن.'), other: t(`Buy a smaller oven for ${t.num(room)} or less.`, `اشترِ فرناً أصغر بـ ${t.num(room)} أو أقل.`), href: '#/compare?s=equipment',
    },
    cheque && {
      title: t(`Watch the ${cheque.who} cheques`, `راقب شيكات ${cheque.who}`), detail: t(`If two bounce, lowest balance is ${t.jod(two.lowestDay.balance)}`, `إذا ارتجع شيكان ينزل الرصيد إلى ${t.jod(two.lowestDay.balance)}`), when: t(`By ${t.day(cheque.date)}`, `قبل ${t.day(cheque.date)}`),
      why: t('A large part of your income arrives by cheque.', 'جزء كبير من دخلك يصل بشيكات.'), assume: t('The bounced money does not arrive within six months.', 'لا يصل المبلغ المرتجع خلال ستة أشهر.'), other: t('Ask for a part payment before the due date.', 'اطلب دفعة جزئية قبل الاستحقاق.'), href: '#/compare?s=cheque',
    },
    model.example && !both.isSafe && {
      title: t('Hire the second baker later', 'أجّل توظيف الخبّاز الثاني'), detail: t(`Lowest balance ${t.num(both.lowestDay.balance)} → ${t.jod(later.lowestDay.balance)}`, `أدنى رصيد من ${t.num(both.lowestDay.balance)} إلى ${t.jod(later.lowestDay.balance)}`), when: t('Before hiring', 'قبل التوظيف'),
      why: t('Two salaries at once keep adding up.', 'راتبان معاً يتراكمان.'), assume: t('700 JOD a month each, total cost, no extra sales.', '700 دينار شهرياً لكل موظف، دون مبيعات إضافية.'), other: t('Hire one baker only.', 'وظّف خبّازاً واحداً فقط.'), href: '#/compare?s=hiring',
    },
    {
      title: t(`Keep one-off spending under ${t.jod(room)}`, `أبقِ أي صرف استثنائي دون ${t.jod(room)}`), detail: t(`Your balance stays at ${t.jod(model.limit)} or more`, `يبقى رصيدك ${t.jod(model.limit)} أو أكثر`), when: t('Ongoing', 'دائماً'),
      why: t('This is your lowest balance minus your limit.', 'هذا أدنى رصيد مطروحاً منه حد الأمان.'), assume: t('Your recurring money does not change.', 'لا تتغير مبالغك المتكررة.'), other: t('Raise your limit if you want more room.', 'ارفع حد الأمان إن أردت هامشاً أكبر.'), href: '#/stress',
    },
  ].filter(Boolean);
  return (
    <div className="stack">
      <PageHead title={t('What should you do next?', 'ماذا تفعل الآن؟')} note={t('Ordered by how soon each one affects your cash. Click a card to see why.', 'مرتبة حسب قرب تأثيرها على نقدك. اضغط على البطاقة لمعرفة السبب.')} back="#/analysis" backLabel={t('Analysis', 'التحليل')} />
      {items.map((item, i) => (
        <div key={item.title} className="recommendation">
          <Disclosure title={<><b>{i + 1}</b><span><strong>{item.title}</strong><small>{item.detail}</small></span><em>{item.when}</em></>} open={i === 0}>
            <dl className="columns-3">
              <div><dt>{t('Why', 'السبب')}</dt><dd>{item.why}</dd></div>
              <div><dt>{t('Assumption', 'الافتراض')}</dt><dd>{item.assume}</dd></div>
              <div><dt>{t('Another option', 'خيار آخر')}</dt><dd>{item.other}</dd></div>
            </dl>
          </Disclosure>
          <a className="btn" href={item.href}>{t('View analysis', 'عرض التحليل')} <Arrow /></a>
        </div>
      ))}
    </div>
  );
}

function StressCard({ question, answer, note, past, onPast, safeText, afterLow }) {
  const t = useT();
  return (
    <div className="card">
      <small>{question}</small><b className="big">{answer}</b>
      <input type="range" min="0" max="1" step="1" value={past ? 1 : 0} onChange={(e) => onPast(e.target.value === '1')} aria-label={question} className={past ? 'stress is-over' : 'stress'} />
      <span className={past ? 'is-risk' : 'is-safe'}>{past ? t('Past the point', 'بعد نقطة الحد') : safeText}</span>
      <Metrics items={[[t('After', 'بعد'), t.jod(afterLow), null, past ? 'risk' : 'safe']]} />
      <small className="quiet">{note}</small>
    </div>
  );
}

export function Stress({ model }) {
  const t = useT();
  const [past, setPast] = useState({});
  const month = model.months[0];
  const room = Math.max(0, model.base.lowestDay.balance - model.limit);
  const low = (changes) => withChanges(model, changes).lowestDay.balance;
  // Largest whole percentage that still keeps the lowest day at or above the limit.
  const scaled = (direction, pct) => model.payments.filter((p) => p.direction === direction && (direction === 'out' || p.source === 'regular'))
    .map((p) => ({ date: p.date, amount: Math.round((p.amount * pct) / 100) }));
  const breaking = (direction) => { let pct = 0; while (pct < 100 && low(scaled(direction, pct + 1)) >= model.limit) pct += 1; return pct; };
  const rise = breaking('out');
  const fall = breaking('in');
  const card = (key, question, answer, safeChanges, pastChanges, safeText, note) => (
    <StressCard key={key} question={question} answer={answer} note={note} safeText={safeText} past={Boolean(past[key])}
      onPast={(value) => setPast({ ...past, [key]: value })} afterLow={low(past[key] ? pastChanges : safeChanges)} />
  );
  const buy = (value) => equipmentChanges(model, value, month, 1);
  return (
    <div className="stack">
      <PageHead title={t('How much room do you have?', 'ما هو هامش الأمان لديك؟')} note={t(`Each card shows the point where your balance would reach ${t.jod(model.limit)}. Move a slider to see what happens beyond it.`, `تُظهر كل بطاقة النقطة التي يصل فيها رصيدك إلى ${t.jod(model.limit)}. حرّك الشريط لترى ما بعدها.`)} back="#/analysis" backLabel={t('Analysis', 'التحليل')} />
      <div className="split">
        {card('buy', t('What is the largest purchase you can pay for today?', 'ما أكبر شراء تستطيع دفعه اليوم؟'), t.jod(room), buy(room), buy(room + 1000 * FILS), t(`Paying ${t.num(room)}`, `دفع ${t.num(room)}`), t('Worked out from your figures.', 'محسوب من أرقامك.'))}
        {card('cheque', t('What if incoming cheques never arrive?', 'ماذا لو لم تصل الشيكات الواردة؟'), t(`${incomingCheques(model).length} expected`, `${incomingCheques(model).length} متوقعة`), bounceChanges(incomingCheques(model).slice(0, 1)), bounceChanges(incomingCheques(model).slice(0, 2)), t('One bounces', 'ارتجاع شيك واحد'), t('Sample calculation from your figures.', 'حساب توضيحي من أرقامك.'))}
        {card('rise', t('How much can all your payments rise?', 'كم يمكن أن ترتفع جميع مدفوعاتك؟'), t(`About ${rise}%`, `حوالي ${rise}%`), scaled('out', rise), scaled('out', rise + 10), t(`Payments +${rise}%`, `المدفوعات +${rise}%`), t('Sales unchanged.', 'دون تغيّر المبيعات.'))}
        {card('fall', t('How far can daily sales fall?', 'كم يمكن أن تنخفض المبيعات اليومية؟'), t(`About ${fall}%`, `حوالي ${fall}%`), scaled('in', fall), scaled('in', fall + 10), t(`Sales −${fall}%`, `المبيعات −${fall}%`), t('Payments unchanged.', 'دون تغيّر المدفوعات.'))}
      </div>
    </div>
  );
}

// An illustration of the layout only. No simulation is run, so no probability is shown.
const shape = [2, 3, 6, 10, 17, 27, 40, 56, 72, 84, 88, 80, 66, 50, 36, 24, 15, 9, 5, 3];

export function Risk({ model }) {
  const t = useT();
  const [preview, setPreview] = useState(false);
  const low = model.base.lowestDay;
  const drivers = [...new Map(model.payments.filter((p) => p.source !== 'regular' || p.amount >= 500_000).map((p) => [p.description, p])).values()]
    .sort((a, b) => b.amount - a.amount).slice(0, 3);
  return (
    <div className="stack">
      <PageHead title={t('What could go wrong?', 'ما الذي قد يسوء؟')} note={t('How far your lowest balance could move from the forecast.', 'كم قد يبتعد أدنى رصيد لديك عن التوقع.')} back="#/analysis" backLabel={t('Analysis', 'التحليل')} />
      {!preview ? (
        <Empty title={t('Risk analysis needs a simulation run.', 'تحليل المخاطر يحتاج إلى محاكاة.')} note={t('Ranges and probabilities are not available yet.', 'النطاقات والاحتمالات غير متاحة بعد.')}>
          <button type="button" className="btn is-primary" onClick={() => setPreview(true)}>{t('See sample preview', 'شاهد المعاينة التوضيحية')}</button>
        </Empty>
      ) : <>
        <p className="notice is-caution">{t('Sample preview. It shows how a range of outcomes will look and is not a result for your business.', 'معاينة توضيحية تُظهر شكل نطاق النتائج، وليست نتيجة لمشروعك.')}</p>
        <div className="split is-wide-first">
          <div className="stack">
            <Metrics big items={[[t('Pessimistic', 'المتشائم'), '—', t('Not calculated', 'غير محسوب')], [t('Your forecast', 'توقعك الحالي'), t.jod(low.balance), t.day(low.date)], [t('Optimistic', 'المتفائل'), '—', t('Not calculated', 'غير محسوب')]]} />
            <h2>{t('Where the lowest balance could land', 'أين قد يقع أدنى رصيد')}</h2>
            <div className="histogram" aria-hidden="true">{shape.map((h, i) => <i key={i} className={i < 3 ? 'is-risk' : undefined} style={{ height: `${h}%` }} />)}</div>
            <p className="quiet">{t('Sample shape for preview. Not your results.', 'شكل توضيحي للمعاينة وليس نتيجة لمشروعك.')}</p>
          </div>
          <div className="stack">
            <div className="card"><small>{t(`Chance of going below ${t.jod(model.limit)}`, `احتمال النزول تحت ${t.jod(model.limit)}`)}</small><b className="big">{t('Not calculated', 'غير محسوب')}</b><small>{t('Not available yet. No estimate is shown.', 'غير متاح بعد، ولا يُعرض أي تقدير.')}</small></div>
            <Rows title={t('What drives the risk', 'ما الذي يحرّك المخاطرة')} items={drivers.map((p) => ({ key: p.description, title: p.description, detail: p.direction === 'in' ? t('Money you are counting on', 'مبلغ تعتمد عليه') : t('Large payment', 'دفعة كبيرة'), value: t.jod(p.amount) }))} />
          </div>
        </div>
        <Disclosure title={t('How to read this chart', 'كيف تقرأ هذا الرسم')}><p>{t('Each bar would be how often the lowest balance landed there. Red bars are below your limit.', 'كل عمود يمثل عدد مرات وقوع أدنى رصيد هناك، والأعمدة الحمراء تحت حد الأمان.')}</p></Disclosure>
      </>}
    </div>
  );
}

export function Return({ model }) {
  const t = useT();
  const empty = { cost: '4500', revenue: '', running: '' };
  const [form, setForm] = useState(empty);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const value = (text) => parseDinars(text).fils;
  const cost = value(form.cost);
  const net = (value(form.revenue) ?? 0) - (value(form.running) ?? 0);
  const ready = cost > 0 && value(form.revenue) !== undefined && value(form.running) !== undefined && net > 0;
  const percent = (months) => `${Math.round(((net * months - cost) / cost) * 100)}%`;
  const impact = (parts) => cost ? withChanges(model, equipmentChanges(model, cost, model.months[0], parts)) : null;
  return (
    <div className="stack">
      <PageHead title={t('Is it worth it?', 'هل يستحق الشراء؟')} note={t('Investment return from your own estimates.', 'عائد الاستثمار من تقديراتك أنت.')} back="#/analysis" backLabel={t('Analysis', 'التحليل')} />
      <div className="split is-wide-last">
        <div>
          <Field label={t('Initial investment', 'الاستثمار الأولي')} unit={t('JOD', 'دينار')} inputMode="decimal" value={form.cost} onChange={set('cost')} hint={t('From your equipment decision', 'من قرار شراء المعدّات')} />
          <Field label={t('Expected extra revenue a month', 'الإيراد الإضافي المتوقع شهرياً')} unit={t('JOD', 'دينار')} inputMode="decimal" value={form.revenue} onChange={set('revenue')} />
          <Field label={t('Extra operating cost a month', 'تكلفة التشغيل الإضافية شهرياً')} unit={t('JOD', 'دينار')} inputMode="decimal" value={form.running} onChange={set('running')} hint={t('Ingredients, power, repairs', 'مواد وكهرباء وصيانة')} />
          <div className="actions">
            <button type="button" className="btn" onClick={() => setForm({ cost: '4500', revenue: '600', running: '225' })}>{t('Fill with example', 'عبّئ بمثال')}</button>
            <button type="button" className="btn is-ghost" onClick={() => setForm(empty)}>{t('Clear my estimates', 'امسح تقديراتي')}</button>
          </div>
        </div>
        <div className="stack">
          {ready ? <>
            <Metrics big items={[
              [t('Payback period', 'فترة الاسترداد'), t(`${Math.ceil(cost / net)} months`, `${Math.ceil(cost / net)} شهراً`), t(`${t.jod(net)} net a month`, `صافي ${t.jod(net)} شهرياً`)],
              [t('Return in year one', 'العائد في السنة الأولى'), percent(12)],
              [t('Return over two years', 'العائد خلال سنتين'), percent(24), t('Simple, not discounted', 'عائد بسيط غير مخصوم')],
            ]} />
            <figure className="breakeven">
              <figcaption>{t('Break-even: total money recovered over time', 'نقطة التعادل: المبلغ المسترد مع الوقت')}</figcaption>
              <svg viewBox="0 0 240 100" preserveAspectRatio="none" role="img" aria-label={t(`Break-even in month ${Math.ceil(cost / net)}`, `التعادل في الشهر ${Math.ceil(cost / net)}`)}>
                {(() => { const end = net * 24 - cost; const top = Math.max(end, cost); const y = (v) => 50 - (v / top) * 48; return <><line className="limit" x1="0" x2="240" y1="50" y2="50" /><path className="line is-main" d={`M0 ${y(-cost)}L240 ${y(end)}`} /></>; })()}
              </svg>
              <div className="section-head"><small>{t('Month 0', 'شهر 0')}</small><small>{t('Month 12', 'شهر 12')}</small><small>{t('Month 24', 'شهر 24')}</small></div>
            </figure>
          </> : <Empty title={t('Add your estimates', 'أضف تقديراتك')} note={t('Kashif needs expected revenue above cost to work out payback.', 'يحتاج كاشف إلى إيراد متوقع أعلى من التكلفة لحساب الاسترداد.')} />}
          {cost > 0 && <Rows title={t('Cash flow impact · before any extra revenue', 'أثر التدفق النقدي · قبل أي إيراد إضافي')} items={[[1, t(`Pay ${t.num(cost)} upfront`, `دفع ${t.num(cost)} مرة واحدة`)], [3, t(`3 × ${t.num(cost / 3)}, zero fees`, `3 × ${t.num(cost / 3)} دون رسوم`)]].map(([parts, title]) => { const r = impact(parts); return { title, detail: t('Lowest balance', 'أدنى رصيد'), value: t.jod(r.lowestDay.balance), tone: r.isSafe ? 'safe' : 'risk' }; })} />}
        </div>
      </div>
    </div>
  );
}
