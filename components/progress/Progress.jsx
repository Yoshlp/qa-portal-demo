'use client';
import { useState, useMemo, useEffect } from 'react';
import { useData } from '../../hooks/useData';
import { fmtD, ini, localDateStr } from '../../lib/constants';
import SearchableDropdown from '../ui/SearchableDropdown';
import Chart from '../ui/Chart';
import CountUp from '../ui/CountUp';
import Step from '../ui/Step';
import { toast } from '../ui/Toast';
import { AXIS, yAxis } from '../../lib/chartTheme';

// Did coaching work? Pick analysts, pick a before and after period, read the result.
const V2_KEY      = 'qa_progress_v2';
const OLD_KEY     = 'qa_progress_config';   // written by the earlier version and by the demo seed
const PRESETS_KEY = 'qa_progress_presets';
const MIN_REVIEWS = 10;                     // below this, the result is flagged as thin

const COMPARES = [
  ['4w', '4 weeks vs the 4 before'],
  ['8w', '8 weeks vs the 8 before'],
  ['month', 'This month vs last month'],
  ['custom', 'Custom dates'],
];

function read(key, fallback) {
  try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return v ?? fallback; } catch { return fallback; }
}

function windows(id, custom) {
  if (id === 'custom') return custom;
  const today = new Date();
  const iso = localDateStr;
  if (id === 'month') {
    return {
      before: { from: iso(new Date(today.getFullYear(), today.getMonth() - 1, 1)), to: iso(new Date(today.getFullYear(), today.getMonth(), 0)) },
      after:  { from: iso(new Date(today.getFullYear(), today.getMonth(), 1)), to: iso(today) },
    };
  }
  const days = id === '4w' ? 28 : 56;
  const aFrom = new Date(today); aFrom.setDate(today.getDate() - (days - 1));
  const bTo = new Date(aFrom); bTo.setDate(aFrom.getDate() - 1);
  const bFrom = new Date(bTo); bFrom.setDate(bTo.getDate() - (days - 1));
  return { before: { from: iso(bFrom), to: iso(bTo) }, after: { from: iso(aFrom), to: iso(today) } };
}

function calc(deals, analyst, from, to) {
  const rows = deals.filter(d => {
    if (d.analyst !== analyst) return false;
    const day = String(d.date).slice(0, 10);
    return (!from || day >= from) && (!to || day <= to);
  });
  const issues = rows.filter(d => d.accStatus === 'Issue Found').length;
  const high = rows.filter(d => d.accImpact === 'High').length;
  return { total: rows.length, issues, high, rate: rows.length ? Math.round((issues / rows.length) * 100) : null };
}

