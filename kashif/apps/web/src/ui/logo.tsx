import { LOGO, LOGO_COLORS } from '@kashif/core';
import { useApp } from '../lib/store';

/** The team's logo. The lettering is Arabic in both languages, because it is the brand itself. */
export function Logo({ height = 44, light, mark }: { height?: number; light?: boolean; mark?: boolean }) {
  const { theme, t } = useApp();
  return <LogoArt height={height} onDark={light ?? theme === 'dark'} mark={mark} label={t('brand')} />;
}
export function LogoArt({ height, onDark, mark, label }: { height: number; onDark: boolean; mark?: boolean; label: string }) {
  const c = onDark ? LOGO_COLORS.onDark : LOGO_COLORS.onLight;
  const box = mark ? LOGO.markBox : LOGO.viewBox;
  const [, , w, h] = box.split(' ').map(Number);
  return (
    <svg viewBox={box} height={height} width={(height * w!) / h!} role="img" aria-label={label}>
      <g fill="none" stroke={c.ink}>
        <circle cx={LOGO.ring.cx} cy={LOGO.ring.cy} r={LOGO.ring.r} strokeWidth={LOGO.ring.width} />
        <path d={LOGO.neck.d} strokeWidth={LOGO.neck.width} /><path d={LOGO.grip.d} strokeWidth={LOGO.grip.width} strokeLinecap="round" />
      </g>
      <path d={LOGO.bars} fill={c.green} />
      {!mark && <><path d={LOGO.word} fill={c.ink} fillRule="evenodd" /><path d={LOGO.sweep} fill={c.green} /></>}
    </svg>
  );
}
