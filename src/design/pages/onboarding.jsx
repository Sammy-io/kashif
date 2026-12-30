import { useState } from 'react';
import { parseDinars } from '../../money/money.js';
import { createEmptyBusiness } from '../../storage/empty-business.js';
import { buildModel, useStored, useT } from '../lib.js';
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

export function Onboarding({ onBusinessChange }) {
  const t = useT();
  const [answers, setAnswers] = useStored('kashif-onboarding', blank);
  const [profile, setProfile] = useStored('kashif-profile', emptyProfile);
  const [tried, setTried] = useState(false);
  const [later, setLater] = useState(false);
  const step = answers.step;
  const set = (key) => (e) => setAnswers({ ...answers, [key]: e.target.value });
  const move = (next) => { setTried(false); setAnswers({ ...answers, step: next }); };
  const bad = (key) => answers[key] !== '' && parseDinars(answers[key]).fils === undefined;
  const names = [t('Welcome', 'أهلاً'), t('Your business', 'مشروعك'), t('Money today', 'نقدك اليوم'), t('Monthly money', 'المبالغ الشهرية'), t('Upcoming payments', 'الدفعات القادمة'), t('First forecast', 'أول توقع')];
  const problem = {
    1: !answers.business.trim(),
    2: !answers.cash || !answers.limit || bad('cash') || bad('limit'),
    3: ['sales', 'rent', 'salaries', 'utilities', 'supplier', 'other'].some(bad),
  }[step];
  const next = () => { setTried(true); if (!problem) move(step + 1); };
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
          <span className="quiet">{t(`Step ${step + 1} of 6`, `الخطوة ${step + 1} من 6`)}</span>
          <span className="actions">
            <LanguageButton />
            <button type="button" className="btn is-ghost" onClick={() => setLater(true)}>{t('Save and continue later', 'احفظ وأكمل لاحقاً')}</button>
          </span>
        </div>
        <progress max="6" value={step + 1} aria-label={t('Progress', 'التقدم')} />
        {later ? (
          <div className="stack">
            <h1>{t('Saved for later', 'حُفظ لوقت لاحق')}</h1>
            <p className="quiet">{t('Your answers stay in this browser.', 'تبقى إجاباتك في هذا المتصفح.')}</p>
            <div className="actions"><button type="button" className="btn is-primary" onClick={() => setLater(false)}>{t('Continue now', 'أكمل الآن')}</button><a className="btn" href="#/">{t('Leave', 'خروج')}</a></div>
          </div>
        ) : (
          <form className="stack" noValidate onSubmit={(e) => { e.preventDefault(); if (step === 5) finish(); else next(); }}>
            {step === 0 && <><h1>{t('Welcome to Kashif', 'أهلاً بك في كاشف')}</h1><p className="quiet">{t('A few questions, then your first six-month forecast.', 'بضعة أسئلة ثم أول توقع لستة أشهر.')}</p></>}
            {step === 1 && <><h1>{t('Your business', 'مشروعك')}</h1>
              <Field label={t('Business name', 'اسم المشروع')} placeholder={t('e.g. Al Noor Workshop', 'مثال: ورشة النور')} value={answers.business} onChange={set('business')} error={tried && problem && t('Enter a business name to continue', 'أدخل اسم المشروع للمتابعة')} />
              <Field label={t('Industry', 'القطاع')} options={industries(t)} value={answers.industry} onChange={set('industry')} />
              <Field label={t('Currency', 'العملة')} options={[['jod', t('Jordanian dinar (JOD)', 'دينار أردني')]]} /></>}
            {step === 2 && <><h1>{t('Money today', 'نقدك اليوم')}</h1>
              {amount('cash', t('Cash you can use now', 'النقد المتاح لك الآن'), t('Cash and bank together', 'النقد والبنك معاً'))}
              {amount('limit', t('Safety limit', 'حد الأمان'), t('The smallest balance you accept', 'أدنى رصيد تقبله'))}
              {tried && problem && <p className="is-risk" role="alert">{t('Enter both amounts to continue', 'أدخل المبلغين للمتابعة')}</p>}</>}
            {step === 3 && <><h1>{t('Monthly money', 'المبالغ الشهرية')}</h1><p className="quiet">{t('Rough figures are fine. You can change them later.', 'الأرقام التقريبية تكفي ويمكنك تعديلها لاحقاً.')}</p>
              {amount('sales', t('Average sales', 'متوسط المبيعات'))}{amount('rent', t('Rent', 'الإيجار'))}{amount('salaries', t('Salaries', 'الرواتب'))}{amount('utilities', t('Utilities', 'الخدمات'))}{amount('supplier', t('Supplier payments', 'دفعات الموردين'))}{amount('other', t('Other (optional)', 'أخرى (اختياري)'))}</>}
            {step === 4 && <><h1>{t('Upcoming payments', 'الدفعات القادمة')}</h1><p className="quiet">{t('You can add cheques now or after your first forecast.', 'يمكنك إضافة الشيكات الآن أو بعد أول توقع.')}</p>
              <Rows items={[t('Incoming cheques', 'شيكات واردة'), t('Outgoing cheques', 'شيكات صادرة'), t('Money owed to you', 'ذمم لك'), t('Money you owe', 'ذمم عليك')].map((title) => ({ title, detail: t('None added', 'لم يُضف شيء'), value: '—' }))} /></>}
            {result && <><h1>{t(`${t.jod(result.base.closing)} on ${t.day(result.dates.at(-1))}`, `${t.jod(result.base.closing)} في ${t.day(result.dates.at(-1))}`)}</h1>
              <p className="quiet">{t('Your first forecast, from the figures you gave.', 'أول توقع لك من الأرقام التي أدخلتها.')}</p>
              <Metrics big items={[[t('Starting', 'البداية'), t.jod(result.opening)], [t('Lowest', 'الأدنى'), t.jod(result.base.lowestDay.balance), t.date(result.base.lowestDay.date), result.base.isSafe ? null : 'risk'], [t('Safety limit', 'حد الأمان'), t.jod(result.limit)]]} /></>}
            <div className="actions is-sticky">
              {step === 5 ? <button type="submit" className="btn is-primary">{t('Open my dashboard', 'افتح لوحة التحكم')} <Arrow /></button>
                : <button type="submit" className="btn is-primary">{step === 0 ? t('Start', 'ابدأ') : t('Continue', 'متابعة')} <Arrow /></button>}
              {step > 0 && <button type="button" className="btn is-ghost" onClick={() => move(step - 1)}>{t('Back', 'رجوع')}</button>}
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
