'use client';
import { useEffect, useRef, useCallback } from 'react';

let _showToast = null;

export function toast(msg, type = 'ok') {
  if (_showToast) _showToast(msg, type);
}

export default function Toast() {
  const elRef   = useRef(null);
  const timerRef = useRef(null);

  const show = useCallback((msg, type) => {
    const el = elRef.current;
    if (!el) return;
    el.textContent = msg;
    el.className = `toast t-${type}`;
    clearTimeout(timerRef.current);
    requestAnimationFrame(() => el.classList.add('show'));
    timerRef.current = setTimeout(() => el.classList.remove('show'), 2800);
  }, []);

  useEffect(() => {
    _showToast = show;
    return () => { _showToast = null; };
  }, [show]);

  return <div ref={elRef} className="toast" />;
}
