'use client';
import { useEffect } from 'react';

// Gives every segmented control (.seg / .tabs) a sliding highlight.
// It measures the .active button and publishes its position as CSS variables;
// globals.css draws and animates the pill from those.
export default function SlidingPills() {
  useEffect(() => {
    const SEL = '.seg, .tabs';
    // Only write when something really changed, so our own writes never re-trigger the observer
    const cls = (box, c, on) => { if (box.classList.contains(c) !== on) box.classList.toggle(c, on); };
    const setVar = (box, k, v) => { if (box.style.getPropertyValue(k) !== v) box.style.setProperty(k, v); };
    const sync = (box, animate) => {
      const el = box.querySelector(':scope > .active');
      if (!el || !el.offsetWidth) { cls(box, 'has-pill', false); return; }
      if (!animate) cls(box, 'no-anim', true);
      setVar(box, '--pill-x', el.offsetLeft + 'px');
      setVar(box, '--pill-y', el.offsetTop + 'px');
      setVar(box, '--pill-w', el.offsetWidth + 'px');
      setVar(box, '--pill-h', el.offsetHeight + 'px');
      cls(box, 'has-pill', true);
      if (!animate) requestAnimationFrame(() => requestAnimationFrame(() => cls(box, 'no-anim', false)));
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
