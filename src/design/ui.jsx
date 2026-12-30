import { useEffect, useRef, useState } from 'react';
import { useT } from './lib.js';

export function PageHead({ title, note, back, backLabel, children }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {note && <p className="quiet">{note}</p>}
      </div>
      <div className="actions">
        {back && <a className="btn is-ghost" href={back}><Arrow back /> {backLabel}</a>}
        {children}
      </div>
    </header>
  );
}

// Arrows point the way the reader moves, so they flip with the page.
export function Arrow({ back }) {
  const t = useT();
  return <span aria-hidden="true">{(t.language === 'ar') === Boolean(back) ? '→' : '←'}</span>;
}

export function Metrics({ items, big }) {
  return (
    <dl className={big ? 'figures is-big' : 'figures'}>
      {items.filter(Boolean).map(([label, value, note, tone]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd className={tone ? `is-${tone}` : undefined}>{value}</dd>
          {note && <dd className="note">{note}</dd>}
        </div>
      ))}
    </dl>
  );
}

// items: { key, title, detail, value, tone, href, onClick }
export function Rows({ title, link, items, empty }) {
  return (
    <section className="rows">
      {title && <h2>{title}</h2>}
      {link && <a className="text-link" href={link[1]}>{link[0]} <Arrow /></a>}
      {items.length === 0 && <p className="quiet">{empty}</p>}
      <ul>
        {items.map((item) => {
          const body = (
            <>
              <span><strong>{item.title}</strong>{item.detail && <small>{item.detail}</small>}</span>
              <span className={item.tone ? `is-${item.tone}` : undefined}>{item.value ?? <Arrow />}</span>
            </>
          );
          return (
            <li key={item.key ?? item.title}>
              {item.href ? <a href={item.href}>{body}</a>
                : item.onClick ? <button type="button" onClick={item.onClick}>{body}</button>
                  : <div>{body}</div>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// columns: [label, key, className]. On a phone each row becomes a card.
export function Table({ columns, rows, onRow, caption }) {
  return (
    <table className="data-table">
      {caption && <caption>{caption}</caption>}
      <thead><tr>{columns.map(([label, key, kind]) => <th key={key} className={kind} scope="col">{label}</th>)}</tr></thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={row.key ?? index} className={onRow ? 'is-clickable' : undefined} onClick={onRow && (() => onRow(row))}>
            {columns.map(([label, key, kind], cell) => (
              <td key={key} className={kind} data-label={label}>
                {cell === 0 && onRow ? <button type="button" className="cell-button">{row[key]}</button> : row[key]}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Pill({ tone = 'neutral', children }) {
  const mark = { risk: '▲', safe: '●', caution: '●', neutral: '○' }[tone];
  return <span className={`pill is-${tone}`}><span aria-hidden="true">{mark}</span> {children}</span>;
}

export function Choices({ label, value, onChange, options, kind = 'chips' }) {
  return (
    <div className={kind} role="group" aria-label={label}>
      {options.map(([key, text]) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}>{text}</button>
      ))}
    </div>
  );
}

export function Field({ label, hint, error, unit, options, ...props }) {
  return (
    <label className={error ? 'field has-error' : 'field'}>
      <span>{label}</span>
      <span className="field-box">
        {options ? (
          <select {...props}>{options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select>
        ) : <input aria-invalid={Boolean(error)} {...props} />}
        {unit && <em>{unit}</em>}
      </span>
      {(error || hint) && <small>{error || hint}</small>}
    </label>
  );
}

export function Toggle({ label, note, checked, onChange }) {
  return (
    <label className="toggle-row">
      <span><strong>{label}</strong>{note && <small>{note}</small>}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

export function Disclosure({ title, children, ...props }) {
  return <details className="disclosure" {...props}><summary>{title}</summary><div>{children}</div></details>;
}

// The browser's dialog gives focus trapping, Escape and focus return for free.
function Modal({ kind, title, onClose, children, actions }) {
  const t = useT();
  const ref = useRef(null);
  useEffect(() => { if (!ref.current.open) ref.current.showModal(); }, []);
  return (
    <dialog ref={ref} className={kind} aria-label={title} onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="modal-head">
        <h2>{title}</h2>
        <button type="button" className="btn is-ghost" onClick={onClose}>{t('Close', 'إغلاق')} ✕</button>
      </div>
      <div className="modal-body">{children}</div>
      {actions && <div className="actions">{actions}</div>}
    </dialog>
  );
}

export const Drawer = (props) => <Modal kind="drawer" {...props} />;
export const Dialog = (props) => <Modal kind="dialog" {...props} />;

export function useToast() {
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => setMessage(''), 3000);
    return () => clearTimeout(timer);
  }, [message]);
  return [<p key="toast" className="toast" role="status" hidden={!message}>{message}</p>, setMessage];
}

// The design's four turning dots.
export const Spinner = () => <span className="spinner" aria-hidden="true"><i /><i /><i /><i /></span>;

export function Empty({ title, note, children, tone }) {
  return (
    <div className={tone ? `state is-${tone}` : 'state'}>
      <strong>{title}</strong>
      {note && <p className="quiet">{note}</p>}
      {children && <div className="actions">{children}</div>}
    </div>
  );
}
