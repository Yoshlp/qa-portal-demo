'use client';
import { useState, useRef, useEffect, useLayoutEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { localDateStr } from '../../lib/constants';

// Modern date picker used everywhere in the portal (replaces the browser's own calendar).
// value / min / max are 'YYYY-MM-DD' strings. Keyboard: arrows, PageUp/PageDown, Enter, Esc.
const parse = s => { if (!s) return null; const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const str = d => localDateStr(d);
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const addMonths = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, 1);
const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleDateString('en-US', { month: 'short' }));
const DOW = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const fmt = s => parse(s)?.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

const Chev = ({ dir }) => (
  <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d={dir < 0 ? 'M10 3.5L5.5 8l4.5 4.5' : 'M6 3.5L10.5 8 6 12.5'} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

export default function DatePicker({ value = '', onChange, min, max, ariaLabel, id, placeholder = 'Select date', clearable = false, pill = false, block = false, style, className = '' }) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => parse(value) || new Date());   // first of shown month (day ignored)
  const [focus, setFocus] = useState(value || str(new Date()));
  const [months, setMonths] = useState(false);                          // month picker mode
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const btnRef = useRef(null);
  const popRef = useRef(null);
  const uid = useId();
  const today = str(new Date());

  const off = d => (min && d < min) || (max && d > max);

  function openIt() {
    const base = parse(value) || new Date();
    setView(new Date(base.getFullYear(), base.getMonth(), 1));
    setFocus(value || (off(today) ? (min || max || today) : today));
    setMonths(false);
    setOpen(true);
  }
  const close = (refocus = true) => { setOpen(false); if (refocus) btnRef.current?.focus(); };
  function pick(d) { if (off(d)) return; onChange?.(d); close(); }

  useLayoutEffect(() => {
    if (!open || !btnRef.current) return;
    const r = btnRef.current.getBoundingClientRect();
    const H = 372, W = 296;
    const up = window.innerHeight - r.bottom < H && r.top > window.innerHeight - r.bottom;
    setPos({ top: up ? Math.max(8, r.top - H - 8) : r.bottom + 8, left: Math.max(8, Math.min(r.left, window.innerWidth - W - 8)), up });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setTimeout(() => popRef.current?.focus(), 10);
    const down = e => { if (!popRef.current?.contains(e.target) && !btnRef.current?.contains(e.target)) close(false); };
    const scroll = e => { if (!popRef.current?.contains(e.target)) close(false); };
    document.addEventListener('mousedown', down);
    window.addEventListener('scroll', scroll, true);
    window.addEventListener('resize', scroll);
    return () => { document.removeEventListener('mousedown', down); window.removeEventListener('scroll', scroll, true); window.removeEventListener('resize', scroll); };
  }, [open]);

  // Keep the shown month in step with the keyboard focus
  function moveFocus(d) {
    setFocus(str(d));
    if (d.getMonth() !== view.getMonth() || d.getFullYear() !== view.getFullYear()) setView(new Date(d.getFullYear(), d.getMonth(), 1));
  }
  function onKey(e) {
    const f = parse(focus);
    const k = e.key;
    if (months && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(k)) return;
    if (k === 'ArrowLeft') moveFocus(addDays(f, -1));
    else if (k === 'ArrowRight') moveFocus(addDays(f, 1));
    else if (k === 'ArrowUp') moveFocus(addDays(f, -7));
    else if (k === 'ArrowDown') moveFocus(addDays(f, 7));
    else if (k === 'PageUp') moveFocus(new Date(f.getFullYear(), f.getMonth() - (e.shiftKey ? 12 : 1), f.getDate()));
    else if (k === 'PageDown') moveFocus(new Date(f.getFullYear(), f.getMonth() + (e.shiftKey ? 12 : 1), f.getDate()));
    else if (k === 'Home') moveFocus(addDays(f, -((f.getDay() + 6) % 7)));
    else if (k === 'End') moveFocus(addDays(f, 6 - ((f.getDay() + 6) % 7)));
    else if (k === 'Enter' || k === ' ') { if (e.target.closest('button') && !e.target.closest('.dp-day')) return; pick(focus); }
    else if (k === 'Escape') close();
    else if (k === 'Tab') { btnRef.current?.focus(); close(false); return; }
    else return;
    e.preventDefault();
  }

  // 6 weeks starting on Monday
  const first = new Date(view.getFullYear(), view.getMonth(), 1);
  const start = addDays(first, -((first.getDay() + 6) % 7));
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const title = view.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const pop = open && (
    <div ref={popRef} className={`dp-pop${pos.up ? ' up' : ''}`} role="dialog" aria-label={ariaLabel || 'Choose a date'} tabIndex={-1} onKeyDown={onKey} style={{ top: pos.top, left: pos.left }}>
      <div className="dp-head">
        <button type="button" className="dp-nav" aria-label={months ? 'Previous year' : 'Previous month'} onClick={() => setView(v => addMonths(v, months ? -12 : -1))}><Chev dir={-1} /></button>
        <button type="button" className="dp-title" aria-live="polite" onClick={() => setMonths(m => !m)} aria-label="Choose month and year">
          {months ? view.getFullYear() : title}
          <svg width="10" height="10" viewBox="0 0 12 12" aria-hidden="true" style={{ transform: months ? 'rotate(180deg)' : 'none' }}><path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <button type="button" className="dp-nav" aria-label={months ? 'Next year' : 'Next month'} onClick={() => setView(v => addMonths(v, months ? 12 : 1))}><Chev dir={1} /></button>
      </div>

      {months ? (
        <div className="dp-months">
          {MONTHS.map((m, i) => (
            <button key={m} type="button" className={i === view.getMonth() ? 'on' : ''} onClick={() => { setView(new Date(view.getFullYear(), i, 1)); setFocus(str(new Date(view.getFullYear(), i, 1))); setMonths(false); }}>{m}</button>
          ))}
        </div>
      ) : (
        <div key={title} className="dp-grid" role="grid" aria-label={title}>
          {DOW.map(d => <span key={d} className="dp-dow" aria-hidden="true">{d}</span>)}
          {days.map(d => {
            const s = str(d), outside = d.getMonth() !== view.getMonth(), dis = off(s);
            return (
              <button key={s} type="button" id={`${uid}-${s}`} tabIndex={-1} disabled={dis}
                className={`dp-day${outside ? ' out' : ''}${s === value ? ' sel' : ''}${s === today ? ' today' : ''}${s === focus ? ' foc' : ''}`}
                aria-label={d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                aria-pressed={s === value}
                onMouseEnter={() => setFocus(s)} onClick={() => pick(s)}>{d.getDate()}</button>
            );
          })}
        </div>
      )}

      <div className="dp-foot">
        <button type="button" className="dp-link" disabled={off(today)} onClick={() => pick(today)}>Today</button>
        {clearable && value ? <button type="button" className="dp-link mute" onClick={() => { onChange?.(''); close(); }}>Clear</button> : <span className="dp-hint">Arrow keys to move, Enter to pick</span>}
      </div>
    </div>
  );

  return (
    <div className={`dpw${block ? ' block' : ''}${open ? ' is-open' : ''}`}>
      <button ref={btnRef} id={id} type="button" aria-haspopup="dialog" aria-expanded={open} aria-label={ariaLabel ? `${ariaLabel}${value ? `: ${fmt(value)}` : ''}` : undefined}
        className={`dp-btn${pill ? ' pill' : ''}${value ? '' : ' empty'} ${className}`} style={style}
        onClick={() => (open ? close() : openIt())}
        onKeyDown={e => { if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); openIt(); } }}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></svg>
        <span>{value ? fmt(value) : placeholder}</span>
      </button>
      {typeof document !== 'undefined' && pop && createPortal(pop, document.body)}
    </div>
  );
}
