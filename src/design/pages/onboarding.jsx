import { useEffect, useState } from 'react';
import { Bars } from '../chart.jsx';
import { parseDinars } from '../../money/money.js';
import { createEmptyBusiness, hasNumbers } from '../../storage/empty-business.js';
import { buildModel, monthRows, useStored, useT } from '../lib.js';
import { Arrow, Field, Metrics, Rows } from '../ui.jsx';
import { Mark } from '../../shell/app-shell.jsx';
import { LanguageButton } from './public.jsx';
import { emptyProfile, industries } from './settings.jsx';

const blank = { step: 0, business: '', industry: 'bakery', cash: '', limit: '', sales: '', rent: '', salaries: '', utilities: '', supplier: '', other: '' };

export function businessFrom(answers, t) {
  const fils = (text) => parseDinars(text || '0').fils ?? 0;
  const business = { ...createEmptyBusiness(), cashAtStart: fils(answers.cash), safetyLimit: fils(answers.limit) };
  const items = [
    ['sales', 'in', t('Sales', 'المبيعات'), 25], ['rent', 'out', t('Rent', 'الإيجار'), 1], ['salaries', 'out', t('Salaries', 'الرواتب'), business.salaryDay],
    ['utilities', 'out', t('Utilities', 'الخدمات'), 10], ['supplier', 'out', t('Suppliers', 'الموردون'), 15], ['other', 'out', t('Other costs', 'مصاريف أخرى'), 20],
  ];
  business.regularItems = items.filter(([key]) => fils(answers[key]) > 0)
    .map(([key, direction, name, dayOfMonth]) => ({ id: `setup-${key}`, name, direction, amount: fils(answers[key]), howOften: 'once-a-month', dayOfMonth }));
  return business;
}

// A phone asks for less: no welcome, no list of payments, and one line for other costs.
const PHONE_STEPS = [1, 2, 3, 5];

function usePhone() {
  const [phone, setPhone] = useState(() => window.matchMedia('(max-width: 767px)').matches);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 767px)');
    const change = () => setPhone(query.matches);
    query.addEventListener('change', change);
    return () => query.removeEventListener('change', change);
  }, []);
  return phone;
}

