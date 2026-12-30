import { useEffect, useState } from 'react';
import { Chart } from '../chart.jsx';
import { bounceChanges, equipmentChanges, FILS, hiringChanges, incomingCheques, useStored, useT, withChanges } from '../lib.js';
import { Arrow, Disclosure, Empty, Field, Metrics, PageHead, Pill, Rows, Table, useToast, Spinner } from '../ui.jsx';
import { parseDinars } from '../../money/money.js';

function Steps({ current }) {
  const t = useT();
  return (
    <ol className="steps">
      {[t('Decision', 'القرار'), t('Details', 'التفاصيل'), t('Result', 'النتيجة')].map((name, i) => (
        <li key={name} aria-current={i + 1 === current ? 'step' : undefined} className={i < current ? 'is-done' : undefined}><b>{i + 1}</b>{name}</li>
      ))}
    </ol>
  );
}

function Position({ model }) {
  const t = useT();
  const low = model.base.lowestDay;
  return (
    <aside className="panel">
      <h2>{t('Your position today', 'وضعك اليوم')}</h2>
      <Rows items={[
        { title: t('Opening balance', 'الرصيد الافتتاحي'), detail: `${t.date(model.dates[0])} · ${t('cash and bank', 'نقد وبنك')}`, value: t.jod(model.opening) },
        { title: t('Safety limit', 'حد الأمان'), detail: t('The reserve you chose', 'الاحتياطي الذي حددته'), value: t.jod(model.limit) },
        { title: t('Lowest projected balance', 'أدنى رصيد متوقع'), detail: `${t.date(low.date)}, ${t('without this decision', 'دون هذا القرار')}`, value: t.jod(low.balance) },
        { title: t('Projected cash buffer', 'الهامش النقدي المتوقع'), detail: t('Lowest balance minus your limit', 'أدنى رصيد مطروحاً منه حد الأمان'), value: t.jod(low.balance - model.limit) },
      ]} />
    </aside>
  );
}

export function ChooseDecision({ model }) {
  const t = useT();
  const low = model.base.lowestDay;
  const kinds = [
    ['equipment', 'box', t('Buy equipment', 'شراء معدّات'), t('Check an oven, mixer, fridge or vehicle before you pay.', 'افحص أثر شراء فرن أو عجّانة أو ثلاجة أو مركبة قبل أن تدفع.'), t('Example: a 4,500 JOD deck oven', 'مثال: فرن بـ 4,500 دينار')],
    ['hiring', 'user', t('Hire an employee', 'توظيف موظف'), t('See what a new salary does to your cash before you make an offer.', 'اعرف أثر الراتب الجديد على سيولتك قبل أن تعرض الوظيفة.'), t('Example: two bakers at 700 JOD each', 'مثال: خبّازان بـ 700 دينار لكل منهما')],
    ['cheque', 'cheque', t('Bounced cheque', 'شيك مرتجع'), t('Find out what happens if a customer’s cheque does not clear.', 'اعرف ماذا يحدث لو لم يُصرف شيك أحد زبائنك.'), t('Example: a 3,000 JOD supermarket cheque', 'مثال: شيك السوبرماركت بقيمة 3,000 دينار')],
  ];
  return (
    <div className="stack">
      <div className="section-head"><Steps current={1} /><a className="btn is-ghost" href="#/today"><Arrow back /> {t('Dashboard', 'لوحة التحكم')}</a></div>
      <PageHead title={t('What are you deciding?', 'ما القرار الذي تفكّر فيه؟')} note={t('Pick one. Kashif shows the effect on your cash for the next six months, before you pay anything.', 'اختر قراراً، ويعرض كاشف أثره على سيولتك للأشهر الستة القادمة قبل أن تدفع أي شيء.')} />
      <div className="columns-3">
        {kinds.map(([id, icon, title, body, example]) => (
          <a key={id} className="card is-link" href={`#/decide/${id}`}>
            <span className={`icon icon-${icon}`} aria-hidden="true" />
            <strong>{title}</strong><p>{body}</p><small>{example}</small>
          </a>
        ))}
      </div>
      <h2>{t('Your starting point', 'نقطة انطلاقك')}</h2>
      <Metrics big items={[
        [t('Opening balance', 'الرصيد الافتتاحي'), t.jod(model.opening), t.date(model.dates[0])],
        [t('Lowest projected', 'أدنى رصيد متوقع'), t.jod(low.balance), t.date(low.date)],
        [t('Projected cash buffer', 'الهامش النقدي المتوقع'), t.jod(low.balance - model.limit), t('Without crossing your limit', 'دون تجاوز حد الأمان')],
      ]} />
    </div>
  );
}

