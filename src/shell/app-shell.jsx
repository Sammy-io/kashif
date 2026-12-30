import { useLanguage } from '../language/language-context.jsx';
import { useT } from '../design/lib.js';
import boxIcon from './icons/box.svg';
import chartIcon from './icons/chart.svg';
import chequeIcon from './icons/cheque.svg';
import compareIcon from './icons/compare.svg';
import flaskIcon from './icons/flask.svg';
import homeIcon from './icons/home.svg';
import moreIcon from './icons/more.svg';
import settingsIcon from './icons/settings.svg';
import shieldIcon from './icons/shield.svg';
import trendIcon from './icons/trend.svg';
import userIcon from './icons/user.svg';
import walletIcon from './icons/wallet.svg';
import './app-shell.css';

export const icons = { box: boxIcon, user: userIcon, cheque: chequeIcon };

const items = (t) => ({
  today: { name: t('Today', 'الرئيسية'), short: t('Overview', 'الرئيسية'), icon: homeIcon },
  finances: { name: t('Finances', 'أموالي'), icon: walletIcon },
  'cash-flow': { name: t('Cash flow', 'التدفق'), icon: trendIcon },
  decide: { name: t('Simulate', 'القرارات'), short: t('Decide', 'القرارات'), icon: flaskIcon },
  compare: { name: t('Compare', 'المقارنة'), icon: compareIcon },
  sales: { name: t('Sales', 'المبيعات'), icon: chartIcon },
  risk: { name: t('Risk', 'المخاطر'), icon: shieldIcon },
  analysis: { name: t('Analysis', 'التحليل'), icon: chartIcon },
  settings: { name: t('Settings', 'الإعدادات'), icon: settingsIcon },
  more: { name: t('More', 'المزيد'), icon: moreIcon },
});

const rail = ['today', 'finances', 'cash-flow', 'decide', 'compare', 'sales', 'risk', 'settings'];
const tabs = ['today', 'finances', 'decide', 'analysis', 'more'];
// Screens without their own tab light up the closest one.
const parents = { 'my-money': 'finances', 'try-decision': 'decide', recommendations: 'analysis', stress: 'risk', return: 'analysis' };
const phoneParents = { 'cash-flow': 'analysis', compare: 'analysis', sales: 'more', risk: 'analysis', stress: 'analysis', settings: 'more' };

// The approved mark, drawn here so its two colours can follow the theme.
export function Mark() {
  return (
    <svg className="mark" width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
      <circle className="mark-disc" cx="16" cy="16" r="15" />
      <path className="mark-glyph" d="M11 9V23M22 10L13 17L22 23" />
    </svg>
  );
}

function Link({ id, item, current, label }) {
  return (
    <a href={`#/${id}`} className="side-nav-link" aria-current={current ? 'page' : undefined}>
      {/* The exported icon is used as a mask, so it takes the text colour in both themes. */}
      <span className="side-nav-icon" style={{ maskImage: `url("${item.icon}")` }} aria-hidden="true" />
      {label}
    </a>
  );
}

// A side menu from tablet up and a bottom bar on a phone, each with its own list.
export function SideNav({ currentScreenId }) {
  const t = useT();
  const all = items(t);
  const current = parents[currentScreenId] ?? currentScreenId;
  const phone = phoneParents[currentScreenId] ?? current;
  return (
    <>
      <nav className="side-nav" aria-label={t('Screens', 'الشاشات')}>
        <a className="side-nav-mark" href="#/today" aria-label={t('Kashif', 'كاشف')}><Mark /></a>
        {rail.map((id) => <Link key={id} id={id} item={all[id]} label={all[id].name} current={id === current} />)}
      </nav>
      <nav className="tab-bar" aria-label={t('Screens', 'الشاشات')}>
        {tabs.map((id) => <Link key={id} id={id} item={all[id]} label={all[id].short ?? all[id].name} current={id === phone} />)}
      </nav>
    </>
  );
}

function savedBusinessName() {
  try {
    return JSON.parse(window.localStorage.getItem('kashif-profile'))?.business;
  } catch {
    return null;
  }
}

export function TopBar({ currentScreenId, isExample }) {
  const { language, setLanguage } = useLanguage();
  const t = useT();
  const other = language === 'ar' ? 'en' : 'ar';
  const all = items(t);
  const names = { 'my-money': t('My money', 'أموالي'), 'try-decision': t('Decision workspace', 'مساحة القرارات'), recommendations: t('Recommendations', 'التوصيات'), stress: t('Stress test', 'اختبار التحمّل'), return: t('Return', 'العائد') };
  const screen = names[currentScreenId] ?? all[currentScreenId]?.name ?? all.today.name;
  const business = savedBusinessName() || (isExample ? t('Amman Bakery', 'مخبز عمّان') : null);
  const root = tabs.includes(currentScreenId);

  return (
    <header className="top-bar">
      {!root && <button type="button" className="top-bar-back" aria-label={t('Back', 'رجوع')} onClick={() => window.history.back()}>{language === 'ar' ? '→' : '←'}</button>}
      <a className="top-bar-mark" href="#/today" aria-label={t('Kashif', 'كاشف')}><Mark /></a>
      <p className="top-bar-path">
        <strong>{t('Kashif', 'كاشف')}</strong>
        {business && <><span aria-hidden="true">/</span><span className="top-bar-business">{business}</span></>}
        <span aria-hidden="true">/</span>
        <span>{screen}</span>
      </p>
      {isExample && <span className="top-bar-note">{t('Illustrative example data', 'بيانات مثال توضيحي')}</span>}
      {/* lang makes screen readers and the font match the word shown, not the page. */}
      <button type="button" className="top-bar-language" lang={other} onClick={() => setLanguage(other)}>
        {other === 'ar' ? 'العربية' : 'English'}
      </button>
      {currentScreenId === 'today' && <a className="btn is-primary top-bar-action" href="#/decide">{t('Try a Decision', 'جرّب قراراً')} {language === 'ar' ? '←' : '→'}</a>}
    </header>
  );
}
