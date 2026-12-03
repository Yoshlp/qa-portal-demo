'use client';
import { useState, useEffect, useRef, useId, useMemo } from 'react';

// Modern dropdown used everywhere in the portal.
// options: strings, or { value, label } objects.
// Search shows automatically for longer lists; keyboard: ↑ ↓ Enter Esc.
const norm = o => (o && typeof o === 'object') ? { value: String(o.value), label: o.label ?? String(o.value) } : { value: String(o), label: String(o) };

function Highlight({ text, q }) {
  if (!q) return text;
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return text;
  return <>{text.slice(0, i)}<mark>{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>;
}

const Check = () => (
  <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

export default function SearchableDropdown({
  options = [],
  value = '',
  onChange,
  placeholder = 'Select…',
  allowBlank = true,
  blankLabel = 'All',
  disabled = false,
  searchable,
  clearable,
  ariaLabel,
  id,
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [hi, setHi] = useState(0);
  const wrapRef = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const btnRef = useRef(null);
  const listId = useId();

  const opts = useMemo(() => options.map(norm), [options]);
  const showSearch = searchable ?? opts.length > 7;
  const canClear = (clearable ?? allowBlank) && value !== '' && value != null;

  const items = useMemo(() => {
    const f = opts.filter(o => o.label.toLowerCase().includes(search.toLowerCase()));
    return (allowBlank && !search ? [{ value: '', label: blankLabel, blank: true }] : []).concat(f);
  }, [opts, search, allowBlank, blankLabel]);

  const current = opts.find(o => o.value === String(value ?? ''));
  const display = current ? current.label : (value ? String(value) : '');

  useEffect(() => {
    function onDoc(e) { if (wrapRef.current && !wrapRef.current.contains(e.target)) close(); }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  useEffect(() => {
    if (!open) return;
    const idx = Math.max(0, items.findIndex(i => i.value === String(value ?? '')));
    setHi(idx);
    if (showSearch) setTimeout(() => inputRef.current?.focus(), 10);
    else setTimeout(() => listRef.current?.focus(), 10);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => { setHi(0); }, [search]);

  useEffect(() => {
    const el = listRef.current?.querySelector(`[data-i="${hi}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [hi]);

  function close() { setOpen(false); setSearch(''); }
  function pick(v) { close(); onChange?.(v); btnRef.current?.focus(); }

  function onKey(e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setHi(h => Math.min(items.length - 1, h + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHi(h => Math.max(0, h - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (items[hi]) pick(items[hi].value); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); btnRef.current?.focus(); }
    else if (e.key === 'Tab') close();
  }

  return (
    <div className={`sdw${open ? ' is-open' : ''}`} ref={wrapRef}>
      <button
        ref={btnRef}
        id={id}
        type="button"
        className={`sd-btn${canClear ? ' has-value' : ''}`}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        onClick={() => !disabled && (open ? close() : setOpen(true))}
        onKeyDown={e => { if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); setOpen(true); } }}
      >
        <span className={`sd-val${display ? '' : ' is-ph'}`}>{display || placeholder}</span>
        <svg className="sd-chev" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {canClear && !disabled && (
        <button type="button" className="sd-clear" aria-label={`Clear ${ariaLabel || placeholder}`} onClick={() => onChange?.('')}>
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 2l6 6M8 2L2 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
        </button>
      )}

      {open && (
        <div className="sd-panel open" onKeyDown={onKey}>
          {showSearch && (
            <div className="sd-search-wrap">
              <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.8" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M10.6 10.6L14 14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
              <input
                ref={inputRef}
                className="sd-search"
                type="text"
                placeholder="Search…"
                autoComplete="off"
                value={search}
                onChange={e => setSearch(e.target.value)}
                aria-controls={listId}
                aria-activedescendant={`${listId}-${hi}`}
              />
            </div>
          )}
          <div className="sd-list" id={listId} role="listbox" ref={listRef} tabIndex={-1}>
            {items.length === 0 && <div className="sd-empty">No matches for “{search}”</div>}
            {items.map((o, i) => {
              const sel = o.value === String(value ?? '');
              return (
                <div
                  key={o.value + i}
                  id={`${listId}-${i}`}
                  data-i={i}
                  role="option"
                  aria-selected={sel}
                  className={`sd-item${sel ? ' sel' : ''}${i === hi ? ' hi' : ''}${o.blank ? ' blank' : ''}`}
                  onMouseEnter={() => setHi(i)}
                  onMouseDown={e => { e.preventDefault(); pick(o.value); }}
                >
                  <span className="sd-item-label"><Highlight text={o.label} q={search} /></span>
                  {sel && <span className="sd-tick"><Check /></span>}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