const amount = (text) => parseDinars(text).fils || 0;

function useDecisionForm(kind, model) {
  const cheques = incomingCheques(model);
  const empty = {
    equipment: { name: '', cost: '', method: 'once', month: model.months[0] },
    hiring: { role: '', cost: '', people: '1', month: model.months[0] },
    cheque: { customer: cheques[0]?.who ?? '', count: '2', recover: 'never' },
  }[kind];
  return useStored(`kashif-lab-${kind}`, empty);
}

const examples = (t, model, safe) => ({
  equipment: { name: safe ? t('Mixer', 'عجّانة') : t('Deck oven', 'فرن أرضي'), cost: safe ? '2500' : '4500', method: 'once', month: model.months[0] },
  hiring: { role: t('Bakers', 'خبّازون'), cost: safe ? '450' : '700', people: safe ? '1' : '2', month: model.months[0] },
  cheque: { customer: incomingCheques(model)[0]?.who ?? '', count: safe ? '1' : '2', recover: 'never' },
});

function chequeSet(model, form) {
  return incomingCheques(model).filter((c) => c.who === form.customer).slice(0, Number(form.count));
}

// The original choice, then the safer routes to the same goal.
function scenarios(kind, model, form, t) {
  if (kind === 'equipment') {
    const price = amount(form.cost);
    const buy = (parts, value = price) => withChanges(model, equipmentChanges(model, value, form.month, parts));
    const parts = form.method === 'once' ? 1 : 3;
    const most = Math.max(0, model.base.lowestDay.balance - model.limit);
    return {
      original: buy(parts),
      originalName: parts === 1 ? t(`Pay ${t.num(price)} upfront`, `دفع ${t.num(price)} مرة واحدة`) : t('Three instalments', '3 دفعات'),
      shortBy: (gap) => (parts === 1 ? t(`Paying ${t.num(price)} upfront leaves you ${gap} short.`, `دفع ${t.num(price)} مرة واحدة يُنقصك ${gap}.`) : t(`Three instalments still leave you ${gap} short.`, `حتى على 3 دفعات ينقصك ${gap}.`)),
      options: [
        parts === 1 && { id: 'split', title: t(`Pay in 3 × ${t.jod(price / 3)}`, `ادفع على 3 دفعات بـ ${t.num(price / 3)}`), note: t('Assumes zero fees. Needs the seller to agree.', 'بافتراض عدم وجود رسوم، ويتطلب موافقة البائع.'), result: buy(3) },
        { id: 'smaller', title: t(`Spend ${t.jod(most)} or less`, `اصرف ${t.jod(most)} أو أقل`), note: t('Choose something smaller and pay now.', 'اختر صنفاً أصغر وادفع الآن.'), result: buy(1, most) },
        { id: 'wait', title: t('Postpone the purchase', 'أجّل الشراء'), note: t('Keep your cash in the business for now.', 'أبقِ النقد في مشروعك حالياً.'), result: model.base },
      ].filter(Boolean),
    };
  }
  if (kind === 'hiring') {
    const monthly = amount(form.cost);
    const people = Math.min(20, Math.max(1, Math.floor(Number(form.people) || 1)));
    const starting = (months) => withChanges(model, hiringChanges(model, monthly, months));
    const later = model.months[Math.min(model.months.indexOf(form.month) + 4, 5)];
    const names = Array(people).fill(form.month);
    return {
      original: starting(names),
      originalName: t(`Hire ${people} now`, `توظيف ${people} الآن`),
      shortBy: (gap) => t(`Hiring ${people} now leaves you ${gap} short.`, `توظيف ${people} الآن يُنقصك ${gap}.`),
      options: people > 1 ? [
        { id: 'stagger', title: t('Stagger the hires', 'وظّف على مرحلتين'), note: t(`One now, the rest from ${t.month(later)}.`, `واحد الآن والباقي من ${t.month(later)}.`), result: starting([form.month, ...Array(people - 1).fill(later)]) },
        { id: 'one', title: t('Hire only one', 'وظّف واحداً فقط'), note: t('Lowest new cost.', 'أقل كلفة جديدة.'), result: starting([form.month]) },
        { id: 'wait', title: t('Do not hire yet', 'لا توظّف الآن'), note: t('Keep your cash in the business for now.', 'أبقِ النقد في مشروعك حالياً.'), result: model.base },
      ] : [{ id: 'wait', title: t('Do not hire yet', 'لا توظّف الآن'), note: t('Keep your cash in the business for now.', 'أبقِ النقد في مشروعك حالياً.'), result: model.base }],
    };
  }
  const set = chequeSet(model, form);
  const total = set.reduce((sum, c) => sum + c.amount, 0);
  const missing = bounceChanges(set);
  const recovered = form.recover === 'never' ? [] : [{ date: `${form.recover}-01`, amount: -total }];
  const firstDate = set[0]?.date ?? model.dates[0];
  return {
    original: withChanges(model, [...missing, ...recovered]),
    originalName: set.length === 1 ? t('One cheque bounces', 'ارتجاع شيك واحد') : t('Two cheques bounce', 'ارتجاع شيكين'),
    shortBy: (gap) => (set.length === 1 ? t(`If one cheque bounces, you are ${gap} short.`, `إذا ارتجع شيك واحد ينقصك ${gap}.`) : t(`If two cheques bounce, you are ${gap} short.`, `إذا ارتجع شيكان ينقصك ${gap}.`)),
    options: [
      { id: 'collect', title: t(`Collect ${t.jod(total / 4)} early`, `حصّل ${t.jod(total / 4)} مبكراً`), note: t('Ask the customer for a part payment.', 'اطلب من الزبون دفعة جزئية.'), result: withChanges(model, [...missing, ...recovered, { date: firstDate, amount: -total / 4 }]) },
      { id: 'clear', title: t('Confirm before the due date', 'أكّد الشيك قبل الاستحقاق'), note: t('If the cheques clear, nothing changes.', 'إذا صُرفت الشيكات لا يتغير شيء.'), result: model.base },
    ],
  };
}

