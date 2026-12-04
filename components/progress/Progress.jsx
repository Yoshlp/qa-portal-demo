'use client';
import { useState, useMemo, useEffect } from 'react';
import { useData } from '../../hooks/useData';
import { fmtD, ini, localDateStr } from '../../lib/constants';
import SearchableDropdown from '../ui/SearchableDropdown';
import DatePicker from '../ui/DatePicker';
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
  ['3m', 'Last 3 months'],
  ['custom', 'Custom periods'],
];
let _id = 0;
const withIds = list => list.map(w => ({ ...w, id: `${Date.now()}-${_id++}` }));
// Two periods read as Before / After; more than two are numbered (or carry their own label, like a month name)
const labelFor = (n, i, w) => w?.label || (n === 2 ? ['Before', 'After'][i] : `Period ${i + 1}`);

function read(key, fallback) {
  try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return v ?? fallback; } catch { return fallback; }
}

function windows(id, custom) {
  if (id === 'custom') return custom;
  const today = new Date();
  const iso = localDateStr;
  const monthName = d => d.toLocaleDateString('en-US', { month: 'short' });
  if (id === 'month' || id === '3m') {
    const count = id === 'month' ? 2 : 3;
    return Array.from({ length: count }, (_, k) => {
      const back = count - 1 - k;
      const start = new Date(today.getFullYear(), today.getMonth() - back, 1);
      const end = back === 0 ? today : new Date(today.getFullYear(), today.getMonth() - back + 1, 0);
      return { from: iso(start), to: iso(end), ...(id === '3m' ? { label: monthName(start) } : {}) };
    });
  }
  const days = id === '4w' ? 28 : 56;
  const aFrom = new Date(today); aFrom.setDate(today.getDate() - (days - 1));
  const bTo = new Date(aFrom); bTo.setDate(aFrom.getDate() - 1);
  const bFrom = new Date(bTo); bFrom.setDate(bTo.getDate() - (days - 1));
  return [{ from: iso(bFrom), to: iso(bTo) }, { from: iso(aFrom), to: iso(today) }];
}

const hexToRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
// Shades from light to the accent colour, so later periods read as stronger
function shades(n, accent) {
  const from = hexToRgb('#B9D3C9'), to = hexToRgb(/^#[0-9a-f]{6}$/i.test(accent) ? accent : '#1F6B57');
  return Array.from({ length: n }, (_, i) => {
    const t = n === 1 ? 1 : i / (n - 1);
    return '#' + from.map((c, k) => Math.round(c + (to[k] - c) * t).toString(16).padStart(2, '0')).join('');
  });
}

function calc(deals, match, from, to) {
  const rows = deals.filter(d => {
    if (!match(d)) return false;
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
  const n = value.length;
  const set = (i, patch) => onChange(value.map((w, k) => (k === i ? { ...w, ...patch } : w)));
  function add() {
    const last = value[value.length - 1];
    let from = '';
    if (last?.to) { const [y, m, d] = last.to.split('-').map(Number); const nx = new Date(y, m - 1, d + 1); const t = new Date(); from = localDateStr(nx > t ? t : nx); }
    onChange([...value, ...withIds([{ from, to: localDateStr(new Date()) }])]);
  }
  return (
    <div className="pg-dates col">
      {value.map((w, i) => (
        <div key={w.id || i} className={`pg-range ${i === n - 1 ? 'a' : 'b'}`}>
          <span className="pg-range-tag">{labelFor(n, i, w)}</span>
          <DatePicker ariaLabel={`${labelFor(n, i, w)}: from`} value={w.from} max={w.to || undefined} onChange={v => set(i, { from: v })} />
          <span className="pg-to">to</span>
          <DatePicker ariaLabel={`${labelFor(n, i, w)}: to`} value={w.to} min={w.from || undefined} onChange={v => set(i, { to: v })} />
          {n > 2 && <button className="pg-rm" onClick={() => onChange(value.filter((_, k) => k !== i))} aria-label={`Remove ${labelFor(n, i, w)}`} title="Remove period">×</button>}
        </div>
      ))}
      <button className="btn btn-sm" onClick={add} disabled={n >= 8}>+ Add period</button>
    </div>
  );
}

export default function Progress() {
  const { S } = useData();
  const analystNames = useMemo(() => S.analysts.map(a => a.name).filter(Boolean).sort(), [S.analysts]);

  const [presets, setPresets] = useState(() => read(PRESETS_KEY, []));
  const initial = useMemo(() => {
    const v2 = typeof window !== 'undefined' ? read(V2_KEY, null) : null;
    if (v2) {
      const fix = x => Array.isArray(x) ? withIds(x) : (x?.before ? withIds([x.before, x.after]) : null);
      const overrides = {};
      Object.entries(v2.overrides || {}).forEach(([k, val]) => { const f = fix(val); if (f) overrides[k] = f; });
      return { ...v2, custom: fix(v2.custom) || withIds(windows('4w')), overrides };
    }
    // First visit with the new layout: carry over the group from the old one, if any
    const old = typeof window !== 'undefined' ? read(OLD_KEY, null) : null;
    const grp = read(PRESETS_KEY, []).find(p => p.id === old?.activePresetId);
    return { analysts: grp ? grp.analysts : [], compare: '4w', custom: withIds(windows('4w')), overrides: {} };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [kind, setKind]           = useState(initial.kind || 'analyst');   // what is being compared: analyst | group | tl
  const [analysts, setAnalysts]   = useState(initial.analysts || []);
  const [groupIds, setGroupIds]   = useState(initial.groupIds || []);
  const [tls, setTls]             = useState(initial.tls || []);
  const [rankIdx, setRankIdx]     = useState(null);
  const [compare, setCompare]     = useState(initial.compare || '4w');
  const [custom, setCustom]       = useState(initial.custom);
  const [overrides, setOverrides] = useState(initial.overrides || {});
  const [naming, setNaming]       = useState(null);     // string while typing a group name
  const [confirmDel, setConfirmDel] = useState(null);   // group id awaiting a second click

  useEffect(() => { try { localStorage.setItem(V2_KEY, JSON.stringify({ kind, analysts, groupIds, tls, compare, custom, overrides })); } catch {} }, [kind, analysts, groupIds, tls, compare, custom, overrides]);
  useEffect(() => { try { localStorage.setItem(PRESETS_KEY, JSON.stringify(presets)); } catch {} }, [presets]);

  const win = useMemo(() => windows(compare, custom), [compare, custom]);
  const remaining = analystNames.filter(n => !analysts.includes(n));
  const activeGroup = presets.find(p => sameSet(p.analysts, analysts));

  function pickCompare(id) {
    if (id === 'custom' && compare !== 'custom') setCustom(withIds(windows(compare)));   // start from what was showing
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

  const n = win.length;
  const tlNames = useMemo(() => S.teamLeaders.map(t => t.name).filter(Boolean).sort(), [S.teamLeaders]);
  // The things being compared: people, saved groups of people, or team leaders (all of their clients' reviews)
  const entities = useMemo(() => {
    if (kind === 'group') return presets.filter(p => groupIds.includes(p.id)).map(p => ({ key: `g${p.id}`, name: p.name, sub: `${p.analysts.length} analysts`, match: d => p.analysts.includes(d.analyst) }));
    if (kind === 'tl') return tls.map(t => ({ key: `t${t}`, name: t, sub: 'Team leader', match: d => d.tl === t }));
    return analysts.map(a => ({ key: a, name: a, sub: '', match: d => d.analyst === a }));
  }, [kind, analysts, groupIds, tls, presets]);
  const noun = kind === 'group' ? 'groups' : kind === 'tl' ? 'team leaders' : 'analysts';

  const rows = useMemo(() => entities.map(e => {
    const ws = overrides[e.key] || win;
    const ps = ws.map((w, i) => ({ ...w, ...calc(S.deals, e.match, w.from, w.to), label: labelFor(ws.length, i, w) }));
    const withData = ps.filter(x => x.rate != null);
    const diff = withData.length >= 2 ? withData[withData.length - 1].rate - withData[0].rate : null;
    return { key: e.key, name: e.name, sub: e.sub, ps, diff, own: !!overrides[e.key] };
  }), [entities, overrides, win, S.deals]);

  const usable   = rows.filter(r => r.diff !== null);
  const improved = usable.filter(r => r.diff < 0).length;
  const worse    = usable.filter(r => r.diff > 0).length;
  const teamSeries = useMemo(() => Array.from({ length: n }, (_, i) => {
    const sum = rows.reduce((t, r) => (r.ps[i] ? { t: t.t + r.ps[i].total, i: t.i + r.ps[i].issues } : t), { t: 0, i: 0 });
    return sum.t ? Math.round((sum.i / sum.t) * 100) : null;
  }), [rows, n]);
  const teamKnown = teamSeries.filter(x => x != null);
  const teamDiff = teamKnown.length >= 2 ? teamKnown[teamKnown.length - 1] - teamKnown[0] : null;

  const headline = !usable.length ? 'Not enough reviews to compare yet'
    : improved === usable.length ? (usable.length === 1 ? 'Coaching is working' : 'Everyone improved')
    : improved > 0 ? `${improved} of ${usable.length} ${noun} improved`
    : worse === usable.length ? 'Issue rates went up' : 'No clear change yet';

  const ri = Math.min(rankIdx ?? n - 1, n - 1);
  const ranking = useMemo(() => {
    const val = r => r.ps[ri]?.rate;
    const withRate = rows.filter(r => val(r) != null).sort((a, b) => val(a) - val(b));
    return { withRate, without: rows.filter(r => val(r) == null), best: withRate.length ? val(withRate[0]) : null };
  }, [rows, ri]);

  const verdict = r => r.diff === null ? ['Not enough data', 'b-gray'] : r.diff < 0 ? ['Improved', 'b-green'] : r.diff > 0 ? ['Got worse', 'b-red'] : ['No change', 'b-gray'];
  const words = d => d === null ? '' : d === 0 ? 'Same issue rate' : `${Math.abs(d)} point${Math.abs(d) !== 1 ? 's' : ''} ${d < 0 ? 'fewer' : 'more'} issues`;

  const step1Done = entities.length > 0;

  return (
    <div className="prog">
      {/* 1 ── Who */}
      <div className="card pg-card">
        <Step n="1" done={step1Done} title="Who do you want to compare?" sub="Compare people, saved groups or whole teams. They are all measured over the same periods." />
        <div className="seg" role="group" aria-label="Compare">
          {[['analyst', 'Analysts'], ['group', 'Groups'], ['tl', 'Team leaders']].map(([v, l]) => (
            <button key={v} className={kind === v ? 'active' : ''} aria-pressed={kind === v} onClick={() => { setKind(v); setRankIdx(null); }}>{l}</button>
          ))}
        </div>
        {kind === 'analyst' && (
          <>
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
                </>
        )}
        {kind === 'group' && (
          presets.length === 0
            ? <div className="pg-hint">You have no saved groups yet. Switch to <b>Analysts</b>, pick some people and choose <b>Save these as a group</b>. Then you can compare groups against each other here.</div>
            : (
              <div className="pg-groups" role="group" aria-label="Groups to compare">
                {presets.map(p => {
                  const on = groupIds.includes(p.id);
                  return (
                    <span key={p.id} className={`pg-group${on ? ' on' : ''}`}>
                      <button onClick={() => setGroupIds(g => (on ? g.filter(x => x !== p.id) : [...g, p.id]))} aria-pressed={on}>{on && <span aria-hidden="true">✓</span>}{p.name}<i>{p.analysts.length}</i></button>
                    </span>
                  );
                })}
                <button className="btn btn-ghost btn-sm" onClick={() => setGroupIds(groupIds.length === presets.length ? [] : presets.map(p => p.id))}>{groupIds.length === presets.length ? 'Clear' : 'Select all'}</button>
              </div>
            )
        )}
        {kind === 'tl' && (
          <div className="pg-groups" role="group" aria-label="Team leaders to compare">
            {tlNames.map(t => {
              const on = tls.includes(t);
              return (
                <span key={t} className={`pg-group${on ? ' on' : ''}`}>
                  <button onClick={() => setTls(l => (on ? l.filter(x => x !== t) : [...l, t]))} aria-pressed={on}>{on && <span aria-hidden="true">✓</span>}{t}</button>
                </span>
              );
            })}
            <button className="btn btn-ghost btn-sm" onClick={() => setTls(tls.length === tlNames.length ? [] : tlNames)}>{tls.length === tlNames.length ? 'Clear' : 'Select all'}</button>
          </div>
        )}
      </div>

      {/* 2 ── When */}
      <div className="card pg-card">
        <Step n="2" done={step1Done} title="What do you want to compare?" sub="We compare the issue rate across periods. Use a quick option, or build your own with as many periods as you need." />
        <div className="seg" role="group" aria-label="Compare">
          {COMPARES.map(([v, l]) => <button key={v} className={compare === v ? 'active' : ''} aria-pressed={compare === v} onClick={() => pickCompare(v)}>{l}</button>)}
        </div>
        {compare === 'custom'
          ? <Dates value={custom} onChange={setCustom} />
          : (
            <div className="pg-dates read">
              {win.map((w, i) => (
                <span key={i} className="pg-seq">
                  {i > 0 && <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                  <span className={`pg-range ${i === n - 1 ? 'a' : 'b'}`}><span className="pg-range-tag">{labelFor(n, i, w)}</span>{range(w)}</span>
                </span>
              ))}
            </div>
          )}
      </div>

      {/* 3 ── Result */}
      {!step1Done ? (
        <div className="card pg-empty">
          <div className="todo-empty-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8M15 7h6v6" /></svg></div>
          <div style={{ fontWeight: 600 }}>Pick what you want to compare to see the result</div>
          <div style={{ fontSize: 13.5, color: 'var(--muted)', marginTop: 2 }}>The result shows up here as soon as you choose someone above.</div>
        </div>
      ) : (
        <>
          <div className="pg-hero">
            <div className="pg-hero-main">
              <div className="todo-date">Result</div>
              <h2 className="todo-hello">{headline}</h2>
              {teamKnown.length >= 2 && (
                <p className="todo-sub">
                  Team issue rate: <b>{teamSeries.map(x => (x == null ? '—' : `${x}%`)).join(' → ')}</b>
                  {teamDiff !== 0 && <> ({Math.abs(teamDiff)} point{Math.abs(teamDiff) !== 1 ? 's' : ''} {teamDiff < 0 ? 'lower' : 'higher'} overall)</>}.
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

          {rows.some(r => r.ps.some(x => x.total)) && (
            <div className="card pg-card">
              <div className="card-title">Issue rate by period</div>
              <div className="kp-legend" style={{ justifyContent: 'flex-start', margin: '0 0 6px' }}>
                {win.map((w, i) => <span key={i}><i className="pg-sw" data-i={i} style={{ background: shades(n, typeof window === 'undefined' ? '' : getComputedStyle(document.body).getPropertyValue('--accent').trim())[i] }} />{labelFor(n, i, w)}</span>)}
              </div>
              <Chart height={260} label="Issue rate for each item in each period" deps={[rows, n]}
                build={p => {
                  const colors = shades(n, p.accent);
                  return {
                    type: 'bar',
                    data: { labels: rows.map(r => r.name), datasets: win.map((w, i) => ({
                      label: labelFor(n, i, w), data: rows.map(r => r.ps[i]?.rate ?? null), backgroundColor: colors[i], borderRadius: 6, maxBarThickness: 34,
                    })) },
                    options: {
                      plugins: { tooltip: { callbacks: { label: c => { const d = rows[c.dataIndex].ps[c.datasetIndex]; return ` ${c.dataset.label}: ${c.raw == null ? 'no reviews' : c.raw + '%'} (${d?.total ?? 0} reviews)`; } } } },
                      scales: { x: AXIS, y: yAxis({ suggestedMax: 40, ticks: { callback: v => v + '%', padding: 8 } }) },
                    },
                  };
                }} />
            </div>
          )}

          {rows.length >= 2 && (
            <div className="card pg-card">
              <div className="pg-rank-head">
                <div>
                  <div className="card-title" style={{ marginBottom: 2 }}>Side by side</div>
                  <div className="step-sub">Who has the lowest issue rate in <b>{labelFor(n, ri, win[ri])}</b>{win[ri] ? ` (${rangeShort(win[ri])})` : ''}.</div>
                </div>
                {n > 1 && (
                  <div className="seg" role="group" aria-label="Period">
                    {win.map((w, i) => <button key={i} className={ri === i ? 'active' : ''} aria-pressed={ri === i} onClick={() => setRankIdx(i)}>{labelFor(n, i, w)}</button>)}
                  </div>
                )}
              </div>
              <ol className="pg-rank">
                {ranking.withRate.map((r, i) => {
                  const d = r.ps[ri], gap = d.rate - ranking.best;
                  return (
                    <li key={r.key} style={{ '--d': `${Math.min(i, 10) * 35}ms` }}>
                      <span className={`rank-badge rank-${i < 3 ? i + 1 : 'n'}`}>{i + 1}</span>
                      <span className="pg-rank-name">{r.name}</span>
                      <div className="kp-g-bar"><div className={i === 0 ? 'ok' : 'mute'} style={{ width: `${Math.min(100, d.rate * 2)}%` }} /></div>
                      <b className="pg-rank-rate">{d.rate}%</b>
                      <span className="pg-rank-meta">{d.total} reviews{gap > 0 ? ` · +${gap} pt${gap !== 1 ? 's' : ''} vs best` : i === 0 ? ' · best' : ''}</span>
                    </li>
                  );
                })}
                {ranking.without.map(r => (
                  <li key={r.key} className="none"><span className="rank-badge rank-n">–</span><span className="pg-rank-name">{r.name}</span><span className="pg-rank-meta" style={{ gridColumn: '3 / -1' }}>No reviews in this period</span></li>
                ))}
              </ol>
            </div>
          )}

          <div className="pg-cards" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(min(${n > 3 ? 640 : n > 2 ? 520 : 380}px, 100%), 1fr))` }}>
            {rows.map((r, i) => {
              const [vText, vCls] = verdict(r);
              const thin = r.ps.some(x => x.total && x.total < MIN_REVIEWS);
              const rates = r.ps.filter(x => x.rate != null).map(x => `${x.rate}%`).join(' → ');
              return (
                <article key={r.name} className={`pg-acard ${r.diff === null ? 'none' : r.diff < 0 ? 'good' : r.diff > 0 ? 'bad' : 'same'}`} style={{ '--d': `${Math.min(i, 8) * 40}ms` }}>
                  <header>
                    <div className="av">{ini(r.name)}</div>
                    <div className="kp-acard-id"><div className="kp-acard-name">{r.name}</div><div className="kp-acard-sub">{r.diff === null ? 'Waiting for reviews in at least two periods' : `${words(r.diff)} overall${r.ps.length > 2 ? ` · ${rates}` : ''}`}</div></div>
                    <span className={`badge ${vCls}`}>{vText}</span>
                  </header>
                  <div className="pg-vs" style={{ gridTemplateColumns: `repeat(${r.ps.length}, minmax(0, 1fr))` }}>
                    {r.ps.map((d, k) => {
                      const prev = r.ps.slice(0, k).reverse().find(x => x.rate != null);
                      const step = d.rate != null && prev ? d.rate - prev.rate : null;
                      const last = k === r.ps.length - 1;
                      return (
                        <div key={k} className={`pg-side ${last ? 'a' : 'b'}`}>
                          <div className="pg-side-tag">{d.label}<span>{rangeShort(d)}</span></div>
                          <div className="pg-rate">{d.rate != null ? <><CountUp value={d.rate} />%</> : '—'}
                            {step != null && step !== 0 && <em className={step < 0 ? 'ok' : 'bad'} title="Change from the previous period">{step < 0 ? '▼' : '▲'}{Math.abs(step)}</em>}
                          </div>
                          <div className="kp-g-bar"><div className={last ? 'ok' : 'mute'} style={{ width: `${d.rate != null ? Math.min(100, d.rate * 2) : 0}%` }} /></div>
                          <div className="pg-meta">{d.total} review{d.total !== 1 ? 's' : ''} · {d.issues} issue{d.issues !== 1 ? 's' : ''} · {d.high} high impact</div>
                        </div>
                      );
                    })}
                  </div>
                  {thin ? <div className="pg-warn">Based on few reviews in at least one period. Treat this result with caution.</div> : null}
                  {r.own
                    ? <div className="pg-own reveal"><Dates value={overrides[r.key]} onChange={w => setOverrides(o => ({ ...o, [r.key]: w }))} /><button className="pg-link" onClick={() => setOverrides(o => { const c = { ...o }; delete c[r.key]; return c; })}>Use the shared periods</button></div>
                    : <button className="pg-link" onClick={() => setOverrides(o => ({ ...o, [r.key]: withIds(win) }))}>Use different periods for {kind === 'analyst' ? r.name.split(' ')[0] : r.name}</button>}
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
