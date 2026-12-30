import { useState } from 'react';
import { useLanguage } from '../../language/language-context.jsx';
import { createAmmanBakery } from '../../demo/amman-bakery.js';
import { Bars, Chart } from '../chart.jsx';
import { buildModel, FILS, useStored, useT } from '../lib.js';
import { Arrow, Choices, Disclosure, Field, Pill } from '../ui.jsx';
import { exampleCases } from './dashboard.jsx';
import { Mark } from '../../shell/app-shell.jsx';

export function LanguageButton() {
  const { language, setLanguage } = useLanguage();
  const other = language === 'ar' ? 'en' : 'ar';
  return <button type="button" className="btn is-ghost" lang={other} onClick={() => setLanguage(other)}>{other === 'ar' ? 'العربية' : 'English'}</button>;
}

function Brand() {
  const t = useT();
  return <a className="brand" href="#/"><Mark /> <strong>{t('Kashif', 'كاشف')}</strong></a>;
}

// Section links scroll in place, because the address after # already names the page.
const scrollTo = (id) => () => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

function Footer() {
  const t = useT();
  return (
    <footer className="site-footer">
      <Brand />
      <p className="quiet">{t('Know before you spend.', 'اعرف قبل أن تصرف.')}</p>
      <nav><a href="#/privacy">{t('Privacy', 'الخصوصية')}</a><a href="#/terms">{t('Terms', 'الشروط')}</a><a href="#/contact">{t('Contact', 'تواصل معنا')}</a></nav>
      <small className="quiet">{t('All figures are placeholders from an illustrative example.', 'جميع الأرقام افتراضية من مثال توضيحي.')}</small>
    </footer>
  );
}