export function DecisionLab({ kind, view, model }) {
  const t = useT();
  const [form, setForm] = useDecisionForm(kind, model);
  const [tried, setTried] = useState(false);
  const [toast, say] = useToast();
  const [working, setWorking] = useState(false);
  // A short, cancellable pause so the answer visibly replaces the form. None with reduced motion.
  useEffect(() => {
    if (!working) return undefined;
    const still = document.documentElement.hasAttribute('data-still') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = setTimeout(() => { setWorking(false); window.location.hash = `#/decide/${kind}?view=result`; }, still ? 0 : 400);
    return () => clearTimeout(timer);
  }, [working, kind]);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const passed = kind !== 'cheque' && form.month < model.months[0];
  // A month saved earlier stays visible, so the owner can see what has to change.
  const monthOptions = [...(passed ? [form.month] : []), ...model.months].map((m) => [m, `${t.month(m)} ${m.slice(0, 4)}`]);
  const title = { equipment: t('Buy equipment', 'شراء معدّات'), hiring: t('Hire an employee', 'توظيف موظف'), cheque: t('Bounced cheque', 'شيك مرتجع') }[kind];

  const errors = {};
  if (kind !== 'cheque' && !amount(form.cost)) errors.cost = t('Enter an amount greater than 0.', 'أدخل مبلغاً أكبر من 0.');
  if (passed) errors.month = t(`This month has passed. Choose ${t.month(model.months[0])} ${model.months[0].slice(0, 4)} or later.`, `هذا الشهر انتهى. اختر ${t.month(model.months[0])} ${model.months[0].slice(0, 4)} أو ما بعده.`);
  if (kind === 'equipment' && !form.name.trim()) errors.name = t('Give it a short name', 'أعطه اسماً قصيراً');
  if (kind === 'hiring' && !form.role.trim()) errors.role = t('Enter the role', 'أدخل الوظيفة');
  if (kind === 'cheque' && !chequeSet(model, form).length) errors.customer = t('No incoming cheque to test', 'لا يوجد شيك وارد لاختباره');
  const shown = tried ? errors : {};
  const ready = Object.keys(errors).length === 0;

  // A result can only be shown for details that make sense.
  if (view && ready) return <Result kind={kind} view={view} model={model} form={form} title={title} />;

  if (working) return (
    <div className="stack">
      <div className="section-head"><Steps current={3} /><button type="button" className="btn is-ghost" onClick={() => setWorking(false)}><Arrow back /> {t('Cancel', 'إلغاء')}</button></div>
      <PageHead title={title} note={t('Testing your decision against your six-month cash flow.', 'نختبر قرارك على تدفقك النقدي لستة أشهر.')} />
      <div className="state" role="status"><Spinner /><strong>{t('Calculating your forecast…', 'جارٍ حساب توقعك…')}</strong><p className="quiet">{t('This takes a few seconds. You can cancel at any time.', 'يستغرق ذلك لحظات، ويمكنك الإلغاء في أي وقت.')}</p></div>
      <div className="skeleton" aria-hidden="true"><i /><i /><i /></div>
    </div>
  );

  const customers = [...new Set(incomingCheques(model).map((c) => c.who))].map((w) => [w, w]);
  return (
    <div className="stack">
      <div className="section-head"><Steps current={2} /><a className="btn is-ghost" href="#/decide"><Arrow back /> {t('Change decision', 'تغيير القرار')}</a></div>
      <PageHead title={title} note={{
        equipment: t('Tell Kashif what you plan to buy and how you want to pay.', 'أخبر كاشف ماذا تنوي أن تشتري وكيف ستدفع.'),
        hiring: t('Tell Kashif who you plan to hire and what they will cost.', 'أخبر كاشف من تنوي توظيفه وكم سيكلّف.'),
        cheque: t('Tell Kashif which cheque you are counting on.', 'أخبر كاشف أي شيك تعتمد عليه.'),
      }[kind]} />
      <div className="split">
        <form noValidate onSubmit={(e) => { e.preventDefault(); setTried(true); if (ready) setWorking(true); }}>
          {tried && !ready && <p className="notice is-risk" role="alert">{t(`${Object.keys(errors).length} things to fix before Kashif can calculate`, `${Object.keys(errors).length} أمور يجب تصحيحها قبل الحساب`)}. {t('Your other details are saved.', 'بقية التفاصيل محفوظة.')}</p>}
          {kind === 'equipment' && <>
            <Field label={t('What are you buying?', 'ماذا ستشتري؟')} placeholder={t('e.g. Deck oven', 'مثال: فرن أرضي')} hint={t('A short name so you can find it later', 'اسم قصير لتجده لاحقاً')} error={shown.name} value={form.name} onChange={set('name')} />
            <Field label={t('Cost', 'السعر')} unit={t('JOD', 'دينار')} inputMode="decimal" placeholder="0" hint={t('Total price including delivery and installation', 'السعر الكامل شاملاً التوصيل والتركيب')} error={shown.cost} value={form.cost} onChange={set('cost')} />
            <Field label={t('How will you pay?', 'كيف ستدفع؟')} options={[['once', t('Full amount now', 'المبلغ كاملاً الآن')], ['split', t('Three monthly instalments', '3 أقساط شهرية')]]} hint={t('Full amount or monthly instalments', 'دفعة واحدة أو أقساط شهرية')} value={form.method} onChange={set('method')} />
            <Field label={t('When?', 'متى؟')} options={monthOptions} hint={t('The month the money leaves your account', 'الشهر الذي يخرج فيه المبلغ من حسابك')} value={form.month} onChange={set('month')} error={errors.month} />
          </>}
          {kind === 'hiring' && <>
            <Field label={t('Role', 'الوظيفة')} placeholder={t('e.g. Baker', 'مثال: خبّاز')} hint={t('The job you are hiring for', 'المسمى الوظيفي المطلوب')} error={shown.role} value={form.role} onChange={set('role')} />
            <Field label={t('Monthly cost per person', 'التكلفة الشهرية للموظف')} unit={t('JOD', 'دينار')} inputMode="decimal" hint={t('Salary plus social security', 'الراتب مع الضمان الاجتماعي')} error={shown.cost} value={form.cost} onChange={set('cost')} />
            <Field label={t('Number of people', 'عدد الموظفين')} type="number" min="1" max="20" hint={t('How many start together', 'كم موظفاً سيبدأ معاً')} value={form.people} onChange={set('people')} />
            <Field label={t('Start month', 'شهر البدء')} options={monthOptions} hint={t(`Salaries are paid on day ${model.business.salaryDay}`, `تُدفع الرواتب يوم ${model.business.salaryDay}`)} value={form.month} onChange={set('month')} error={errors.month} />
          </>}
          {kind === 'cheque' && <>
            <Field label={t('Customer', 'الزبون')} options={customers.length ? customers : [['', t('No cheques yet', 'لا شيكات بعد')]]} hint={t('Who wrote the cheque', 'صاحب الشيك')} error={shown.customer} value={form.customer} onChange={set('customer')} />
            <Field label={t('How many cheques', 'عدد الشيكات')} options={[['1', t('The next one', 'القادم فقط')], ['2', t('The next two', 'القادمان')]]} hint={chequeSet(model, form).map((c) => `${t.day(c.date)} · ${t.jod(c.amount)}`).join('، ')} value={form.count} onChange={set('count')} />
            <Field label={t('Will you recover it later?', 'هل ستحصّله لاحقاً؟')} options={[['never', t('Not within six months', 'ليس خلال ستة أشهر')], ...monthOptions.slice(1)]} hint={t('Kashif plans for the cautious answer', 'يخطط كاشف للإجابة الأحوط')} value={form.recover} onChange={set('recover')} />
          </>}
          <div className="actions is-sticky">
            <button type="submit" className="btn is-primary">{tried && !ready ? t('Fix the values', 'صحّح القيم') : t('Show me the effect', 'أرني الأثر')} <Arrow /></button>
            <button type="button" className="btn is-ghost" onClick={() => { setForm(examples(t, model, false)[kind]); say(t('Example filled in', 'عُبّئ المثال')); }}>{t('Fill with example', 'عبّئ بمثال')}</button>
            <button type="button" className="btn is-ghost" onClick={() => setForm(examples(t, model, true)[kind])}>{t('See a safe example', 'شاهد مثالاً آمناً')}</button>
          </div>
        </form>
        <Position model={model} />
      </div>
      {toast}
    </div>
  );
}

