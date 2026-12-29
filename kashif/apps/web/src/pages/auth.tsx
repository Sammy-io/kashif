import { demoData, forecast, todayISO, type Key } from '@kashif/core';
import { CalendarRange, ChevronRight, Croissant, Eye, EyeOff, LockKeyhole, Mail, MapPin, ShieldCheck, SlidersHorizontal, Store, TrendingDown, Wallet, type LucideIcon } from 'lucide-react';
import { useId, useMemo, useState, type FormEvent, type InputHTMLAttributes } from 'react';
import { accountExists, checkPassword, DEMO_LOGIN, isDemoLogin, setPassword } from '../lib/accounts';
import { go, href } from '../lib/router';
import { useApp } from '../lib/store';
import { AmmanScene } from '../ui/amman';
import { Money } from '../ui/basics';
import { Logo } from '../ui/logo';
import { LangPill } from '../ui/shell';

function IconInput({ icon: Icon, label, error, secret, ...rest }: { icon: LucideIcon; label: string; error?: string; secret?: boolean } & InputHTMLAttributes<HTMLInputElement>) {
  const { t } = useApp();
  const id = useId();
  const [show, setShow] = useState(false);
  return (
    <div>
      <div className="relative">
        <Icon size={19} aria-hidden className="absolute start-4 top-1/2 -translate-y-1/2 text-ink" />
        <input {...rest} id={id} aria-label={label} placeholder={label} aria-invalid={!!error || undefined} aria-describedby={error ? `${id}e` : undefined}
          type={secret ? (show ? 'text' : 'password') : rest.type} className={`input !ps-12 ${secret ? '!pe-12' : ''}`} />
        {secret && <button type="button" onClick={() => setShow(!show)} aria-label={t(show ? 'auth.hide' : 'auth.show')} className="absolute end-1.5 top-1/2 -translate-y-1/2 p-2.5">{show ? <Eye size={18} /> : <EyeOff size={18} />}</button>}
      </div>
      {error && <p id={`${id}e`} className="text-bad text-[13px] mt-1.5 ps-1">{error}</p>}
    </div>
  );
}

/** Skyline line art along the bottom of the card, as in the reference. */
const Skyline = () => (
  <svg viewBox="0 0 420 70" className="absolute bottom-0 end-0 w-4/5 text-teal opacity-25 rtl:-scale-x-100 pointer-events-none" fill="none" stroke="currentColor" aria-hidden>
    <path d="M0 69h420M150 69V52h22v17M178 69V44h16v25M200 69V50h26v19M206 50v-6h14v6M232 69V34h18v35M241 34v-8M256 69V46h24v23M286 69V28q9-14 18 0v41M295 14V6M310 69V40h16v29M332 69V22h20v47M337 22v-7h10v7M358 69V36h22v33M386 69V48h26v21M237 41h8M237 48h8M262 53h5M270 53h5M337 30h10M337 38h10M337 46h10M363 44h12M363 52h12" />
  </svg>
);