const range = w => (w.from || w.to) ? `${w.from ? fmtD(w.from) : 'start'} – ${w.to ? fmtD(w.to) : 'now'}` : 'all time';
const short = d => { const [y, m, day] = d.split('-').map(Number); return new Date(y, m - 1, day).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
const rangeShort = w => (w.from || w.to) ? `${w.from ? short(w.from) : 'start'} – ${w.to ? short(w.to) : 'now'}` : 'all time';
const sameSet = (a, b) => a.length === b.length && a.every(x => b.includes(x));

function Dates({ value, onChange }) {
  return (
    <div className="pg-dates">
      {[['before', 'Before', 'b'], ['after', 'After', 'a']].map(([k, label, tone]) => (
        <div key={k} className={`pg-range ${tone}`}>
          <span className="pg-range-tag">{label}</span>
          <input type="date" aria-label={`${label}: from`} value={value[k].from} max={value[k].to || undefined} onChange={e => onChange({ ...value, [k]: { ...value[k], from: e.target.value } })} />
          <span className="pg-to">to</span>
          <input type="date" aria-label={`${label}: to`} value={value[k].to} min={value[k].from || undefined} onChange={e => onChange({ ...value, [k]: { ...value[k], to: e.target.value } })} />
        </div>
      ))}
    </div>
  );
}

export default function Progress() {
  const { S } = useData();
  const analystNames = useMemo(() => S.analysts.map(a => a.name).filter(Boolean).sort(), [S.analysts]);

  const [presets, setPresets] = useState(() => read(PRESETS_KEY, []));
  const initial = useMemo(() => {
    const v2 = typeof window !== 'undefined' ? read(V2_KEY, null) : null;
    if (v2) return v2;
    // First visit with the new layout: carry over the group from the old one, if any
    const old = typeof window !== 'undefined' ? read(OLD_KEY, null) : null;
    const grp = read(PRESETS_KEY, []).find(p => p.id === old?.activePresetId);
    return { analysts: grp ? grp.analysts : [], compare: '4w', custom: windows('4w'), overrides: {} };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [analysts, setAnalysts]   = useState(initial.analysts || []);
  const [compare, setCompare]     = useState(initial.compare || '4w');
  const [custom, setCustom]       = useState(initial.custom || windows('4w'));
  const [overrides, setOverrides] = useState(initial.overrides || {});
  const [naming, setNaming]       = useState(null);     // string while typing a group name
  const [confirmDel, setConfirmDel] = useState(null);   // group id awaiting a second click

  useEffect(() => { try { localStorage.setItem(V2_KEY, JSON.stringify({ analysts, compare, custom, overrides })); } catch {} }, [analysts, compare, custom, overrides]);
  useEffect(() => { try { localStorage.setItem(PRESETS_KEY, JSON.stringify(presets)); } catch {} }, [presets]);

  const win = useMemo(() => windows(compare, custom), [compare, custom]);
  const remaining = analystNames.filter(n => !analysts.includes(n));
  const activeGroup = presets.find(p => sameSet(p.analysts, analysts));

  function pickCompare(id) {
    if (id === 'custom' && compare !== 'custom') setCustom(windows(compare));   // start from what was showing
    setCompare(id);
  }
  const addAnalyst = n => n && setAnalysts(a => (a.includes(n) ? a : [...a, n]));
  const removeAnalyst = n => { setAnalysts(a => a.filter(x => x !== n)); setOverrides(o => { const c = { ...o }; delete c[n]; return c; }); };
  function useGroup(p) { setAnalysts(p.analysts.filter(n => analystNames.includes(n))); setOverrides({}); }
  function saveGroup() {
    const name = (naming || '').trim();
    if (!name) return;
    setPresets(p => [...p, { id: Date.now(), name, analysts: [...analysts] }]);
    setNaming(null);
    toast(`Saved the group “${name}”.`, 'ok');
  }
  function deleteGroup(p) {
    if (confirmDel !== p.id) { setConfirmDel(p.id); setTimeout(() => setConfirmDel(c => (c === p.id ? null : c)), 3000); return; }
    setPresets(list => list.filter(x => x.id !== p.id)); setConfirmDel(null);
  }

  const rows = useMemo(() => analysts.map(name => {
    const w = overrides[name] || win;
    const b = calc(S.deals, name, w.before.from, w.before.to);
    const a = calc(S.deals, name, w.after.from, w.after.to);
    const diff = a.rate != null && b.rate != null ? a.rate - b.rate : null;
    return { name, w, b, a, diff, own: !!overrides[name] };
  }), [analysts, overrides, win, S.deals]);

  const usable   = rows.filter(r => r.diff !== null);
  const improved = usable.filter(r => r.diff < 0).length;
  const worse    = usable.filter(r => r.diff > 0).length;
  const team = useMemo(() => {
    const sum = k => rows.reduce((s, r) => ({ t: s.t + r[k].total, i: s.i + r[k].issues }), { t: 0, i: 0 });
    const b = sum('b'), a = sum('a');
    return { before: b.t ? Math.round((b.i / b.t) * 100) : null, after: a.t ? Math.round((a.i / a.t) * 100) : null };
  }, [rows]);
  const teamDiff = team.before != null && team.after != null ? team.after - team.before : null;

  const headline = !usable.length ? 'Not enough reviews to compare yet'
    : improved === usable.length ? (usable.length === 1 ? 'Coaching is working' : 'Everyone improved')
    : improved > 0 ? `${improved} of ${usable.length} analysts improved`
    : worse === usable.length ? 'Issue rates went up' : 'No clear change yet';

  const verdict = r => r.diff === null ? ['Not enough data', 'b-gray'] : r.diff < 0 ? ['Improved', 'b-green'] : r.diff > 0 ? ['Got worse', 'b-red'] : ['No change', 'b-gray'];
  const words = d => d === null ? '' : d === 0 ? 'Same issue rate' : `${Math.abs(d)} point${Math.abs(d) !== 1 ? 's' : ''} ${d < 0 ? 'fewer' : 'more'} issues`;

  const step1Done = analysts.length > 0;

  return (
    <div className="prog">
      {/* 1 ── Who */}
      <div className="card pg-card">
        <Step n="1" done={step1Done} title="Who do you want to compare?" sub="Add analysts one by one, or start from a saved group." />
        {presets.length > 0 && (
          <div className="pg-groups" role="group" aria-label="Saved groups">
            <span className="pg-label">Saved groups</span>
            {presets.map(p => (
              <span key={p.id} className={`pg-group${activeGroup?.id === p.id ? ' on' : ''}`}>
                <button onClick={() => useGroup(p)} aria-pressed={activeGroup?.id === p.id}>{p.name}<i>{p.analysts.length}</i></button>
                <button className={`x${confirmDel === p.id ? ' sure' : ''}`} onClick={() => deleteGroup(p)} aria-label={`Delete group ${p.name}`} title="Delete group">{confirmDel === p.id ? 'Delete?' : '×'}</button>
              </span>
            ))}
          </div>
        )}
        <div className="pg-picked">
          {analysts.map(n => (
            <span key={n} className="pg-chip">
              <span className="av">{ini(n)}</span>{n}
              <button onClick={() => removeAnalyst(n)} aria-label={`Remove ${n}`}>×</button>
            </span>
          ))}
          {remaining.length > 0 && (
            <div className="pg-add">
              <SearchableDropdown ariaLabel="Add an analyst" options={remaining} value="" onChange={addAnalyst} placeholder={analysts.length ? '+ Add another' : '+ Add an analyst'} allowBlank={false} />
            </div>
          )}
          {remaining.length > 1 && <button className="btn btn-ghost btn-sm" onClick={() => setAnalysts(analystNames)}>Add everyone</button>}
          {analysts.length > 0 && <button className="btn btn-ghost btn-sm" onClick={() => { setAnalysts([]); setOverrides({}); }}>Clear</button>}
        </div>
        {analysts.length > 0 && !activeGroup && (
          naming === null
            ? <button className="pg-link" onClick={() => setNaming('')}>Save these {analysts.length} as a group</button>
            : (
              <div className="pg-naming reveal">
                <input autoFocus aria-label="Group name" placeholder="Name this group, for example “Coaching group”" value={naming} onChange={e => setNaming(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') saveGroup(); if (e.key === 'Escape') setNaming(null); }} />
                <button className="btn btn-primary btn-sm" onClick={saveGroup} disabled={!naming.trim()}>Save group</button>
                <button className="btn btn-ghost btn-sm" onClick={() => setNaming(null)}>Cancel</button>
              </div>
            )
        )}
      </div>

      {/* 2 ── When */}
      <div className="card pg-card">
        <Step n="2" done={step1Done} title="What do you want to compare?" sub="We compare the issue rate before and after. Pick the two periods." />
        <div className="seg" role="group" aria-label="Compare">
          {COMPARES.map(([v, l]) => <button key={v} className={compare === v ? 'active' : ''} aria-pressed={compare === v} onClick={() => pickCompare(v)}>{l}</button>)}
        </div>
        {compare === 'custom'
          ? <Dates value={custom} onChange={setCustom} />
          : (
            <div className="pg-dates read">
              <span className="pg-range b"><span className="pg-range-tag">Before</span>{range(win.before)}</span>
              <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
              <span className="pg-range a"><span className="pg-range-tag">After</span>{range(win.after)}</span>
            </div>
          )}
      </div>

      {/* 3 ── Result */}
      {!step1Done ? (
        <div className="card pg-empty">
          <div className="todo-empty-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8M15 7h6v6" /></svg></div>
          <div style={{ fontWeight: 600 }}>Pick at least one analyst to see their progress</div>
          <div style={{ fontSize: 13.5, color: 'var(--muted)', marginTop: 2 }}>The result shows up here as soon as you add someone above.</div>
        </div>
      ) : (
        <>
          <div className="pg-hero">
            <div className="pg-hero-main">
              <div className="todo-date">Result</div>
              <h2 className="todo-hello">{headline}</h2>
              {team.before != null && team.after != null && (
                <p className="todo-sub">
                  Team issue rate went from <b>{team.before}%</b> to <b>{team.after}%</b>
                  {teamDiff !== 0 && <> ({Math.abs(teamDiff)} point{Math.abs(teamDiff) !== 1 ? 's' : ''} {teamDiff < 0 ? 'lower' : 'higher'})</>}.
                </p>
              )}
            </div>
            <div className="todo-hero-stats">
              <div><b><CountUp value={improved} /></b><span>Improved</span></div>
              <div><b><CountUp value={usable.length - improved - worse} /></b><span>Same</span></div>
              <div className={worse ? 'warn' : ''}><b><CountUp value={worse} /></b><span>Worse</span></div>
            </div>
            <div className="pg-who">
              {[['Improved', 'good', usable.filter(r => r.diff < 0).sort((a, b) => a.diff - b.diff)], ['Got worse', 'bad', usable.filter(r => r.diff > 0).sort((a, b) => b.diff - a.diff)], ['No change', 'same', usable.filter(r => r.diff === 0)], ['No data', 'none', rows.filter(r => r.diff === null)]]
                .filter(([, , list]) => list.length).map(([label, tone, list]) => (
                  <div key={label} className={`pg-who-row ${tone}`}>
                    <span className="pg-who-label">{label}</span>
                    <div className="pg-who-names">
                      {list.map(r => (
                        <span key={r.name} className="pg-who-chip">{r.name}{r.diff !== null && r.diff !== 0 && <b>{r.diff < 0 ? '−' : '+'}{Math.abs(r.diff)} {Math.abs(r.diff) === 1 ? 'pt' : 'pts'}</b>}</span>
                      ))}
                    </div>
                  </div>
                ))}
            </div>
          </div>

          {rows.some(r => r.b.total || r.a.total) && (
            <div className="card pg-card">
              <div className="card-title">Issue rate, before and after</div>
              <div className="kp-legend" style={{ justifyContent: 'flex-start', margin: '0 0 6px' }}>
                <span><i style={{ background: '#8DB5A6' }} />Before</span>
                <span><i style={{ background: 'var(--accent)' }} />After</span>
              </div>
              <Chart height={260} label="Issue rate before and after for each analyst" deps={[rows]}
                build={p => ({
                  type: 'bar',
                  data: { labels: rows.map(r => r.name), datasets: [
                    { label: 'Before', data: rows.map(r => r.b.rate), backgroundColor: p.sage, borderRadius: 6, maxBarThickness: 38 },
                    { label: 'After',  data: rows.map(r => r.a.rate), backgroundColor: p.accent, borderRadius: 6, maxBarThickness: 38 },
                  ] },
                  options: {
                    plugins: { tooltip: { callbacks: { label: c => { const r = rows[c.dataIndex]; const d = c.dataset.label === 'Before' ? r.b : r.a; return ` ${c.dataset.label}: ${c.raw == null ? 'no reviews' : c.raw + '%'} (${d.total} reviews)`; } } } },
                    scales: { x: AXIS, y: yAxis({ suggestedMax: 40, ticks: { callback: v => v + '%', padding: 8 } }) },
                  },
                })} />
            </div>
          )}

          <div className="pg-cards">
            {rows.map((r, i) => {
              const [vText, vCls] = verdict(r);
              const thin = (r.b.total && r.b.total < MIN_REVIEWS) || (r.a.total && r.a.total < MIN_REVIEWS);
              return (
                <article key={r.name} className={`pg-acard ${r.diff === null ? 'none' : r.diff < 0 ? 'good' : r.diff > 0 ? 'bad' : 'same'}`} style={{ '--d': `${Math.min(i, 8) * 40}ms` }}>
                  <header>
                    <div className="av">{ini(r.name)}</div>
                    <div className="kp-acard-id"><div className="kp-acard-name">{r.name}</div><div className="kp-acard-sub">{words(r.diff) || 'Waiting for reviews in both periods'}</div></div>
                    <span className={`badge ${vCls}`}>{vText}</span>
                  </header>
                  <div className="pg-vs">
                    {[['Before', r.b, r.w.before, 'b'], ['After', r.a, r.w.after, 'a']].map(([label, d, w, tone], k) => (
                      <div key={label} className={`pg-side ${tone}`}>
                        <div className="pg-side-tag">{label}<span>{rangeShort(w)}</span></div>
                        <div className="pg-rate">{d.rate != null ? <><CountUp value={d.rate} />%</> : '—'}</div>
                        <div className="kp-g-bar"><div className={tone === 'a' ? 'ok' : 'mute'} style={{ width: `${d.rate != null ? Math.min(100, d.rate * 2) : 0}%` }} /></div>
                        <div className="pg-meta">{d.total} review{d.total !== 1 ? 's' : ''} · {d.issues} issue{d.issues !== 1 ? 's' : ''} · {d.high} high impact</div>
                      </div>
                    ))}
                  </div>
                  {thin ? <div className="pg-warn">Based on few reviews. Treat this result with caution.</div> : null}
                  {r.own
                    ? <div className="pg-own reveal"><Dates value={r.w} onChange={w => setOverrides(o => ({ ...o, [r.name]: w }))} /><button className="pg-link" onClick={() => setOverrides(o => { const c = { ...o }; delete c[r.name]; return c; })}>Use the shared dates</button></div>
                    : <button className="pg-link" onClick={() => setOverrides(o => ({ ...o, [r.name]: { before: { ...win.before }, after: { ...win.after } } }))}>Use different dates for {r.name.split(' ')[0]}</button>}
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
