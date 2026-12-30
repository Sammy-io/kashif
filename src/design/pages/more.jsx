import { applyTheme, loadTheme, saveTheme, THEMES } from '../../theme/theme.js';
import { useState } from 'react';
import { useT } from '../lib.js';
import { Choices, PageHead, Rows } from '../ui.jsx';

export function More({ model }) {
  const t = useT();
  const [theme, setTheme] = useState(loadTheme);
  const open = model?.all.checks.length;
  const names = { light: t('Light', 'فاتح'), dark: t('Dark', 'داكن'), system: t('System', 'حسب النظام') };
  return (
    <div className="stack">
      <PageHead title={t('More', 'المزيد')} />
      <Rows items={[
        { title: t('Cheques', 'الشيكات'), detail: open ? t(`${open} open`, `${open} مفتوحة`) : t('None yet', 'لا يوجد'), href: '#/finances/cheques' },
        { title: t('Transactions', 'الحركات'), detail: t('Every income and expense', 'كل دخل ومصروف'), href: '#/finances/transactions' },
        { title: t('Recommendations', 'التوصيات'), detail: t('What to do next', 'ماذا تفعل الآن'), href: '#/recommendations' },
        { title: t('Historical sales', 'سجل المبيعات'), detail: t('Import or type your sales', 'استورد أو اكتب مبيعاتك'), href: '#/sales' },
        { title: t('Settings', 'الإعدادات'), detail: t('Account, business, safety limit', 'الحساب والمشروع وحد الأمان'), href: '#/settings' },
        { title: t('Sign out', 'تسجيل الخروج'), href: '#/sign-in' },
      ]} />
      <h2>{t('Appearance', 'المظهر')}</h2>
      <Choices kind="segmented" label={t('Light or dark', 'فاتح أو داكن')} value={theme} options={THEMES.map((v) => [v, names[v]])}
        onChange={(v) => { setTheme(v); applyTheme(v); saveTheme(v); }} />
    </div>
  );
}
