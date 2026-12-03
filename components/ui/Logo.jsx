'use client';
import { useEffect, useId, useState } from 'react';

// QA Portal mark: a stack of cases with the reviewed one on top.
// Each time `pulse` changes (a page change) or on hover, the stack opens and closes.
const ART = {
  light: (id) => (<>
<defs>
  <linearGradient id={`${id}-tile`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFFFFF"/><stop offset="1" stopColor="#E3EBE7"/></linearGradient>
  <linearGradient id={`${id}-top`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3A9C84"/><stop offset="1" stopColor="#1D5C4F"/></linearGradient>
  <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FBE3A6"/><stop offset=".5" stopColor="#DDB060"/><stop offset="1" stopColor="#A8772B"/></linearGradient>
  <linearGradient id={`${id}-gl`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".22"/><stop offset="1" stopColor="#fff" stopOpacity="0"/></linearGradient>
  <filter id={`${id}-sh`} x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="1.2" stdDeviation=".9" floodColor="#03130E" floodOpacity=".45"/></filter>
</defs>
<rect width="32" height="32" rx="8" fill={`url(#${id}-tile)`}/>

<rect x=".5" y=".5" width="31" height="31" rx="7.5" fill="none" stroke="#C9D6D1"/>
<g className="lg-l3"><polygon points="6.00,21.20 16.00,26.20 16.00,27.80 6.00,22.80" fill="#97B8AC" /><polygon points="16.00,26.20 26.00,21.20 26.00,22.80 16.00,27.80" fill="#7FA597" /><polygon points="16.00,16.20 26.00,21.20 16.00,26.20 6.00,21.20" fill="#B9D3CA" /></g>
<g className="lg-l2"><polygon points="6.00,17.60 16.00,22.60 16.00,24.20 6.00,19.20" fill="#5B9886" /><polygon points="16.00,22.60 26.00,17.60 26.00,19.20 16.00,24.20" fill="#4A8373" /><polygon points="16.00,12.60 26.00,17.60 16.00,22.60 6.00,17.60" fill="#7FB6A6" /></g>
<g className="lg-l1"><g filter={`url(#${id}-sh)`}><polygon points="6.00,13.40 16.00,18.40 16.00,20.40 6.00,15.40" fill="#1A5246" /><polygon points="16.00,18.40 26.00,13.40 26.00,15.40 16.00,20.40" fill="#123F35" /><polygon points="16.00,8.40 26.00,13.40 16.00,18.40 6.00,13.40" fill={`url(#${id}-top)`} /></g>
<path className="lg-ck" d="M12.6 13.3l2.4 1.4 4.6-3.3" fill="none" stroke={`url(#${id}-gold)`} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"/></g>
  </>),
  dark: (id) => (<>
<defs>
  <linearGradient id={`${id}-tile`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2F7F6B"/><stop offset="1" stopColor="#0F3A31"/></linearGradient>
  <linearGradient id={`${id}-top`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFFFFF"/><stop offset="1" stopColor="#E1ECE7"/></linearGradient>
  <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FBE3A6"/><stop offset=".5" stopColor="#DDB060"/><stop offset="1" stopColor="#A8772B"/></linearGradient>
  <linearGradient id={`${id}-gl`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".22"/><stop offset="1" stopColor="#fff" stopOpacity="0"/></linearGradient>
  <filter id={`${id}-sh`} x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="1.2" stdDeviation=".9" floodColor="#03130E" floodOpacity=".45"/></filter>
</defs>
<rect width="32" height="32" rx="8" fill={`url(#${id}-tile)`}/>
<path d="M0 8a8 8 0 0 1 8-8h16a8 8 0 0 1 8 8v5C22 16 10 16 0 13z" fill={`url(#${id}-gl)`}/>
<rect x=".5" y=".5" width="31" height="31" rx="7.5" fill="none" stroke="rgba(255,255,255,.14)"/>
<g className="lg-l3"><polygon points="6.00,21.20 16.00,26.20 16.00,27.80 6.00,22.80" fill="#2A6E5E" /><polygon points="16.00,26.20 26.00,21.20 26.00,22.80 16.00,27.80" fill="#1F5A4C" /><polygon points="16.00,16.20 26.00,21.20 16.00,26.20 6.00,21.20" fill="#3E8E7A" /></g>
<g className="lg-l2"><polygon points="6.00,17.60 16.00,22.60 16.00,24.20 6.00,19.20" fill="#3D8471" /><polygon points="16.00,22.60 26.00,17.60 26.00,19.20 16.00,24.20" fill="#2E6E5E" /><polygon points="16.00,12.60 26.00,17.60 16.00,22.60 6.00,17.60" fill="#5FA893" /></g>
<g className="lg-l1"><g filter={`url(#${id}-sh)`}><polygon points="6.00,13.40 16.00,18.40 16.00,20.40 6.00,15.40" fill="#BFD3CB" /><polygon points="16.00,18.40 26.00,13.40 26.00,15.40 16.00,20.40" fill="#97B5AA" /><polygon points="16.00,8.40 26.00,13.40 16.00,18.40 6.00,13.40" fill={`url(#${id}-top)`} /></g>
<path className="lg-ck" d="M12.6 13.3l2.4 1.4 4.6-3.3" fill="none" stroke={`url(#${id}-gold)`} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"/></g>
  </>),
};

export default function Logo({ size = 32, variant = 'light', pulse, title }) {
  const raw = useId().replace(/:/g, '');
  const id = 'lg' + raw;
  const [n, setN] = useState(0);
  useEffect(() => { if (pulse !== undefined) setN(x => x + 1); }, [pulse]);
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className="logo-mark"
      role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}
      onMouseEnter={() => setN(x => x + 1)} style={{ flexShrink: 0, display: 'block', overflow: 'visible' }}>
      <g key={n} className={n ? 'lg-anim' : undefined}>{ART[variant](id)}</g>
    </svg>
  );
}