function Result({ kind, view, model, form, title }) {
  const t = useT();
  const { original, originalName, shortBy, options } = scenarios(kind, model, form, t);
  const [chosen, setChosen] = useState(false);
  const safer = options.find((o) => o.result.isSafe && o.result !== model.base) ?? options.find((o) => o.result.isSafe);
  const plan = view === 'plan' && safer;
  const result = plan ? safer.result : original;
  const low = result.lowestDay;
  const margin = low.balance - model.limit;
  const thin = result.isSafe && margin < 500 * FILS;
  const tone = result.isSafe ? (thin ? 'caution' : 'safe') : 'risk';

  const headline = plan ? safer.title : result.isSafe
    ? t(`Yes, this stays within your limit.`, `نعم، هذا القرار يبقيك ضمن حد الأمان.`)
    : shortBy(t.jod(result.shortfall));
  const detail = result.isSafe
    ? t(`Your lowest balance would be ${t.jod(low.balance)} on ${t.day(low.date)}, ${t.jod(margin)} above your safety limit.`, `أدنى رصيد سيكون ${t.jod(low.balance)} في ${t.day(low.date)}، أعلى من حد الأمان بـ ${t.jod(margin)}.`)
    : t(`Your balance falls to ${t.jod(low.balance)} on ${t.day(low.date)}. You would be below your ${t.jod(model.limit)} limit on ${result.daysBelow} days.`, `ينزل رصيدك إلى ${t.jod(low.balance)} في ${t.day(low.date)}، وتبقى تحت حد ${t.jod(model.limit)} لمدة ${result.daysBelow} أيام.`);

  const series = [{ name: plan ? safer.title : originalName, days: result.dailyBalances, tone: result.isSafe ? 'safe' : 'risk' },
    { name: t('Your forecast', 'توقعك الحالي'), days: model.base.dailyBalances, tone: 'dashed' }];

  return (
    <div className="stack">
      <div className="section-head"><Steps current={3} /><a className="btn is-ghost" href={plan ? `#/decide/${kind}?view=result` : `#/decide/${kind}`}><Arrow back /> {plan ? t('Result', 'النتيجة') : t('Edit details', 'تعديل المعلومات')}</a></div>
      <section>
        <Pill tone={tone}>{result.isSafe ? (thin ? t('Within limit · thin margin', 'ضمن الحد · هامش ضيق') : t('Financially safe', 'آمن مالياً')) : t('Not safe yet', 'غير آمن حالياً')}</Pill>
        <h1 className={`display is-${result.isSafe ? 'plain' : 'risk'}`}>{headline}</h1>
        <p className="quiet">{detail}</p>
      </section>
      <div className="section-head is-wrap">
        <Metrics big items={[
          [t('Lowest balance', 'أدنى رصيد'), t.jod(low.balance), t.date(low.date), result.isSafe ? null : 'risk'],
          result.isSafe ? [t('Room above your limit', 'الهامش فوق الحد'), t.jod(margin), t('At the tightest point', 'عند أدنى نقطة')]
            : [t('Short of your limit', 'النقص عن حد الأمان'), t.jod(result.shortfall), t('At the tightest point', 'عند أدنى نقطة'), 'risk'],
          [t('Days below limit', 'أيام دون الحد'), result.daysBelow, t('Across six months', 'خلال ستة أشهر')],
          [t('Balance on the last day', 'الرصيد في آخر يوم'), t.jod(result.closing), t.date(model.dates.at(-1))],
        ]} />
        <div className="actions is-sticky">
          <a className="btn" href={`#/decide/${kind}`}>{t('Adjust details', 'عدّل المعلومات')}</a>
          {plan ? <button type="button" className="btn is-primary" onClick={() => setChosen(true)} disabled={chosen}>{chosen ? t('Plan selected', 'تم اختيار الخطة') : t('Choose this plan', 'اختر هذه الخطة')}</button>
            : safer && !result.isSafe && <a className="btn is-primary" href={`#/decide/${kind}?view=plan`}>{t('See recommended plan', 'اعرض الخطة المقترحة')} <Arrow /></a>}
          <a className="btn is-ghost" href={`#/compare?s=${kind}`}>{t('Compare scenarios', 'قارن السيناريوهات')} <Arrow /></a>
        </div>
      </div>
      {chosen && <p className="notice is-safe" role="status">{t('Plan selected · within your limit. Nothing was changed in your records.', 'تم اختيار الخطة · ضمن حد الأمان. لم يتغير شيء في قيودك.')}</p>}
      <section><h2>{t('Your balance over six months', 'رصيدك خلال ستة أشهر')}</h2><Chart limit={model.limit} series={series} /></section>
      <section>
        <h2>{t('Ways to stay within your limit', 'طرق للبقاء ضمن حد الأمان')}</h2>
        <div className="columns-3">
          {options.map((o) => (
            <div key={o.id} className={o === safer ? 'card is-picked' : 'card'}>
              <small className="eyebrow">{o === safer ? t('RECOMMENDED', 'الخيار المقترح') : t('ALSO POSSIBLE', 'خيار آخر')}</small>
              <strong>{o.title}</strong><p>{o.note}</p>
              <p className={o.result.isSafe ? 'is-safe' : 'is-risk'}>{t(`Lowest balance ${t.jod(o.result.lowestDay.balance)}`, `أدنى رصيد ${t.jod(o.result.lowestDay.balance)}`)}</p>
              {o === safer && !plan && <a className="text-link" href={`#/decide/${kind}?view=plan`}>{t('View this plan', 'اعرض الخطة')} <Arrow /></a>}
            </div>
          ))}
        </div>
      </section>
      <Disclosure title={`${t('Advanced analysis', 'تحليل متقدم')} · ${t('Scenario comparison, stress test and return', 'مقارنة السيناريوهات واختبار التحمّل والعائد')}`}>
        <div className="split">
          <Rows title={t('Scenario comparison · lowest balance', 'مقارنة السيناريوهات · أدنى رصيد')} items={[
            { title: t('Current situation', 'الوضع الحالي'), value: t.jod(model.base.lowestDay.balance) },
            { title: originalName, value: t.jod(original.lowestDay.balance), tone: original.isSafe ? 'safe' : 'risk' },
            ...options.filter((o) => o.result !== model.base).map((o) => ({ title: o.title, value: t.jod(o.result.lowestDay.balance), tone: o.result.isSafe ? 'safe' : 'risk' })),
          ]} />
          <div className="stack">
            <div className="card"><strong>{t('Reverse stress test', 'اختبار التحمّل العكسي')}</strong><small>{t('Largest one-off payment today', 'أكبر دفعة لمرة واحدة اليوم')}</small><b className="big">{t.jod(Math.max(0, model.base.lowestDay.balance - model.limit))}</b></div>
            {kind === 'equipment' && <div className="card"><strong>{t('Return on investment', 'العائد على الاستثمار')}</strong><small>{t('Extra profit to repay it in 12 months', 'الربح الإضافي لاستردادها خلال 12 شهراً')}</small><b className="big">{t(`${t.jod(amount(form.cost) / 12)} a month`, `${t.jod(amount(form.cost) / 12)} شهرياً`)}</b></div>}
            <Empty title={t('Range of outcomes not shown', 'نطاق النتائج غير معروض')} note={t('Not available yet', 'غير متاح بعد')} />
          </div>
        </div>
        <a className="text-link" href="#/try-decision">{t('Open the full decision workspace', 'افتح مساحة القرارات الكاملة')} <Arrow /></a>
      </Disclosure>
    </div>
  );
}