export function AuthPage({ mode }: { mode: 'login' | 'register' | 'forgot' }) {
  const app = useApp();
  const { t } = app;
  const demo = useMemo(() => { const d = demoData(todayISO()); return { cash: d.business.balance, low: forecast(d, [d.scenarios[0]!.decision]).lowest.balance }; }, []);
  const points: [LucideIcon, Key][] = [[CalendarRange, 'auth.p1'], [SlidersHorizontal, 'auth.p2'], [ShieldCheck, 'auth.p3']];
  return (
    <div className="relative min-h-dvh overflow-hidden bg-[#071c2a]">
      <AmmanScene beside="card" />
      <svg className="absolute bottom-0 start-0 w-[420px] h-52 rtl:-scale-x-100 pointer-events-none" viewBox="0 0 420 200" aria-hidden><path d="M0 40Q120 170 420 200H0Z" fill="#0b6b5d" /><path d="M0 120Q90 180 240 200H0Z" fill="#0f8a6c" /></svg>
      <div className="relative min-h-dvh max-w-[1360px] mx-auto flex flex-col px-4 sm:px-8 lg:px-12 py-5">
        <div className="flex items-center justify-between"><a href={href('home')} className="lg:mt-6"><Logo light height={62} /></a><LangPill light /></div>
        <div className="flex-1 grid lg:grid-cols-[1fr_440px] gap-10 items-center py-6">
          <section className="hidden lg:block text-white max-w-xl">
            <h1 className="text-5xl font-bold leading-[1.2]">{t('tagline')}</h1>
            <svg viewBox="0 0 240 14" className="w-56 mt-2 text-mint" fill="none" aria-hidden><path d="M4 10Q120-2 236 6" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></svg>
            <p className="text-xl text-white/80 mt-4">{t('auth.lead')}</p>
            <ul className="flex mt-9 divide-x divide-white/25 rtl:divide-x-reverse">
              {points.map(([Icon, k], i) => <li key={k} className={`${i ? 'ps-6' : ''} pe-6 font-semibold`}><Icon size={30} strokeWidth={1.6} className="text-mint mb-2.5" aria-hidden />{t(k)}</li>)}
            </ul>
            <dl className="mt-9 inline-flex rounded-3xl bg-[#062430]/70 border border-white/20 px-6 py-4 divide-x divide-white/20 rtl:divide-x-reverse">
              <div className="pe-6 flex gap-3.5 items-center"><Wallet className="text-mint" aria-hidden /><div><dt className="text-sm text-white/80">{t('auth.strip.cash')}</dt><dd className="text-2xl font-bold"><Money v={demo.cash} d={0} /></dd></div></div>
              <div className="ps-6 flex gap-3.5 items-center"><TrendingDown className="text-[#ffb1a6] shrink-0" aria-hidden /><div><dt className="text-sm text-white/80 max-w-44">{t('auth.strip.low')}</dt><dd className="text-2xl font-bold"><Money v={demo.low} d={0} /></dd></div></div>
            </dl>
          </section>
          <main className="relative overflow-hidden bg-surface rounded-[28px] w-full max-w-[440px] mx-auto px-6 sm:px-9 pt-8 pb-14">
            <svg className="absolute top-0 end-0 w-64 h-40 rtl:-scale-x-100 pointer-events-none" viewBox="0 0 256 160" aria-hidden><path d="M70 0Q110 70 180 84T256 160V0Z" fill="var(--info-bg)" opacity=".7" /><path d="M140 0Q165 48 215 58T256 100V0Z" fill="var(--info-bg)" /></svg>
            <div className="relative">
              <Logo height={48} />
              <AuthForm key={mode} mode={mode} />
              <div className="flex items-center gap-4 my-5 text-sm text-muted"><i className="h-px flex-1 bg-line" />{t('auth.or')}<i className="h-px flex-1 bg-line" /></div>
              <div className="flex items-center gap-3 rounded-2xl bg-info-bg p-3.5">
                <Croissant className="text-link shrink-0" aria-hidden />
                <div className="flex-1 min-w-0"><p className="font-bold leading-tight">{t('auth.demo.t')}</p><p className="text-[13px] text-muted">{t('auth.demo.d')}</p></div>
                <button type="button" className="btn border border-link text-link hover:bg-surface !px-4" onClick={() => { app.enterDemo(); go('dashboard'); }}>{t('auth.demo.b')}</button>
              </div>
              {mode === 'login' && <p className="text-[13px] text-muted mt-2.5 px-1">{t('auth.demo.login')} <bdi className="font-semibold text-ink select-all" dir="ltr">{DEMO_LOGIN.email}</bdi> / <bdi className="font-semibold text-ink select-all" dir="ltr">{DEMO_LOGIN.password}</bdi></p>}
              <p className="text-center text-sm mt-5">
                {mode === 'login' ? <>{t('auth.noaccount')} <a className="font-bold text-link" href={href('register')}>{t('auth.toregister')}</a></> : <a className="font-bold text-link" href={href('login')}>{t('auth.tologin')}</a>}
              </p>
            </div>
            <Skyline />
          </main>
        </div>
        <p className="hidden lg:flex items-center gap-2 text-white/85 text-sm pb-1"><MapPin size={16} className="text-mint" aria-hidden />{t('auth.place')}</p>
      </div>
    </div>
  );
}

function AuthForm({ mode }: { mode: 'login' | 'register' | 'forgot' }) {
  const app = useApp();
  const { t } = app;
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [biz, setBiz] = useState('');
  const [errs, setErrs] = useState<Partial<Record<'email' | 'pass' | 'biz', Key>>>({});
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next: typeof errs = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = 'auth.e.email';
    else if (mode === 'register' && (accountExists(email) || email.trim().toLowerCase() === DEMO_LOGIN.email)) next.email = 'auth.e.exists';
    else if (mode === 'forgot' && !accountExists(email)) next.email = 'auth.e.none';
    if (pass.length < 8 && mode !== 'login') next.pass = 'auth.e.pass';
    if (mode === 'login' && !pass) next.pass = 'err.required';
    if (mode === 'register' && !biz.trim()) next.biz = 'err.required';
    setErrs(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      if (mode === 'login') {
        if (isDemoLogin(email, pass)) { app.enterDemo(); go('dashboard'); } else if (await checkPassword(email, pass)) { app.signIn(email); go('dashboard'); } else setErrs({ pass: 'auth.e.wrong' });
      } else {
        await setPassword(email, pass);
        if (mode === 'register') { app.signIn(email, biz.trim()); go('dashboard'); } else { app.notify(t('auth.reset.ok')); go('login'); }
      }
    } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} noValidate className="space-y-3.5">
      <div className="mb-5 mt-4"><h2 className="text-3xl font-bold">{t(`auth.${mode}.t`)}</h2><p className="text-muted mt-1 text-[15px]">{t(`auth.${mode}.d`)}</p></div>
      {mode === 'register' && <IconInput icon={Store} label={t('auth.business')} error={errs.biz && t(errs.biz)} value={biz} onChange={(e) => setBiz(e.target.value)} autoComplete="organization" maxLength={60} />}
      <IconInput icon={Mail} type="email" dir={email ? 'ltr' : undefined} label={t('auth.email')} error={errs.email && t(errs.email)} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
      <IconInput icon={LockKeyhole} secret label={t(mode === 'forgot' ? 'auth.newpass' : 'auth.password')} error={errs.pass && t(errs.pass)} value={pass} onChange={(e) => setPass(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
      {mode === 'login' && <a href={href('forgot')} className="inline-block text-sm font-semibold text-link">{t('auth.toforgot')}</a>}
      <button className="btn btn-main w-full !min-h-12 text-base" disabled={busy}>{t(`auth.${mode}.b`)}<ChevronRight size={18} aria-hidden className="rtl:-scale-x-100" /></button>
      <p className="text-[13px] text-muted">{t('auth.local')}</p>
    </form>
  );
}