export function Onboarding({ business, onBusinessChange, onLoadDemo }) {
  const t = useT();
  const [answers, setAnswers] = useStored('kashif-onboarding', blank);
  const [profile, setProfile] = useStored('kashif-profile', emptyProfile);
  const [tried, setTried] = useState(false);
  const [later, setLater] = useState(false);
  const phone = usePhone();
  const step = phone ? PHONE_STEPS.find((s) => s >= answers.step) ?? 5 : answers.step;
  const count = phone ? PHONE_STEPS.length : 6;
  const position = phone ? PHONE_STEPS.indexOf(step) : step;
  const after = (from) => (phone ? PHONE_STEPS[PHONE_STEPS.indexOf(from) + 1] : from + 1);
  const before = phone ? PHONE_STEPS[position - 1] : step - 1;
  const set = (key) => (e) => setAnswers({ ...answers, [key]: e.target.value });
  const move = (next) => { setTried(false); setAnswers({ ...answers, step: next }); };
  const bad = (key) => answers[key] !== '' && parseDinars(answers[key]).fils === undefined;
  const names = [t('Welcome', 'أهلاً'), t('Your business', 'مشروعك'), t('Money today', 'نقدك اليوم'), t('Monthly money', 'المبالغ الشهرية'), t('Upcoming payments', 'الدفعات القادمة'), t('First forecast', 'أول توقع')];
  const problem = {
    1: !answers.business.trim(),
    2: !answers.cash || !answers.limit || bad('cash') || bad('limit'),
    3: ['sales', 'rent', 'salaries', 'utilities', 'supplier', 'other'].some(bad),
  }[step];
  const next = () => { setTried(true); if (!problem) move(after(step)); };
  const amount = (key, label, hint) => <Field label={label} unit={t('JOD', 'دينار')} inputMode="decimal" placeholder="0" value={answers[key]} onChange={set(key)} hint={hint} error={bad(key) && t('Use digits only', 'استخدم الأرقام فقط')} />;
  const result = step === 5 ? buildModel(businessFrom(answers, t), t.language) : null;
  const finish = () => {
    setProfile({ ...profile, business: answers.business.trim(), industry: answers.industry });
    onBusinessChange(businessFrom(answers, t));
    setAnswers(blank);
    window.location.hash = '#/today';
  };

  return (
    <div className="onboarding">
      <aside>
        <a className="brand" href="#/"><Mark /> <strong>{t('Kashif', 'كاشف')}</strong></a>
        <ol>{names.map((name, i) => <li key={name} aria-current={i === step ? 'step' : undefined} className={i < step ? 'is-done' : undefined}><b>{i < step ? '✓' : i + 1}</b>{name}</li>)}</ol>
      </aside>
      <main>
        <div className="section-head">
          <span className="quiet">{t(`Step ${position + 1} of ${count}`, `الخطوة ${position + 1} من ${count}`)}</span>
          <span className="actions">
            <LanguageButton />
            <button type="button" className="btn is-ghost" onClick={() => setLater(true)}>{t('Save and continue later', 'احفظ وأكمل لاحقاً')}</button>
          </span>
        </div>
        <progress max={count} value={position + 1} aria-label={t('Progress', 'التقدم')} />
        {later ? (
          <div className="stack">
            <h1>{t('Saved for later', 'حُفظ لوقت لاحق')}</h1>
            <p className="quiet">{t('Your answers stay in this browser.', 'تبقى إجاباتك في هذا المتصفح.')}</p>
            <div className="actions"><button type="button" className="btn is-primary" onClick={() => setLater(false)}>{t('Continue now', 'أكمل الآن')}</button><a className="btn" href="#/">{t('Leave', 'خروج')}</a></div>
          </div>
        ) : (
          <form className="stack" noValidate onSubmit={(e) => { e.preventDefault(); if (step === 5) finish(); else next(); }}>
            {step === 0 && <><h1>{t('Welcome to Kashif', 'أهلاً بك في كاشف')}</h1><p className="quiet">{t('A few questions, then your first six-month forecast.', 'بضعة أسئلة ثم أول توقع لستة أشهر.')}</p></>}
            {step === 1 && <><h1>{phone ? t('About your business', 'عن مشروعك') : t('Your business', 'مشروعك')}</h1>
              <Field label={t('Business name', 'اسم المشروع')} placeholder={t('e.g. Al Noor Workshop', 'مثال: ورشة النور')} value={answers.business} onChange={set('business')} error={tried && problem && t('Enter a business name to continue', 'أدخل اسم المشروع للمتابعة')} />
              <Field label={t('Industry', 'القطاع')} options={industries(t)} value={answers.industry} onChange={set('industry')} />
              <Field label={t('Currency', 'العملة')} options={[['jod', t('Jordanian dinar (JOD)', 'دينار أردني')]]} /></>}
            {step === 2 && <><h1>{phone ? t('Your money today', 'نقدك الحالي') : t('Money today', 'نقدك اليوم')}</h1>
              {amount('cash', t('Cash you can use now', 'النقد المتاح لك الآن'), t('Cash and bank together', 'النقد والبنك معاً'))}
              {phone ? amount('limit', t('Lowest balance you accept', 'أدنى رصيد تقبله'), t('Kashif warns you before this', 'ينبّهك كاشف قبله')) : amount('limit', t('Safety limit', 'حد الأمان'), t('The smallest balance you accept', 'أدنى رصيد تقبله'))}
              {tried && problem && <p className="is-risk" role="alert">{t('Enter an amount, or 0.', 'أدخل مبلغاً أو 0.')}</p>}</>}
            {step === 3 && <><h1>{phone ? t('Money in and out each month', 'الداخل والخارج كل شهر') : t('Monthly money', 'المبالغ الشهرية')}</h1><p className="quiet">{t('Rough figures are fine. You can change them later.', 'الأرقام التقريبية تكفي ويمكنك تعديلها لاحقاً.')}</p>
              {amount('sales', t('Average sales', 'متوسط المبيعات'))}{amount('rent', t('Rent', 'الإيجار'))}{amount('salaries', t('Salaries', 'الرواتب'))}{!phone && <>{amount('utilities', t('Utilities', 'الخدمات'))}{amount('supplier', t('Supplier payments', 'دفعات الموردين'))}</>}{amount('other', phone ? t('Other costs', 'مصاريف أخرى') : t('Other (optional)', 'أخرى (اختياري)'))}</>}
            {step === 4 && <><h1>{t('Upcoming payments', 'الدفعات القادمة')}</h1><p className="quiet">{t('You can add cheques now or after your first forecast.', 'يمكنك إضافة الشيكات الآن أو بعد أول توقع.')}</p>
              <Rows items={[t('Incoming cheques', 'شيكات واردة'), t('Outgoing cheques', 'شيكات صادرة'), t('Money owed to you', 'ذمم لك'), t('Money you owe', 'ذمم عليك')].map((title) => ({ title, detail: t('None added', 'لم يُضف شيء'), value: '—' }))} /></>}
            {result && !phone && <><h1>{t(`${t.jod(result.base.closing)} on ${t.day(result.dates.at(-1))}`, `${t.jod(result.base.closing)} في ${t.day(result.dates.at(-1))}`)}</h1>
              <p className="quiet">{t('Your first forecast, from the figures you gave.', 'أول توقع لك من الأرقام التي أدخلتها.')}</p>
              <Metrics big items={[[t('Starting', 'البداية'), t.jod(result.opening)], [t('Lowest', 'الأدنى'), t.jod(result.base.lowestDay.balance), t.date(result.base.lowestDay.date), result.base.isSafe ? null : 'risk'], [t('Safety limit', 'حد الأمان'), t.jod(result.limit)]]} /></>}
            {result && phone && <FirstForecast result={result} />}
            <div className="actions is-sticky">
              {step === 5 ? <button type="submit" className="btn is-primary">{t('Open my dashboard', 'افتح لوحة التحكم')} <Arrow /></button>
                : <button type="submit" className="btn is-primary">{step === 0 ? t('Start', 'ابدأ') : phone && step === 3 ? t('See my forecast', 'اعرض توقعي') : t('Continue', 'متابعة')} <Arrow /></button>}
              {phone && step === 3 && <button type="button" className="btn is-ghost" onClick={() => move(5)}>{t('Skip for now', 'تخطَّ الآن')}</button>}
              {phone && step === 5 && !hasNumbers(business) && <button type="button" className="btn is-ghost" onClick={() => { onLoadDemo(); window.location.hash = '#/today'; }}>{t('Explore the demo business', 'استكشف المشروع التجريبي')}</button>}
              {before !== undefined && <button type="button" className="btn is-ghost" onClick={() => move(before)}>{t('Back', 'رجوع')}</button>}
            </div>
          </form>
        )}
      </main>
    </div>
  );
}

function FirstForecast({ result }) {
  const t = useT();
  const months = monthRows(result);
  const holds = months.every((m) => m.end >= result.limit);
  return (
    <>
      <h1>{t('Your first forecast is ready', 'توقعك الأول جاهز')}</h1>
      <Metrics big items={[[t(`Expected balance on ${t.day(result.dates.at(-1))}`, `الرصيد المتوقع في ${t.day(result.dates.at(-1))}`), t.jod(result.base.closing),
        holds ? t(`Stays above your ${t.jod(result.limit)} limit every month end.`, `يبقى فوق حد ${t.jod(result.limit)} في نهاية كل شهر.`)
          : t(`Goes below your ${t.jod(result.limit)} limit.`, `ينزل تحت حد ${t.jod(result.limit)}.`), holds ? null : 'risk']]} />
      <div className="reveal"><Bars items={months.map((m) => ({ label: t.shortMonth(m.month), value: m.end, text: t.num(m.end) }))} /></div>
      <Rows items={months.map((m) => ({ key: m.month, title: t.month(m.month), value: t.jod(m.end) }))} />
    </>
  );
}