export function Comparison({ subject, model }) {
  const t = useT();
  const [kind, setKind] = useState(['equipment', 'hiring', 'cheque'].includes(subject) ? subject : 'equipment');
  const [saved] = useDecisionForm(kind, model);
  const example = examples(t, model, false)[kind];
  const complete = kind === 'cheque' ? chequeSet(model, saved).length : amount(saved.cost);
  const { original, originalName, options } = scenarios(kind, model, complete ? saved : example, t);
  const alternative = options.find((o) => o.result.isSafe && o.result !== model.base) ?? options[0];
  const cases = [[t('Current situation', 'الوضع الحالي'), model.base], [originalName, original], [alternative.title, alternative.result]];
  const risk = (r) => <Pill tone={!r.isSafe ? 'risk' : r.lowestDay.balance - model.limit < 500 * FILS ? 'caution' : 'safe'}>{r.isSafe ? t('Within your limit', 'ضمن حد الأمان') : t('Breaks your limit', 'يتجاوز حد الأمان')}</Pill>;
  const line = (key, label, read) => ({ key, label, a: read(cases[0][1]), b: read(cases[1][1]), c: read(cases[2][1]) });
  const rows = [
    line('risk', t('Financial risk', 'المخاطرة المالية'), risk),
    line('low', t('Lowest projected balance', 'أدنى رصيد متوقع'), (r) => <b className={`big ${r.isSafe ? '' : 'is-risk'}`}>{t.jod(r.lowestDay.balance)}</b>),
    line('short', t('Maximum shortfall', 'أقصى نقص'), (r) => t.jod(r.shortfall)),
    line('days', t('Days below safety limit', 'أيام دون حد الأمان'), (r) => r.daysBelow),
    line('end', t('Balance at the end', 'الرصيد في النهاية'), (r) => t.jod(r.closing)),
  ];
  return (
    <div className="stack">
      <PageHead title={t('Compare your options', 'قارن خياراتك')} note={t('The same decision, against not taking it at all.', 'القرار نفسه مقارنةً بعدم اتخاذه.')} back="#/decide" backLabel={t('Decision Lab', 'مختبر القرارات')} />
      <div className="chips" role="group" aria-label={t('Decision', 'القرار')}>
        {[['equipment', t('Equipment', 'معدّات')], ['hiring', t('Hiring', 'توظيف')], ['cheque', t('Bounced cheque', 'شيك مرتجع')]].map(([k, name]) => <button key={k} type="button" aria-pressed={k === kind} onClick={() => setKind(k)}>{name}</button>)}
      </div>
      {!complete && <p className="notice is-caution">{t('Showing example figures. Fill in your own in the Decision Lab.', 'هذه أرقام مثال. أدخل أرقامك في مختبر القرارات.')}</p>}
      <Table columns={[[t('Scenario', 'السيناريو'), 'label'], [cases[0][0], 'a'], [cases[1][0], 'b'], [cases[2][0], 'c', 'is-picked']]} rows={rows} />
      <section><h2>{t('All three, side by side', 'الثلاثة معاً')}</h2>
        <Chart limit={model.limit} series={cases.map(([name, r], i) => ({ name, days: r.dailyBalances, tone: ['main', 'risk', 'safe'][i] }))} />
      </section>
    </div>
  );
}