export function Landing() {
  const t = useT();
  const model = buildModel(createAmmanBakery(t.language), t.language);
  const cases = exampleCases(model);
  const [way, setWay] = useState('once');
  const [menu, setMenu] = useState(false);
  const options = {
    once: [t('Pay upfront', 'دفعة واحدة'), cases.upfront],
    split: [t('3 instalments', '3 دفعات'), cases.split],
    keep: [t('Keep current plan', 'الخطة الحالية'), model.base],
  };
  const [name, result] = options[way];
  const links = [['product', t('Product', 'المنتج')], ['how', t('How it works', 'كيف يعمل')], ['features', t('Features', 'المزايا')], ['faq', t('FAQ', 'الأسئلة الشائعة')]];
  const faq = [
    [t('How does Kashif work?', 'كيف يعمل كاشف؟'), t('You enter your cash, your recurring money and your cheques. Kashif lays them out day by day for six months and shows the lowest point, with and without the decision you are testing.', 'تُدخل نقدك ومبالغك المتكررة وشيكاتك، فيرتبها كاشف يوماً بيوم لستة أشهر ويُظهر أدنى نقطة، مع القرار الذي تختبره ومن دونه.')],
    [t('Do I need accounting experience?', 'هل أحتاج إلى خبرة محاسبية؟'), t('No. You answer in plain words and amounts.', 'لا. تجيب بكلمات بسيطة ومبالغ.')],
    [t('How is the forecast calculated?', 'كيف تُحسب التوقعات؟'), t('It is arithmetic on what you entered: each payment on its date. Nothing is guessed.', 'هي حساب مباشر على ما أدخلته: كل دفعة في تاريخها، دون تخمين.')],
    [t('What happens if a cheque bounces?', 'ماذا يحدث عند ارتجاع شيك؟'), t('Kashif removes that money from the forecast and shows the new lowest balance.', 'يحذف كاشف المبلغ من التوقع ويعرض أدنى رصيد جديد.')],
    [t('Can I import my sales?', 'هل أستطيع استيراد مبيعاتي؟'), t('Sales history from a CSV file is planned. You can preview it in the app.', 'استيراد سجل المبيعات من ملف CSV ضمن الخطة، ويمكنك معاينته في التطبيق.')],
    [t('Which languages are supported?', 'ما اللغات المدعومة؟'), t('Arabic and English.', 'العربية والإنجليزية.')],
    [t('What happens to my financial data?', 'ماذا يحدث لبياناتي المالية؟'), t('In this version your numbers stay in your browser.', 'في هذه النسخة تبقى أرقامك في متصفحك.')],
  ];
  const questions = [
    [t('Can I afford it?', 'هل أقدر على تكلفته؟'), t('Before you buy a machine or a vehicle', 'قبل شراء آلة أو مركبة')],
    [t('Should I pay in instalments?', 'هل أدفع على أقساط؟'), t('See what each payment plan leaves you', 'اعرف ما تتركه لك كل خطة دفع')],
    [t('Can I hire now?', 'هل أوظّف الآن؟'), t('A salary repeats every month', 'الراتب يتكرر كل شهر')],
    [t('What if a cheque bounces?', 'ماذا لو ارتجع شيك؟'), t('Know the gap before it happens', 'اعرف العجز قبل أن يحدث')],
    [t('When is my tightest day?', 'متى أضيق يوم عندي؟'), t('Plan around it', 'خطط حوله')],
    [t('How much room do I have?', 'ما هامش الأمان لدي؟'), t('Above the limit you choose', 'فوق الحد الذي تختاره')],
  ];
  return (
    <div className="site">
      <header className="site-header">
        <Brand />
        <button type="button" className="btn is-ghost menu-button" aria-expanded={menu} onClick={() => setMenu(!menu)}>{t('Menu', 'القائمة')} ☰</button>
        <nav className={menu ? 'is-open' : undefined}>
          {links.map(([id, label]) => <button key={id} type="button" className="btn is-ghost" onClick={() => { setMenu(false); scrollTo(id)(); }}>{label}</button>)}
          <LanguageButton />
          <a className="btn is-ghost" href="#/sign-in">{t('Sign in', 'تسجيل الدخول')}</a>
          <a className="btn is-primary" href="#/sign-up">{t('Get started', 'ابدأ الآن')}</a>
        </nav>
      </header>
      <main>
        <section className="hero" id="product">
          <div>
            <h1>{t('Know before you spend.', 'اعرف قبل أن تصرف.')}</h1>
            <p className="quiet">{t('Kashif shows what a purchase, a hire or a bounced cheque does to your cash, before you commit.', 'يُظهر كاشف أثر الشراء أو التوظيف أو الشيك المرتجع على سيولتك قبل أن تلتزم.')}</p>
            <div className="actions"><a className="btn is-primary" href="#/sign-up">{t('Get started', 'ابدأ الآن')} <Arrow /></a><a className="btn" href="#/today?demo">{t('Try the demo', 'جرّب المثال')}</a></div>
          </div>
          <div className="card hero-card">
            <small className="quiet">{t('Amman Bakery · a 4,500 JOD oven · illustrative', 'مخبز عمّان · فرن بـ 4,500 دينار · مثال توضيحي')}</small>
            <Choices kind="segmented" label={t('Payment plan', 'خطة الدفع')} value={way} onChange={setWay} options={Object.entries(options).map(([k, [label]]) => [k, label])} />
            <b className={`big ${result.isSafe ? '' : 'is-risk'}`}>{t.jod(result.lowestDay.balance)}</b>
            <Pill tone={result.isSafe ? 'safe' : 'risk'}>{result.isSafe ? t('Within your limit', 'ضمن حد الأمان') : t('Breaks your limit', 'يتجاوز حد الأمان')}</Pill>
            <Chart limit={model.limit} legend={false} height={160} series={[{ name, days: result.dailyBalances, tone: result.isSafe ? 'safe' : 'risk' }]} />
            {way === 'once' && <button type="button" className="hero-hint" onClick={() => setWay('split')}><small>{t('Recommended alternative', 'البديل المقترح')}</small><strong>{t(`3 instalments · lowest ${t.num(cases.split.lowestDay.balance)}`, `3 دفعات · أدنى رصيد ${t.num(cases.split.lowestDay.balance)}`)}</strong></button>}
          </div>
        </section>

        <section className="inverse-band">
          <h2>{t('One oven. Three ways to pay.', 'فرن واحد. ثلاث طرق للدفع.')}</h2>
          <div className="columns-3">
            {Object.entries(options).map(([key, [label, r]]) => (
              <div key={key}>
                <h3>{label}</h3>
                <Bars items={model.months.map((m) => ({ label: t.shortMonth(m), value: Math.min(...r.dailyBalances.filter((d) => d.date.startsWith(m)).map((d) => d.balance)) }))} />
                <p><strong>{t.jod(r.lowestDay.balance)}</strong> · {r.isSafe ? t('above the safety limit', 'فوق حد الأمان') : t('below the safety limit', 'تحت حد الأمان')}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="how">
          <h2>{t('How it works', 'كيف يعمل')}</h2>
          <ol className="columns-3 steps-big">
            <li><b>01</b><h3>{t('Add your numbers', 'أضف أرقامك')}</h3><p>{t('Cash today, money that repeats, and your cheques.', 'نقدك اليوم ومبالغك المتكررة وشيكاتك.')}</p></li>
            <li><b>02</b><h3>{t('Try a decision', 'جرّب قراراً')}</h3><p>{t('Buy, hire, or see a cheque bounce.', 'اشترِ أو وظّف أو شاهد شيكاً يرتجع.')}</p></li>
            <li><b>03</b><h3>{t('Choose with the numbers', 'قرّر بالأرقام')}</h3><p>{t('Compare the plans and pick the safer one.', 'قارن الخطط واختر الأكثر أماناً.')}</p></li>
          </ol>
        </section>

        <section id="features">
          <h2>{t('Everything a decision touches', 'كل ما يمسّه القرار')}</h2>
          <div className="columns-3">
            <div className="card is-wide"><strong>{t('Six-month forecast', 'توقع لستة أشهر')}</strong><Chart limit={model.limit} legend={false} height={180} series={[{ name: t('Forecast', 'التوقع'), days: model.base.dailyBalances, tone: 'main' }]} /></div>
            <div className="card"><strong>{t('Cheque timeline', 'جدول الشيكات')}</strong>{model.business.checks.slice(0, 4).map((c) => <p key={c.id} className="section-head"><span>{t.day(c.date)} · {c.who}</span><b>{t.num(c.amount)}</b></p>)}</div>
            <div className="card"><strong>{t('Decision simulation', 'محاكاة القرار')}</strong><p>{t('Buy equipment', 'شراء معدّات')}</p><p>{t('Hire an employee', 'توظيف موظف')}</p><p>{t('Bounced cheque', 'شيك مرتجع')}</p></div>
            <div className="card"><strong>{t('Safer alternatives', 'بدائل أكثر أماناً')}</strong><p>{t(`Pay in 3 × ${t.num(cases.price / 3)}`, `ادفع على 3 × ${t.num(cases.price / 3)}`)}</p><p>{t('Stagger the hires', 'وظّف على مرحلتين')}</p><p>{t('Collect part early', 'حصّل جزءاً مبكراً')}</p></div>
            <div className="card"><strong>{t('Sales history', 'سجل المبيعات')}</strong><p className="quiet">{t('Planned', 'ضمن الخطة')}</p></div>
            <div className="card"><strong>{t('Stress testing', 'اختبار التحمّل')}</strong><p className="quiet">{t('Planned', 'ضمن الخطة')}</p></div>
          </div>
        </section>

        <section>
          <h2>{t('Questions owners ask before they pay', 'أسئلة يطرحها أصحاب المشاريع قبل الدفع')}</h2>
          <ul className="columns-3 question-list">{questions.map(([q, note]) => <li key={q}><h3>{q}</h3><p className="quiet">{note}</p></li>)}</ul>
        </section>

        <section id="faq">
          <h2>{t('Frequently asked questions', 'الأسئلة الشائعة')}</h2>
          {faq.map(([q, a]) => <Disclosure key={q} title={q}><p>{a}</p></Disclosure>)}
        </section>

        <section className="inverse-band is-centered">
          <h2>{t('Decide with the numbers in front of you.', 'قرّر والأرقام أمامك.')}</h2>
          <a className="btn is-inverse" href="#/sign-up">{t('Get started', 'ابدأ الآن')} <Arrow /></a>
        </section>
      </main>
      <Footer />
    </div>
  );
}

export function Legal({ page }) {
  const t = useT();
  const title = { privacy: t('Privacy', 'الخصوصية'), terms: t('Terms', 'الشروط'), contact: t('Contact', 'تواصل معنا') }[page];
  return (
    <div className="site">
      <header className="site-header"><Brand /><nav className="is-open"><LanguageButton /></nav></header>
      <main className="legal">
        <h1>{title}</h1>
        <p className="notice is-caution">{t('Placeholder page. The final text has not been written yet.', 'صفحة مؤقتة. لم يُكتب النص النهائي بعد.')}</p>
        <p><a className="text-link" href="#/"><Arrow back /> {t('Back to the home page', 'العودة إلى الصفحة الرئيسية')}</a></p>
      </main>
      <Footer />
    </div>
  );
}

function AuthFrame({ title, note, children }) {
  const t = useT();
  return (
    <div className="auth">
      <main>
        <div className="section-head"><Brand /><LanguageButton /></div>
        <div className="auth-form"><h1>{title}</h1>{note && <p className="quiet">{note}</p>}{children}</div>
      </main>
      <aside>
        <h2>{t('Know before you spend.', 'اعرف قبل أن تصرف.')}</h2>
        <div className="card">
          <small>{t('Lowest balance if you buy the oven upfront', 'أدنى رصيد لو دفعت ثمن الفرن مرة واحدة')}</small>
          <b className="big">{t('900 JOD', '900 دينار')}</b>
          <Pill tone="safe">{t('Recommended: 3 instalments · 2,050', 'المقترح: 3 دفعات · 2,050')}</Pill>
        </div>
      </aside>
    </div>
  );
}

// There is no account server yet: these forms check what was typed and move to the next screen.
function AuthForm({ fields, submit, onValid, children }) {
  const t = useT();
  const [values, setValues] = useState({});
  const [tried, setTried] = useState(false);
  const problem = ({ key, type }) => {
    const value = values[key] ?? '';
    if (type === 'email' && !/^\S+@\S+\.\S+$/.test(value)) return t('Enter a valid email', 'أدخل بريداً صحيحاً');
    if (type === 'password' && value.length < 8) return t('Use at least 8 characters', 'استخدم 8 خانات على الأقل');
    return value.trim() ? null : t('Required', 'مطلوب');
  };
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); setTried(true); if (!fields.some(problem)) onValid(values); }}>
      {fields.map((f) => <Field key={f.key} label={f.label} type={f.type} autoComplete={f.auto} dir={f.type === 'email' || f.type === 'password' ? 'ltr' : undefined} hint={f.hint} value={values[f.key] ?? ''} onChange={(e) => setValues({ ...values, [f.key]: e.target.value })} error={tried && problem(f)} />)}
      {children}
      <button type="submit" className="btn is-primary is-block">{submit}</button>
    </form>
  );
}

