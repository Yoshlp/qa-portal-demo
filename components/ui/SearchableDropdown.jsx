'use client';
import { useState, useEffect, useRef } from 'react';

export default function SearchableDropdown({
  options = [],
  value = '',
  onChange,
  placeholder = 'Select...',
  allowBlank = true,
  blankLabel = 'All',
  disabled = false,
}) {
  const [open, setOpen]       = useState(false);
  const [search, setSearch]   = useState('');
  const wrapRef  = useRef(null);
  const inputRef = useRef(null);

  const filtered = options.filter(o =>
    String(o).toLowerCase().includes(search.toLowerCase())
  );

  useEffect(() => {
    function handleClick(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
        setSearch('');
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  useEffect(() => {
    if (open && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  function select(val) {
    setOpen(false);
    setSearch('');
    if (onChange) onChange(val);
  }

  const display = value || '';

  return (
    <div className="sdw" ref={wrapRef}>
      <button
        type="button"
        className="sd-btn"
        disabled={disabled}
        onClick={() => !disabled && setOpen(o => !o)}
        style={{ color: display ? 'var(--text1)' : 'var(--text4)' }}
      >
        {display || placeholder}
      </button>

      {open && (
        <div className="sd-panel open">
          <input
            ref={inputRef}
            className="sd-search"
            type="text"
            placeholder="Type to search..."
            autoComplete="off"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <div className="sd-list">
            {allowBlank && (
              <div
                className={`sd-item${display === '' ? ' active' : ''}`}
                onMouseDown={() => select('')}
              >
                {blankLabel}
              </div>
            )}
            {filtered.length === 0 && (
              <div className="sd-item muted">No results</div>
            )}
            {filtered.map(o => (
              <div
                key={o}
                className={`sd-item${display === o ? ' active' : ''}`}
                onMouseDown={() => select(o)}
              >
                {o}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
