'use client';
import { useEffect, useRef } from 'react';

// Interactive backdrop for the sign-in screen.
// Left: a slowly drifting network of nodes that connect and light up near the pointer.
// Right: a dot grid that is revealed under the pointer (drawn with CSS, see globals.css).
export default function LoginBackdrop() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const aside = canvas.parentElement;
    const panel = aside.parentElement.querySelector('.login-panel');
    const ctx = canvas.getContext('2d');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let W = 0, H = 0, dpr = 1, nodes = [], raf = 0, last = 0, visible = true;
    const waves = [];   // click shockwaves
    const mouse = { x: 0, y: 0, tx: 0, ty: 0, on: 0, ton: 0 };

    const rnd = (a, b) => a + Math.random() * (b - a);

    function resize() {
      const r = aside.getBoundingClientRect();
      W = r.width; H = r.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = W * dpr; canvas.height = H * dpr;
      canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.max(26, Math.min(86, Math.round((W * H) / 15000)));
      nodes = Array.from({ length: n }, () => ({
        x: rnd(0, W), y: rnd(0, H), vx: rnd(-14, 14), vy: rnd(-14, 14), r: rnd(1.3, 2.8), p: rnd(0, 6.28), z: rnd(0.2, 1),
      }));
      if (!mouse.on) { mouse.x = mouse.tx = W * 0.62; mouse.y = mouse.ty = H * 0.4; }
      draw(0);
    }

    function draw(dt) {
      ctx.clearRect(0, 0, W, H);
      // smooth pointer
      mouse.x += (mouse.tx - mouse.x) * Math.min(1, dt * 9);
      mouse.y += (mouse.ty - mouse.y) * Math.min(1, dt * 9);
      mouse.on += (mouse.ton - mouse.on) * Math.min(1, dt * 5);

      const R = 260, LINK = 135;
      // parallax: the whole field leans away from the pointer, near nodes more than far ones
      const ox = (mouse.x - W / 2) / W, oy = (mouse.y - H / 2) / H;
      // soft light that follows the pointer
      const g = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 280);
      g.addColorStop(0, `rgba(120,225,180,${0.06 + 0.13 * mouse.on})`);
      g.addColorStop(1, 'rgba(120,225,180,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

      for (const n of nodes) {
        if (!still) {
          n.x += n.vx * dt; n.y += n.vy * dt; n.p += dt * 1.2;
          // gentle pull toward the pointer
          const dx = mouse.x - n.x, dy = mouse.y - n.y, d = Math.hypot(dx, dy);
          if (mouse.on > 0.05 && d < R && d > 1) {
            const RING = 90;   // nodes settle around this distance, so they never pile up under the pointer
            const f = (d > RING ? (1 - d / R) * 42 : -(1 - d / RING) * 190) * mouse.on;
            n.x += (dx / d) * f * dt; n.y += (dy / d) * f * dt;
          }
          if (n.x < -20) n.x = W + 20; else if (n.x > W + 20) n.x = -20;
          if (n.y < -20) n.y = H + 20; else if (n.y > H + 20) n.y = -20;
        }
      }

      for (let k = waves.length - 1; k >= 0; k--) {
        const w = waves[k]; w.t += dt; w.r = w.t * 520;
        if (w.t > 1.3) { waves.splice(k, 1); continue; }
        for (const n of nodes) {
          const d = Math.hypot(n.x - w.x, n.y - w.y);
          if (Math.abs(d - w.r) < 38 && d > 1) { const f = (1 - w.t / 1.3) * 520 * dt; n.x += ((n.x - w.x) / d) * f; n.y += ((n.y - w.y) / d) * f; }
        }
        ctx.strokeStyle = `rgba(170,240,210,${0.55 * (1 - w.t / 1.3)})`; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, 6.2832); ctx.stroke();
      }
      const P = n => ({ x: n.x - ox * 46 * n.z, y: n.y - oy * 46 * n.z });
      ctx.lineWidth = 1;
      const deg = new Uint8Array(nodes.length);
      const near4 = new Set(nodes.map((n, i) => [Math.hypot(P(n).x - mouse.x, P(n).y - mouse.y), i]).sort((a, b) => a[0] - b[0]).slice(0, 4).map(x => x[1]));
      for (let i = 0; i < nodes.length; i++) {
        const a = P(nodes[i]);
        for (let j = i + 1; j < nodes.length; j++) {
          if (deg[i] >= 3) break;
          if (deg[j] >= 3) continue;
          const b = P(nodes[j]), d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < LINK) {
            deg[i]++; deg[j]++;
            const near = Math.max(0, 1 - Math.hypot((a.x + b.x) / 2 - mouse.x, (a.y + b.y) / 2 - mouse.y) / R) * mouse.on;
            ctx.strokeStyle = `rgba(150,230,196,${(1 - d / LINK) * (0.18 + 0.45 * near)})`;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
        }
        // links from the pointer to close nodes
        const dm = Math.hypot(a.x - mouse.x, a.y - mouse.y);
        if (mouse.on > 0.05 && dm < R && near4.has(i)) {
          ctx.strokeStyle = `rgba(190,245,220,${(1 - dm / R) * 0.6 * mouse.on})`;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
        }
      }
      // ring around the pointer so it is obvious the field is following it
      if (mouse.on > 0.05) { ctx.strokeStyle = `rgba(190,245,220,${0.5 * mouse.on})`; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 14 + 3 * Math.sin(performance.now() / 260), 0, 6.2832); ctx.stroke(); }
      for (const n0 of nodes) {
        const n = P(n0);
        const dm = Math.hypot(n.x - mouse.x, n.y - mouse.y);
        const glow = Math.max(0, 1 - dm / R) * mouse.on;
        const tw = 0.6 + 0.25 * Math.sin(n0.p);
        ctx.fillStyle = `rgba(200,244,224,${Math.min(1, tw + glow * 0.6)})`;
        ctx.beginPath(); ctx.arc(n.x, n.y, n0.r + glow * 1.6, 0, 6.2832); ctx.fill();
        if (glow > 0.25) { ctx.fillStyle = `rgba(150,235,200,${glow * 0.14})`; ctx.beginPath(); ctx.arc(n.x, n.y, n0.r + 6 * glow, 0, 6.2832); ctx.fill(); }
      }
    }

    function frame(t) {
      raf = requestAnimationFrame(frame);
      if (!visible) return;
      const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
      draw(dt);
    }

    // Pointer: moves the network light and the dot-grid spotlight on the right
    let pending = false, px = 0, py = 0;
    function onMove(e) {
      px = e.clientX; py = e.clientY;
      if (pending) return; pending = true;
      requestAnimationFrame(() => {
        pending = false;
        const a = aside.getBoundingClientRect();
        mouse.tx = px - a.left; mouse.ty = py - a.top;
        mouse.ton = px >= a.left && px <= a.right && py >= a.top && py <= a.bottom ? 1 : 0.0;
        if (panel) { const p = panel.getBoundingClientRect(); panel.style.setProperty('--px', `${px - p.left}px`); panel.style.setProperty('--py', `${py - p.top}px`); panel.style.setProperty('--glow', '1'); }
      });
    }
    function onDown(e) {
      const a = aside.getBoundingClientRect();
      if (e.clientX < a.left || e.clientX > a.right || e.clientY < a.top || e.clientY > a.bottom || still) return;
      waves.push({ x: e.clientX - a.left, y: e.clientY - a.top, t: 0, r: 0 });
    }
    // account cards get a light that follows the pointer
    function onCard(e) {
      const c = e.target.closest?.('.demo-acc'); if (!c) return;
      const r = c.getBoundingClientRect(); c.style.setProperty('--cx', `${e.clientX - r.left}px`); c.style.setProperty('--cy', `${e.clientY - r.top}px`);
    }
    function onLeave() { mouse.ton = 0; if (panel) panel.style.setProperty('--glow', '0'); }
    const onVis = () => { visible = !document.hidden; };

    resize();
    const ro = new ResizeObserver(resize); ro.observe(aside);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointermove', onCard, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    document.addEventListener('visibilitychange', onVis);
    if (!still) raf = requestAnimationFrame(frame);
    else { const redraw = () => draw(0.016); window.addEventListener('pointermove', redraw, { passive: true }); }

    return () => {
      cancelAnimationFrame(raf); ro.disconnect();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointermove', onCard);
      window.removeEventListener('pointerdown', onDown);
      document.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  return <canvas ref={ref} className="login-canvas" aria-hidden="true" />;
}