const go = (hash) => { window.location.hash = hash; };

export function Auth({ page, expired }) {
  const t = useT();
  const [profile, setProfile] = useStored('kashif-profile', {});
  const email = { key: 'email', label: t('Email', 'البريد الإلكتروني'), type: 'email', auto: 'email' };
  const password = (label, auto, hint) => ({ key: 'password', label, type: 'password', auto, hint });
  const back = <p><a className="text-link" href="#/sign-in"><Arrow back /> {t('Back to sign in', 'العودة لتسجيل الدخول')}</a></p>;

  if (page === 'sign-in') return (
    <AuthFrame title={t('Sign in', 'تسجيل الدخول')} note={t('Welcome back.', 'أهلاً بعودتك.')}>
      {expired && <p className="notice is-caution">{t('Your session ended. Sign in again to continue.', 'انتهت جلستك. سجّل الدخول مجدداً للمتابعة.')}</p>}
      <AuthForm fields={[email, password(t('Password', 'كلمة المرور'), 'current-password')]} submit={t('Sign in', 'تسجيل الدخول')} onValid={() => go('#/today?demo')}>
        <p><a href="#/forgot-password">{t('Forgot password?', 'نسيت كلمة المرور؟')}</a></p>
      </AuthForm>
      <p>{t('New to Kashif?', 'جديد على كاشف؟')} <a href="#/sign-up">{t('Create an account', 'أنشئ حساباً')}</a></p>
    </AuthFrame>
  );
  if (page === 'sign-up') return (
    <AuthFrame title={t('Create your account', 'أنشئ حسابك')} note={t('It takes a minute.', 'يستغرق دقيقة.')}>
      <AuthForm fields={[{ key: 'name', label: t('Your name', 'اسمك'), auto: 'name' }, email, password(t('Password', 'كلمة المرور'), 'new-password', t('At least 8 characters', '8 خانات على الأقل'))]} submit={t('Create account', 'إنشاء الحساب')}
        onValid={(v) => { setProfile({ ...profile, name: v.name, email: v.email }); go('#/verify-email'); }} />
      <p>{t('Already have an account?', 'لديك حساب؟')} <a href="#/sign-in">{t('Sign in', 'تسجيل الدخول')}</a></p>
    </AuthFrame>
  );
  if (page === 'verify-email') return (
    <AuthFrame title={expired ? t('This link has expired', 'انتهت صلاحية الرابط') : t('Check your email', 'تفقّد بريدك')}
      note={expired ? t('Ask for a new one.', 'اطلب رابطاً جديداً.') : t(`We would send a link to ${profile.email || 'your email'}. No email is sent in this version.`, `سنرسل رابطاً إلى ${profile.email || 'بريدك'}. لا يُرسل بريد في هذه النسخة.`)}>
      <div className="actions">
        {expired ? <a className="btn is-primary" href="#/verify-email">{t('Send a new link', 'أرسل رابطاً جديداً')}</a>
          : <><a className="btn is-primary" href="#/onboarding">{t('I opened the link', 'فتحت الرابط')} <Arrow /></a><a className="btn is-ghost" href="#/verify-email?expired">{t('My link did not work', 'الرابط لا يعمل')}</a></>}
      </div>
      {back}
    </AuthFrame>
  );
  if (page === 'forgot-password') return (
    <AuthFrame title={expired ? t('Check your email', 'تفقّد بريدك') : t('Forgot your password?', 'نسيت كلمة المرور؟')}
      note={expired ? t('If an account exists, a reset link is on its way. No email is sent in this version.', 'إذا وُجد حساب فسيصلك رابط التغيير. لا يُرسل بريد في هذه النسخة.') : t('Enter your email and we send a reset link.', 'أدخل بريدك لنرسل رابط التغيير.')}>
      {expired ? <a className="btn is-primary" href="#/reset-password">{t('Open the reset link', 'افتح رابط التغيير')} <Arrow /></a>
        : <AuthForm fields={[email]} submit={t('Send reset link', 'أرسل رابط التغيير')} onValid={() => go('#/forgot-password?sent')} />}
      {back}
    </AuthFrame>
  );
  return (
    <AuthFrame title={expired ? t('Password updated', 'تم تغيير كلمة المرور') : t('Choose a new password', 'اختر كلمة مرور جديدة')} note={expired ? t('Sign in with your new password.', 'سجّل الدخول بكلمتك الجديدة.') : null}>
      {expired ? <a className="btn is-primary" href="#/sign-in">{t('Sign in', 'تسجيل الدخول')}</a>
        : <AuthForm fields={[password(t('New password', 'كلمة المرور الجديدة'), 'new-password', t('At least 8 characters', '8 خانات على الأقل'))]} submit={t('Save password', 'حفظ كلمة المرور')} onValid={() => go('#/reset-password?done')} />}
      {back}
    </AuthFrame>
  );
}
