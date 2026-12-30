import { useState } from 'react';
import { useLanguage } from '../../language/language-context.jsx';
import { applyTheme, loadTheme, saveTheme } from '../../theme/theme.js';
import { parseDinars } from '../../money/money.js';
import { FILS, useStored, useT } from '../lib.js';
import { Arrow, Choices, Dialog, Field, PageHead, Rows, Toggle, useToast } from '../ui.jsx';

export const emptyProfile = { name: '', email: '', phone: '', business: '', city: '', industry: 'bakery', precision: 'whole', week: 'sun' };
export const industries = (t) => [['bakery', t('Bakery', 'مخبز')], ['shop', t('Shop', 'محل')], ['food', t('Food and drink', 'مطاعم ومشروبات')], ['workshop', t('Workshop', 'ورشة')], ['other', t('Other', 'أخرى')]];

export function Settings({ section = 'personalization', business, model, onBusinessChange, onStartAgain, onLoadDemo }) {
  const t = useT();
  const { language, setLanguage } = useLanguage();
  const [profile, setProfile] = useStored('kashif-profile', emptyProfile);
  const [prefs, setPrefs] = useStored('kashif-prefs', { reduceMotion: false, cheque: true, limit: true, monthly: false });
  const [draft, setDraft] = useState({});
  const [theme, setTheme] = useState(loadTheme);
  const [asking, setAsking] = useState(null);
  const [toast, say] = useToast();

  const sections = [['account', t('Account', 'الحساب')], ['business', t('Business', 'المشروع')], ['financial', t('Financial preferences', 'التفضيلات المالية')], ['personalization', t('Personalization', 'التخصيص')], ['data', t('Data and privacy', 'البيانات والخصوصية')]];
  const current = sections.some(([id]) => id === section) ? section : 'personalization';
  const value = (key, from = profile) => draft[key] ?? from[key] ?? '';
  const edit = (key) => (e) => setDraft({ ...draft, [key]: e.target.value });
  const dirty = Object.keys(draft).length > 0;
  const toWhole = (fils) => (fils === null || fils === undefined ? '' : String(fils / FILS));

  const chooseTheme = (next) => { setTheme(next); applyTheme(next); saveTheme(next); };
  const prefer = (key) => (next) => {
    setPrefs({ ...prefs, [key]: next });
    if (key === 'reduceMotion') document.documentElement.toggleAttribute('data-still', next);
  };

  const save = () => {
    if (current === 'financial') {
      const next = { ...business };
      for (const key of ['safetyLimit', 'cashAtStart']) {
        if (draft[key] === undefined) continue;
        const { fils } = parseDinars(draft[key]);
        if (fils === undefined || fils === null) { say(t('Enter an amount in digits', 'أدخل المبلغ بالأرقام')); return; }
        next[key] = fils;
      }
      if (draft.salaryDay !== undefined) next.salaryDay = Math.min(31, Math.max(1, Math.floor(Number(draft.salaryDay)) || 1));
      onBusinessChange(next);
      if (draft.week !== undefined) setProfile({ ...profile, week: draft.week });
    } else setProfile({ ...profile, ...draft });
    setDraft({});
    say(t('Saved', 'تم الحفظ'));
  };

  const footer = (
    <div className="settings-save is-sticky">
      <span className="quiet">{dirty ? t('Changes not saved yet', 'تغييرات غير محفوظة') : t('No changes to save', 'لا توجد تغييرات للحفظ')}</span>
      <button type="button" className="btn is-primary" disabled={!dirty} onClick={save}>{t('Save changes', 'حفظ التغييرات')}</button>
    </div>
  );

  return (
    <div className="stack">
      <PageHead title={t('Settings', 'الإعدادات')} note={t('Your account, business and preferences.', 'حسابك ومشروعك وتفضيلاتك.')} />
      <div className="settings-layout">
        <nav className="subnav" aria-label={t('Settings', 'الإعدادات')}>
          {sections.map(([id, name]) => <a key={id} href={`#/settings/${id}`} aria-current={id === current ? 'page' : undefined} onClick={() => setDraft({})}>{name}</a>)}
        </nav>
        <div className="stack">
          <h2>{sections.find(([id]) => id === current)[1]}</h2>

          {current === 'account' && <>
            <Field label={t('Your name', 'اسمك')} value={value('name')} onChange={edit('name')} autoComplete="name" />
            <Field label={t('Email', 'البريد الإلكتروني')} type="email" dir="ltr" value={value('email')} onChange={edit('email')} autoComplete="email" />
            <Field label={t('Phone (optional)', 'الهاتف (اختياري)')} type="tel" dir="ltr" value={value('phone')} onChange={edit('phone')} autoComplete="tel" />
            {footer}
            <Rows items={[
              { title: t('Password', 'كلمة المرور'), detail: t('We send a reset link to your email', 'نرسل رابط التغيير إلى بريدك'), href: '#/forgot-password' },
              { title: t('Sign out', 'تسجيل الخروج'), detail: t('On this device', 'من هذا الجهاز'), onClick: () => setAsking('signout') },
            ]} />
          </>}

          {current === 'business' && <>
            <Field label={t('Business name', 'اسم المشروع')} placeholder={model?.example ? t('Amman Bakery', 'مخبز عمّان') : ''} value={value('business')} onChange={edit('business')} />
            <Field label={t('City', 'المدينة')} value={value('city')} onChange={edit('city')} />
            <Field label={t('Industry', 'القطاع')} options={industries(t)} value={value('industry')} onChange={edit('industry')} />
            <Field label={t('Currency', 'العملة')} options={[['jod', t('Jordanian dinar (JOD)', 'دينار أردني')]]} hint={t('Kashif forecasts in one currency', 'يتوقع كاشف بعملة واحدة')} />
            <Field label={t('Amounts shown', 'عرض المبالغ')} options={[['whole', t('Whole dinars', 'دنانير صحيحة')]]} hint={t('Records keep their fils', 'تبقى القيود بالفلس')} />
            {footer}
          </>}

          {current === 'financial' && <>
            <Field label={t('Safety limit', 'حد الأمان')} unit={t('JOD', 'دينار')} inputMode="decimal" value={draft.safetyLimit ?? toWhole(business.safetyLimit)} onChange={edit('safetyLimit')} hint={model ? t(`Lowest in your forecast: ${t.jod(model.base.lowestDay.balance)}`, `أدنى رصيد في توقعك: ${t.jod(model.base.lowestDay.balance)}`) : t('The smallest balance you accept', 'أدنى رصيد تقبله')} />
            <Field label={t('Opening balance', 'الرصيد الافتتاحي')} unit={t('JOD', 'دينار')} inputMode="decimal" value={draft.cashAtStart ?? toWhole(business.cashAtStart)} onChange={edit('cashAtStart')} hint={t('Cash and bank today', 'النقد والبنك اليوم')} />
            <Field label={t('Forecast length', 'مدة التوقع')} options={[['6', t('6 months', '6 أشهر')]]} />
            <Field label={t('Week starts on', 'بداية الأسبوع')} options={[['sun', t('Sunday', 'الأحد')], ['sat', t('Saturday', 'السبت')], ['mon', t('Monday', 'الاثنين')]]} value={value('week')} onChange={edit('week')} />
            <Field label={t('Salaries paid on day', 'يوم دفع الرواتب')} type="number" min="1" max="31" value={draft.salaryDay ?? business.salaryDay} onChange={edit('salaryDay')} />
            {footer}
            <a className="text-link" href="#/my-money">{t('Edit your opening numbers', 'عدّل أرقامك الأساسية')} <Arrow /></a>
          </>}

          {current === 'personalization' && <>
            <fieldset><legend>{t('Language', 'اللغة')}</legend>
              {[['ar', 'العربية'], ['en', 'English']].map(([id, name]) => (
                <label key={id} className="radio" lang={id}><input type="radio" name="language" value={id} checked={language === id} onChange={() => setLanguage(id)} />{name}</label>
              ))}
            </fieldset>
            <fieldset><legend>{t('Appearance', 'المظهر')}</legend>
              <div className="themes">
                {[['light', t('Light', 'فاتح')], ['dark', t('Dark', 'داكن')], ['system', t('System', 'حسب النظام')]].map(([id, name]) => (
                  <label key={id} className="theme-card"><span className={`theme-preview is-${id}`} aria-hidden="true"><i /><i /><i /></span><span><input type="radio" name="theme" value={id} checked={theme === id} onChange={() => chooseTheme(id)} />{name}</span></label>
                ))}
              </div>
            </fieldset>
            <Toggle label={t('Reduce motion', 'تقليل الحركة')} note={t('Turn off transitions and animations', 'إيقاف الانتقالات والحركة')} checked={prefs.reduceMotion} onChange={prefer('reduceMotion')} />
            <h3>{t('Notifications', 'الإشعارات')}</h3>
            <Toggle label={t('Cheque due soon', 'شيك يقترب استحقاقه')} note={t('Planned · nothing is sent yet', 'ضمن الخطة · لا يُرسل شيء بعد')} checked={prefs.cheque} onChange={prefer('cheque')} />
            <Toggle label={t('Balance near limit', 'الرصيد يقترب من الحد')} note={t('Planned · nothing is sent yet', 'ضمن الخطة · لا يُرسل شيء بعد')} checked={prefs.limit} onChange={prefer('limit')} />
            <Toggle label={t('Monthly summary', 'ملخص شهري')} note={t('Planned · nothing is sent yet', 'ضمن الخطة · لا يُرسل شيء بعد')} checked={prefs.monthly} onChange={prefer('monthly')} />
          </>}

          {current === 'data' && <>
            <Rows title={t('Export your data', 'صدّر بياناتك')} items={[t('Transactions (CSV)', 'الحركات (CSV)'), t('Cheques (CSV)', 'الشيكات (CSV)'), t('Recurring items (CSV)', 'البنود المتكررة (CSV)')].map((title) => ({ title, detail: t('Planned, not available yet', 'ضمن الخطة، غير متاح بعد'), value: '—' }))} />
            <p className="quiet">{t('Your numbers are saved in this browser only.', 'أرقامك محفوظة في هذا المتصفح فقط.')}</p>
            <div className="actions">
              <button type="button" className="btn" onClick={onLoadDemo}>{t('Load the Amman Bakery example', 'حمّل مثال مخبز عمّان')}</button>
              <button type="button" className="btn is-danger" onClick={() => setAsking('delete')}>{t('Delete all data', 'حذف كل البيانات')}</button>
            </div>
            <Rows items={[{ title: t('Privacy', 'الخصوصية'), href: '#/privacy' }, { title: t('Terms', 'الشروط'), href: '#/terms' }]} />
          </>}
        </div>
      </div>

      {asking === 'signout' && (
        <Dialog title={t('Sign out?', 'تسجيل الخروج؟')} onClose={() => setAsking(null)}
          actions={<><a className="btn is-primary" href="#/sign-in">{t('Sign out', 'تسجيل الخروج')}</a><button type="button" className="btn" onClick={() => setAsking(null)}>{t('Stay signed in', 'البقاء')}</button></>}>
          <p>{t('Your numbers stay saved in this browser.', 'تبقى أرقامك محفوظة في هذا المتصفح.')}</p>
        </Dialog>
      )}
      {asking === 'delete' && (
        <Dialog title={t('Delete all data?', 'حذف كل البيانات؟')} onClose={() => setAsking(null)}
          actions={<><button type="button" className="btn is-danger" onClick={() => {
            for (const key of ['kashif-ledger', 'kashif-ledger-example', 'kashif-onboarding', 'kashif-profile', 'kashif-cheque-status', 'kashif-lab-equipment', 'kashif-lab-hiring', 'kashif-lab-cheque', 'kashif-as-of']) {
              try { window.localStorage.removeItem(key); } catch { /* storage is blocked, nothing to remove */ }
            }
            onStartAgain();
            window.location.hash = '#/today';
          }}>{t('Delete everything', 'احذف كل شيء')}</button><button type="button" className="btn" onClick={() => setAsking(null)}>{t('Keep my data', 'أبقِ بياناتي')}</button></>}>
          <p>{t('This removes your business, cheques and records from this browser. It cannot be undone.', 'يحذف هذا مشروعك وشيكاتك وقيودك من هذا المتصفح، ولا يمكن التراجع.')}</p>
        </Dialog>
      )}
      {toast}
    </div>
  );
}
