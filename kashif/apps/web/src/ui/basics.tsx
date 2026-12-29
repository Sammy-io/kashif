import { formatMoney, parseAmount, say, type Fils, type Risk, type Text } from '@kashif/core';
import { AlertTriangle, CheckCircle2, CircleAlert, OctagonAlert, X } from 'lucide-react';
import { cloneElement, useEffect, useId, useRef, useState, type InputHTMLAttributes, type ReactElement, type ReactNode } from 'react';
import { useApp } from '../lib/store';

export function Field({ label, error, hint, children, className = '' }: { label: ReactNode; error?: string; hint?: ReactNode; children: ReactElement<Record<string, unknown>>; className?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-semibold mb-1.5">{label}</label>
      {cloneElement(children, { id, 'aria-invalid': error ? true : undefined, 'aria-describedby': error || hint ? `${id}h` : undefined })}
      {error ? <p id={`${id}h`} className="text-bad text-[13px] mt-1.5">{error}</p> : hint ? <p id={`${id}h`} className="text-muted text-[13px] mt-1.5">{hint}</p> : null}
    </div>
  );
}

const plain = (v: Fils) => (Number.isFinite(v) ? String(v / 1000) : '');
/** Takes dinars as typed (Arabic digits too) and gives back whole fils, or NaN while the text is not a number. */
export function MoneyInput({ value, onValue, ...rest }: { value: Fils; onValue: (v: Fils) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value'>) {
  const [text, setText] = useState(() => plain(value));
  const sent = useRef(value);
  useEffect(() => { if (!Object.is(value, sent.current)) { sent.current = value; setText(plain(value)); } }, [value]);
  return (
    <input {...rest} className="input num" inputMode="decimal" dir="ltr" autoComplete="off" value={text}
      onChange={(e) => { setText(e.target.value); const v = parseAmount(e.target.value) ?? NaN; sent.current = v; onValue(v); }} />
  );
}
export function NumberInput({ value, onValue, ...rest }: { value: number; onValue: (v: number) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value'>) {
  return <input {...rest} type="number" className="input num" dir="ltr" value={Number.isFinite(value) ? value : ''} onChange={(e) => onValue(e.target.value === '' ? NaN : Number(e.target.value))} />;
}

export function Segmented<T extends string | number>({ value, options, onChange, label, light }: { value: T; options: { id: T; label: ReactNode }[]; onChange: (v: T) => void; label: string; light?: boolean }) {
  return (
    <div role="radiogroup" aria-label={label} className={`inline-flex flex-wrap gap-1 p-1 rounded-full ${light ? 'bg-white/10' : 'bg-sunken'}`}>
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={o.id === value} onClick={() => onChange(o.id)}
          className={`min-h-10 px-4 rounded-full text-sm font-semibold transition-colors ${o.id === value ? (light ? 'bg-white text-navy' : 'bg-surface text-ink shadow-sm') : light ? 'text-white/80 hover:text-white' : 'text-muted hover:text-ink'}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

const RISK = {
  safe: { icon: CheckCircle2, cls: 'text-good bg-good-bg' },
  watch: { icon: CircleAlert, cls: 'text-warn bg-warn-bg' },
  danger: { icon: AlertTriangle, cls: 'text-bad bg-bad-bg' },
  critical: { icon: OctagonAlert, cls: 'text-bad bg-bad-bg' },
} as const;
export const riskClass = (r: Risk) => RISK[r].cls;
export function RiskBadge({ risk }: { risk: Risk }) {
  const { t } = useApp();
  const { icon: Icon, cls } = RISK[risk];
  return <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[13px] font-semibold whitespace-nowrap ${cls}`}><Icon size={15} aria-hidden />{t(`risk.${risk}`)}</span>;
}
export function RiskIcon({ risk, size = 22 }: { risk: Risk; size?: number }) { const I = RISK[risk].icon; return <I size={size} className="shrink-0" aria-hidden />; }

const TONES = { good: 'text-good bg-good-bg', warn: 'text-warn bg-warn-bg', bad: 'text-bad bg-bad-bg', info: 'text-link bg-info-bg', mute: 'text-muted bg-sunken' };
export const Chip = ({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) =>
  <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[13px] font-semibold whitespace-nowrap ${TONES[tone]}`}>{children}</span>;

export function Money({ v, d = 'auto', sign }: { v: Fils; d?: 0 | 3 | 'auto'; sign?: boolean }) {
  const { lang } = useApp();
  return <span className="num whitespace-nowrap">{sign && v > 0 ? '+' : ''}{formatMoney(v, lang, d)}</span>;
}
export const Say = ({ v }: { v: Text }) => <>{say(v, useApp().lang)}</>;

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { t } = useApp();
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onClose} onMouseDown={(e) => e.target === ref.current && onClose()} aria-label={title}
      className="m-auto w-[min(560px,calc(100vw-24px))] max-h-[92dvh] rounded-3xl bg-surface text-ink p-0 backdrop:bg-navy/60">
      <div className="p-5 sm:p-7">
        <div className="flex items-center justify-between gap-4 mb-5">
          <h2 className="text-xl font-bold">{title}</h2>
          <button type="button" className="btn btn-plain !px-3" onClick={onClose} aria-label={t('btn.close')}><X size={20} /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 mb-5">
      <div className="max-w-2xl"><h1 className="page-title">{title}</h1>{sub && <p className="text-muted mt-1">{sub}</p>}</div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}
export function Empty({ text, children }: { text: string; children?: ReactNode }) {
  return <div className="text-center py-12 px-6"><p className="text-muted max-w-md mx-auto">{text}</p>{children && <div className="flex flex-wrap justify-center gap-2 mt-5">{children}</div>}</div>;
}
