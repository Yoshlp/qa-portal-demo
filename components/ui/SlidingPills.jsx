'use client';
import { useEffect } from 'react';

// Gives every segmented control (.seg / .tabs) a sliding highlight.
// It measures the .active button and publishes its position as CSS variables;
// globals.css draws and animates the pill from those.
export default function SlidingPills() {
  useEffect(() => {
    const SEL = '.seg, .tabs';
    const sync = (box, animate) => {
      const el = box.querySelector(':scope > .active');
      if (!el || !el.offsetWidth) { box.classList.remove('has-pill'); return; }
      if (!animate) box.classList.add('no-anim');
      box.style.setProperty('--pill-x', el.offsetLeft + 'px');
      box.style.setProperty('--pill-y', el.offsetTop + 'px');
      box.style.setProperty('--pill-w', el.offsetWidth + 'px');
      box.style.setProperty('--pill-h', el.offsetHeight + 'px');
      box.classList.add('has-pill');
      if (!animate) requestAnimationFrame(() => requestAnimationFrame(() => box.classList.remove('no-anim')));
    };
    const seen = new WeakSet();
    const all = () => document.querySelectorAll(SEL).forEach(b => {
      const first = !seen.has(b) || !b.classList.contains('has-pill');
      seen.add(b);
      sync(b, !first);
    });
    all();
    let raf = 0;
    const queue = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(all); };
    const mo = new MutationObserver(queue);
    mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    window.addEventListener('resize', queue);
    document.fonts?.ready.then(queue);
    return () => { mo.disconnect(); window.removeEventListener('resize', queue); cancelAnimationFrame(raf); };
  }, []);
  return null;
}
