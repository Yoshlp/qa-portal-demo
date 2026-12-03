'use client';
import { useState, useMemo, useEffect, useRef } from 'react';
import { useData } from '../../hooks/useData';
import { fmtD, ini } from '../../lib/constants';
import SearchableDropdown from '../ui/SearchableDropdown';

const PERIOD_COLORS = ['#1a56db', '#c0392b', '#2e7d32', '#e65100', '#6b21a8', '#854f0b'];
const PERIOD_LABELS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const STORAGE_KEY   = 'qa_progress_config';
const PRESETS_KEY   = 'qa_progress_presets';

let _pid = 0, _sid = 0;
function makePeriod() { return { id: _pid++, from: '', to: '' }; }
function makeSlot(analyst = '') {
  return { id: _sid++, analyst, periods: [makePeriod(), makePeriod()] };
}

function loadPresets() {
  try { return JSON.parse(localStorage.getItem(PRESETS_KEY) || '[]') || []; }
  catch { return []; }
}

function loadSaved() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed;
  } catch { return null; }
}

function isIssueByDash(d, dash) {
  if (dash === 'accuracy') return d.accStatus  === 'Issue Found';
  if (dash === 'quality')  return d.qualStatus === 'Issue Found';
  return d.accStatus === 'Issue Found' || d.qualStatus === 'Issue Found';
}

function calcPeriod(deals, analyst, from, to, dash) {
  const all = deals.filter(d => {
    if (analyst && d.analyst !== analyst) return false;
    if (from && String(d.date).slice(0, 10) < from) return false;
    if (to   && String(d.date).slice(0, 10) > to)   return false;
    return true;
  });
  const iss     = all.filter(d => isIssueByDash(d, dash));
  const rate    = all.length ? Math.round(iss.length / all.length * 100) : null;
  const highImp = all.filter(d =>
    (dash !== 'quality'  && d.accImpact  === 'High') ||
    (dash !== 'accuracy' && d.qualImpact === 'High')
  ).length;
  const highRate = all.length ? Math.round(highImp / all.length * 100) : null;
  return { total: all.length, issues: iss.length, rate, highImp, highRate };
}

function PillBtn({ active, onClick, children }) {
  return (
    <button
      className="btn btn-sm"
      style={{ background: active ? 'var(--bg5)' : undefined, fontWeight: active ? 600 : 400 }}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function CompareChart({ chartData }) {
  const canvasRef = useRef(null);
  const chartRef  = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;
    import('chart.js').then(({ Chart, LineController, LineElement, PointElement, LinearScale, CategoryScale, Tooltip, Legend }) => {
      if (cancelled) return;
      Chart.register(LineController, LineElement, PointElement, LinearScale, CategoryScale, Tooltip, Legend);
      if (!canvasRef.current || !chartData.length) return;
      const existing = Chart.getChart(canvasRef.current);
      if (existing) existing.destroy();
      if (chartRef.current) { chartRef.current.destroy(); chartRef.current = null; }

      const analysts = [...new Set(chartData.map(d => d.analyst))];
      const periods  = [...new Set(chartData.map(d => d.period))];

      const datasets = analysts.map((a, ai) => ({
        label: a,
        data: periods.map(p => {
          const found = chartData.find(d => d.analyst === a && d.period === p);
          return found && found.rate !== null ? found.rate : null;
        }),
        borderColor:     PERIOD_COLORS[ai % PERIOD_COLORS.length],
        backgroundColor: PERIOD_COLORS[ai % PERIOD_COLORS.length] + '33',
        tension: 0.3, fill: false, pointRadius: 5, pointHoverRadius: 7, spanGaps: false,
      }));

      chartRef.current = new Chart(canvasRef.current, {
        type: 'line',
        data: { labels: periods, datasets },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: {
            legend: { labels: { font: { size: 12 } } },
            tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${ctx.raw !== null ? ctx.raw + '%' : 'N/A'}` } },
          },
          scales: {
            x: { grid: { color: 'rgba(0,0,0,0.05)' }, ticks: { font: { size: 11 } } },
            y: {
              beginAtZero: true, max: 100,
              grid: { color: 'rgba(0,0,0,0.05)' },
              ticks: { font: { size: 11 }, callback: v => v + '%' },
              title: { display: true, text: 'Issue rate %', color: '#888', font: { size: 11 } },
            },
          },
        },
      });
    });
    return () => {
      cancelled = true;
      if (chartRef.current) { chartRef.current.destroy(); chartRef.current = null; }
    };
  }, [chartData]);

  return <div className="trend-wrap"><canvas ref={canvasRef} /></div>;
}

function PresetModal({ analystNames, onSave, onClose, initialPreset }) {
  const isEdit = !!initialPreset;
  const [name,     setName]     = useState(isEdit ? initialPreset.name : '');
  const [selected, setSelected] = useState(isEdit ? new Set(initialPreset.analysts) : new Set());
  const [search,   setSearch]   = useState('');

  const filtered = useMemo(
    () => search.trim() ? analystNames.filter(a => a.toLowerCase().includes(search.toLowerCase())) : analystNames,
    [analystNames, search]
  );

  function toggle(a) {
    setSelected(prev => { const n = new Set(prev); n.has(a) ? n.delete(a) : n.add(a); return n; });
  }

  function save() {
    const trimmed = name.trim();
    if (!trimmed || selected.size === 0) return;
    const id = isEdit ? initialPreset.id : Date.now();
    onSave({ id, name: trimmed, analysts: analystNames.filter(a => selected.has(a)) });
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }} onClick={onClose}>
      <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 14, padding: '1.75rem', width: 480, maxWidth: '95vw', maxHeight: '88vh', display: 'flex', flexDirection: 'column', gap: 0, boxShadow: '0 24px 64px rgba(0,0,0,0.2)' }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
          <div style={{ fontWeight: 700, fontSize: 16, color: 'var(--text1)' }}>{isEdit ? `Edit preset — ${initialPreset.name}` : 'New preset'}</div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 20, color: 'var(--text4)', lineHeight: 1, padding: '2px 6px', borderRadius: 6 }}>×</button>
        </div>
        <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--text4)', textTransform: 'uppercase', letterSpacing: '.5px', marginBottom: '.35rem' }}>Preset name *</label>
        <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Team A, Week group…" autoFocus style={{ marginBottom: '1.4rem' }} />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '.6rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <label style={{ margin: 0, fontSize: 11, fontWeight: 700, color: 'var(--text4)', textTransform: 'uppercase', letterSpacing: '.5px' }}>Analysts</label>
            {selected.size > 0 && <span style={{ background: '#1a56db', color: '#fff', borderRadius: 10, padding: '1px 8px', fontSize: 11, fontWeight: 700 }}>{selected.size} selected</span>}
          </div>
          <div style={{ display: 'flex', gap: 5 }}>
            <button className="btn btn-sm" onClick={() => setSelected(new Set(analystNames))} style={{ fontSize: 11 }}>All</button>
            <button className="btn btn-sm" onClick={() => setSelected(new Set())} style={{ fontSize: 11 }}>None</button>
          </div>
        </div>
        <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search analysts by name…" style={{ marginBottom: '.5rem', fontSize: 13 }} />
        <div style={{ flex: 1, overflowY: 'auto', minHeight: 160, border: '1px solid var(--border)', borderRadius: 8, padding: '.35rem', marginBottom: '1.4rem', display: 'flex', flexDirection: 'column', gap: 2 }}>
          {filtered.length === 0 && <div style={{ padding: '1.25rem', fontSize: 13, color: 'var(--text4)', textAlign: 'center' }}>No analysts match &ldquo;{search}&rdquo;</div>}
          {filtered.map(a => (
            <label key={a} style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '6px 10px', borderRadius: 6, cursor: 'pointer', fontSize: 13, background: selected.has(a) ? 'rgba(26,86,219,0.08)' : 'transparent', color: selected.has(a) ? '#1a56db' : 'var(--text2)', fontWeight: selected.has(a) ? 600 : 400, transition: 'background .1s', userSelect: 'none' }}>
              <input type="checkbox" checked={selected.has(a)} onChange={() => toggle(a)} style={{ accentColor: '#1a56db', flexShrink: 0, width: 15, height: 15 }} />
              {a}
            </label>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={save} disabled={!name.trim() || selected.size === 0}>
            {isEdit ? 'Save changes' : 'Create preset'}
          </button>
        </div>
      </div>
    </div>
  );
}

function DeletePresetModal({ presets, onDelete, onClose }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }} onClick={onClose}>
      <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 14, padding: '1.75rem', width: 420, maxWidth: '95vw', boxShadow: '0 24px 64px rgba(0,0,0,0.2)', display: 'flex', flexDirection: 'column', gap: 0 }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '.75rem' }}>
          <div style={{ fontWeight: 700, fontSize: 16, color: 'var(--text1)' }}>Delete a preset</div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 20, color: 'var(--text4)', lineHeight: 1, padding: '2px 6px', borderRadius: 6 }}>×</button>
        </div>
        <div style={{ fontSize: 13, color: 'var(--text4)', marginBottom: '1.1rem' }}>Choose which preset to delete. This action cannot be undone.</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          {presets.map(p => (
            <div key={p.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', borderRadius: 9, border: '1px solid var(--border3)', background: 'var(--bg0)' }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text1)' }}>{p.name}</div>
                <div style={{ fontSize: 11, color: 'var(--text4)', marginTop: 1 }}>{p.analysts.length} analyst{p.analysts.length !== 1 ? 's' : ''}</div>
              </div>
              <button className="btn btn-sm btn-danger" style={{ fontSize: 12 }} onClick={() => onDelete(p)}>Delete</button>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.25rem' }}>
          <button className="btn" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

export default function Progress() {
  const { S } = useData();
  const chartRef = useRef(null);

  const saved = typeof window !== 'undefined' ? loadSaved() : null;

  const [dash,           setDash]           = useState(saved?.dash || 'both');
  const [presets,        setPresets]        = useState(() => typeof window === 'undefined' ? [] : loadPresets());
  const [activePresetId, setActivePresetId] = useState(saved?.activePresetId || null);
  const [presetPeriods,  setPresetPeriods]  = useState(() => {
    if (saved?.presetPeriods?.length) return saved.presetPeriods.map(p => ({ ...makePeriod(), from: p.from || '', to: p.to || '' }));
    return [makePeriod(), makePeriod()];
  });

  // Per-analyst date overrides in preset mode: { analystName: [{ id, from, to }] }
  const [presetOverrides, setPresetOverrides] = useState(() => {
    if (saved?.presetOverrides) {
      const o = {};
      Object.entries(saved.presetOverrides).forEach(([analyst, periods]) => {
        o[analyst] = periods.map(p => ({ ...makePeriod(), from: p.from || '', to: p.to || '' }));
      });
      return o;
    }
    return {};
  });

  // Manual slots (used when no preset is active)
  const [slots, setSlots] = useState(() => {
    if (saved?.slots?.length) {
      return saved.slots.map(s => ({
        ...makeSlot(s.analyst || ''),
        periods: s.periods
          ? s.periods.map(p => ({ ...makePeriod(), from: p.from || '', to: p.to || '' }))
          : [
              { ...makePeriod(), from: s.af || '', to: s.at || '' },
              { ...makePeriod(), from: s.bf || '', to: s.bt || '' },
            ],
      }));
    }
    return [makeSlot()];
  });

  const [showModal,       setShowModal]       = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [editingPreset,   setEditingPreset]   = useState(null);

  const activePreset = presets.find(p => p.id === activePresetId) || null;

  const analystNames = useMemo(() => S.analysts.map(a => a.name).filter(Boolean).sort(), [S.analysts]);

  // Persist — when a preset is active, save preset analysts as slots so Progress Report can read them
  useEffect(() => {
    try {
      const currentPreset = presets.find(p => p.id === activePresetId) || null;
      const slotsToSave = currentPreset
        ? currentPreset.analysts.map(analyst => {
            const periods = presetOverrides[analyst] || presetPeriods;
            return {
              analyst,
              af: periods[0]?.from || '', at: periods[0]?.to || '',
              bf: periods[1]?.from || '', bt: periods[1]?.to || '',
              periods,
            };
          })
        : slots.map(s => ({
            analyst: s.analyst,
            af: s.periods[0]?.from || '', at: s.periods[0]?.to || '',
            bf: s.periods[1]?.from || '', bt: s.periods[1]?.to || '',
            periods: s.periods,
          }));
      const overridesToSave = {};
      Object.entries(presetOverrides).forEach(([a, ps]) => {
        overridesToSave[a] = ps.map(p => ({ from: p.from, to: p.to }));
      });
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ dash, activePresetId, presetPeriods, presetOverrides: overridesToSave, slots: slotsToSave }));
    } catch {}
  }, [dash, activePresetId, presetPeriods, presetOverrides, slots, presets]);

  useEffect(() => {
    try { localStorage.setItem(PRESETS_KEY, JSON.stringify(presets)); } catch {}
  }, [presets]);

  // ── Preset period handlers ──
  function addPresetPeriod()    { setPresetPeriods(p => [...p, makePeriod()]); }
  function removePresetPeriod(id) { setPresetPeriods(p => p.filter(x => x.id !== id)); }
  function updatePresetPeriod(id, field, val) { setPresetPeriods(p => p.map(x => x.id === id ? { ...x, [field]: val } : x)); }
  function clearPresetPeriods() { setPresetPeriods(p => p.map(x => ({ ...x, from: '', to: '' }))); }

  // ── Manual slot handlers ──
  function addSlot()              { setSlots(s => [...s, makeSlot()]); }
  function removeSlot(id)         { setSlots(s => s.filter(sl => sl.id !== id)); }
  function updateSlotAnalyst(id, v) { setSlots(s => s.map(sl => sl.id === id ? { ...sl, analyst: v } : sl)); }
  function addSlotPeriod(slotId)  { setSlots(s => s.map(sl => sl.id === slotId ? { ...sl, periods: [...sl.periods, makePeriod()] } : sl)); }
  function removeSlotPeriod(slotId, pid) { setSlots(s => s.map(sl => sl.id === slotId ? { ...sl, periods: sl.periods.filter(p => p.id !== pid) } : sl)); }
  function updateSlotPeriod(slotId, pid, field, val) { setSlots(s => s.map(sl => sl.id === slotId ? { ...sl, periods: sl.periods.map(p => p.id === pid ? { ...p, [field]: val } : p) } : sl)); }
  function clearSlotDates()       { setSlots(s => s.map(sl => ({ ...sl, periods: sl.periods.map(p => ({ ...p, from: '', to: '' })) }))); }
  function clearAllSlots()        { setSlots([makeSlot()]); }

  // ── Override handlers (per-analyst custom dates in preset mode) ──
  function toggleAnalystOverride(analyst) {
    setPresetOverrides(prev => {
      if (prev[analyst]) {
        const n = { ...prev }; delete n[analyst]; return n;
      }
      return { ...prev, [analyst]: presetPeriods.map(() => makePeriod()) };
    });
  }
  function updateAnalystOverridePeriod(analyst, pid, field, val) {
    setPresetOverrides(prev => ({ ...prev, [analyst]: prev[analyst].map(p => p.id === pid ? { ...p, [field]: val } : p) }));
  }
  function addAnalystOverridePeriod(analyst) {
    setPresetOverrides(prev => ({ ...prev, [analyst]: [...prev[analyst], makePeriod()] }));
  }
  function removeAnalystOverridePeriod(analyst, pid) {
    setPresetOverrides(prev => ({ ...prev, [analyst]: prev[analyst].filter(p => p.id !== pid) }));
  }

  // ── Preset actions ──
  function savePreset(p) { setPresets(prev => [...prev, p]); setShowModal(false); }
  function updatePreset(p) { setPresets(prev => prev.map(x => x.id === p.id ? p : x)); setEditingPreset(null); }
  function selectPreset(p) {
    setActivePresetId(p.id);
    setPresetOverrides({});
    setTimeout(() => chartRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
  }
  function clearPreset()  { setActivePresetId(null); setPresetOverrides({}); }
  function deletePreset(p) {
    if (!confirm(`Delete preset "${p.name}"?`)) return;
    setPresets(prev => prev.filter(x => x.id !== p.id));
    if (activePresetId === p.id) setActivePresetId(null);
    setShowDeleteModal(false);
  }

  // ── Compute results ──
  const { cards, chartData } = useMemo(() => {
    const cards = [], chartData = [];

    if (activePreset) {
      // Preset mode — shared periods, but per-analyst overrides take priority
      activePreset.analysts.forEach(analyst => {
        const periods = presetOverrides[analyst] || presetPeriods;
        const periodResults = periods.map((p, pi) => ({
          label: `Period ${PERIOD_LABELS[pi] || pi + 1}`,
          from: p.from, to: p.to,
          color: PERIOD_COLORS[pi % PERIOD_COLORS.length],
          data:  calcPeriod(S.deals, analyst, p.from, p.to, dash),
        }));
        if (!periodResults.some(pr => pr.data.total > 0)) return;
        periodResults.forEach(pr => { if (pr.data.total) chartData.push({ analyst, period: pr.label, rate: pr.data.rate }); });
        const withData = periodResults.filter(pr => pr.data.rate !== null);
        const diff = withData.length >= 2 ? withData[withData.length - 1].data.rate - withData[0].data.rate : null;
        cards.push({ analyst, periodResults, diff, hasOverride: !!presetOverrides[analyst] });
      });
    } else {
      // Manual slot mode — each slot has its own periods
      slots.forEach(sl => {
        if (!sl.analyst) return;
        const periodResults = sl.periods.map((p, pi) => ({
          label: `Period ${PERIOD_LABELS[pi] || pi + 1}`,
          from: p.from, to: p.to,
          color: PERIOD_COLORS[pi % PERIOD_COLORS.length],
          data:  calcPeriod(S.deals, sl.analyst, p.from, p.to, dash),
        }));
        if (!periodResults.some(pr => pr.data.total > 0)) return;
        periodResults.forEach(pr => { if (pr.data.total) chartData.push({ analyst: sl.analyst, period: pr.label, rate: pr.data.rate }); });
        const withData = periodResults.filter(pr => pr.data.rate !== null);
        const diff = withData.length >= 2 ? withData[withData.length - 1].data.rate - withData[0].data.rate : null;
        cards.push({ analyst: sl.analyst, periodResults, diff, slotId: sl.id });
      });
    }

    return { cards, chartData };
  }, [activePreset, presetPeriods, presetOverrides, slots, S.deals, dash]);

  function diffLabel(diff) {
    if (diff === null) return { text: '—',                                color: 'var(--text5)' };
    if (diff === 0)    return { text: 'No change',                        color: 'var(--text5)' };
    if (diff < 0)      return { text: `↓ ${Math.abs(diff)}% fewer issues`, color: '#2e7d32'    };
    return               { text: `↑ ${diff}% more issues`,                color: '#c0392b'      };
  }

  const dashBadge = dash === 'quality' ? 'b-amber' : dash === 'accuracy' ? 'b-blue' : 'b-gray';

  return (
    <div>
      {/* ── Header ── */}
      <div className="sh" style={{ flexWrap: 'wrap', gap: '.5rem', marginBottom: '1rem' }}>
        <div className="stitle">Progress &amp; improvement</div>
        <div style={{ display: 'flex', gap: 4 }}>
          <PillBtn active={dash === 'both'}     onClick={() => setDash('both')}>Both</PillBtn>
          <PillBtn active={dash === 'accuracy'} onClick={() => setDash('accuracy')}>Accuracy</PillBtn>
          <PillBtn active={dash === 'quality'}  onClick={() => setDash('quality')}>Quality</PillBtn>
        </div>
      </div>

      {/* ── Presets bar ── */}
      <div className="card" style={{ marginBottom: '1rem', padding: '.85rem 1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '.5rem', flexWrap: 'wrap' }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text4)', textTransform: 'uppercase', letterSpacing: '.6px', marginRight: 2 }}>Presets</span>
          {presets.length === 0 && <span style={{ fontSize: 12, color: 'var(--text5)' }}>No presets yet</span>}
          {presets.map(p => (
            <span key={p.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
              <button
                className="btn btn-sm"
                onClick={() => selectPreset(p)}
                style={{
                  fontWeight:  activePresetId === p.id ? 700 : 400,
                  background:  activePresetId === p.id ? 'var(--bg5)' : undefined,
                  borderColor: activePresetId === p.id ? '#1a56db' : undefined,
                  color:       activePresetId === p.id ? '#1a56db' : undefined,
                  borderRadius: '7px 0 0 7px',
                }}
              >
                {p.name}
                <span style={{ fontSize: 10, opacity: .65, marginLeft: 5 }}>{p.analysts.length}</span>
              </button>
              <button
                className="btn btn-sm"
                title="Edit preset"
                onClick={() => setEditingPreset(p)}
                style={{ borderRadius: '0 7px 7px 0', borderLeft: 'none', padding: '5px 7px', color: 'var(--text4)', fontSize: 12 }}
              >✎</button>
            </span>
          ))}
          {activePreset && (
            <button className="btn btn-sm" style={{ color: 'var(--text4)', fontSize: 11 }} onClick={clearPreset}>× Clear preset</button>
          )}
          <button className="btn btn-sm btn-primary" onClick={() => setShowModal(true)}>+ New preset</button>
          {presets.length > 0 && (
            <button className="btn btn-sm btn-danger" style={{ fontSize: 11, padding: '3px 8px' }} onClick={() => setShowDeleteModal(true)}>× Delete</button>
          )}
        </div>
      </div>

      {/* ══════════════════════════════════════════
          PRESET MODE — shared periods for all analysts
      ══════════════════════════════════════════ */}
      {activePreset && (
        <div>
          {/* Shared period pickers */}
          <div className="card" style={{ marginBottom: '1rem', padding: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '.85rem', flexWrap: 'wrap', gap: '.5rem' }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text1)' }}>{activePreset.name}</div>
                <div style={{ fontSize: 12, color: 'var(--text4)', marginTop: 2 }}>
                  {activePreset.analysts.length} analysts — periods below apply to all of them
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="btn btn-sm" style={{ color: 'var(--text4)', fontSize: 11 }} onClick={clearPresetPeriods}>× clear dates</button>
                <button className="btn btn-sm btn-primary" style={{ fontSize: 11 }} onClick={addPresetPeriod}>+ Add period</button>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '.6rem' }}>
              {presetPeriods.map((p, pi) => (
                <div key={p.id} style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '.6rem' }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: PERIOD_COLORS[pi % PERIOD_COLORS.length], minWidth: 58 }}>
                    Period {PERIOD_LABELS[pi] || pi + 1}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <label style={{ margin: 0, fontSize: 11, color: 'var(--text4)' }}>From</label>
                    <input type="date" value={p.from} onChange={e => updatePresetPeriod(p.id, 'from', e.target.value)} style={{ fontSize: 12, padding: '4px 6px' }} />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <label style={{ margin: 0, fontSize: 11, color: 'var(--text4)' }}>To</label>
                    <input type="date" value={p.to} onChange={e => updatePresetPeriod(p.id, 'to', e.target.value)} style={{ fontSize: 12, padding: '4px 6px' }} />
                  </div>
                  {presetPeriods.length > 1 && (
                    <button className="btn btn-sm" style={{ fontSize: 11, color: 'var(--text4)', padding: '3px 7px' }} onClick={() => removePresetPeriod(p.id)}>× Remove</button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Chart — right below period pickers */}
          {chartData.length > 0 && (
            <div className="card" style={{ marginBottom: '1rem' }} ref={chartRef}>
              <div className="card-title">Issue rate comparison — {activePreset.name}</div>
              <CompareChart chartData={chartData} />
            </div>
          )}

          {/* Analyst cards */}
          {cards.length === 0 && (
            <div style={{ color: 'var(--text4)', fontSize: 13, padding: '.5rem 0 1rem' }}>
              Set date ranges above to see the comparison for {activePreset.name}.
            </div>
          )}
          {cards.map((c, i) => {
            const dl = diffLabel(c.diff);
            const override = presetOverrides[c.analyst];
            return (
              <div key={`${c.analyst}-${i}`} className="card" style={{ marginBottom: '.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: override ? '.6rem' : '1rem', flexWrap: 'wrap' }}>
                  <div className="av" style={{ width: 36, height: 36, fontSize: 13 }}>{ini(c.analyst)}</div>
                  <div style={{ fontWeight: 600, color: 'var(--text1)' }}>{c.analyst}</div>
                  <span className={`badge ${dashBadge}`} style={{ fontSize: 10 }}>{dash}</span>
                  {override && <span style={{ fontSize: 10, background: '#e65100', color: '#fff', borderRadius: 10, padding: '1px 8px', fontWeight: 700 }}>Custom dates</span>}
                  {c.diff !== null && <span style={{ marginLeft: 'auto', fontSize: 13, fontWeight: 600, color: dl.color }}>{dl.text}</span>}
                  <button
                    className="btn btn-sm"
                    style={{
                      fontSize: 11, padding: '4px 10px', fontWeight: 600,
                      marginLeft: c.diff === null ? 'auto' : undefined,
                      background: override ? 'rgba(230,81,0,0.1)' : 'rgba(26,86,219,0.08)',
                      color:      override ? '#e65100'            : '#1a56db',
                      border:     override ? '1px solid rgba(230,81,0,0.35)' : '1px solid rgba(26,86,219,0.3)',
                    }}
                    onClick={() => toggleAnalystOverride(c.analyst)}
                  >
                    {override ? '× Use shared dates' : '+ Custom dates'}
                  </button>
                </div>

                {/* Per-analyst custom date pickers */}
                {override && (
                  <div style={{ marginBottom: '1rem', padding: '.75rem', background: 'rgba(230,81,0,0.06)', border: '1px solid rgba(230,81,0,0.25)', borderRadius: 8 }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '.5rem' }}>
                      {override.map((p, pi) => (
                        <div key={p.id} style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '.6rem' }}>
                          <span style={{ fontSize: 12, fontWeight: 700, color: PERIOD_COLORS[pi % PERIOD_COLORS.length], minWidth: 58 }}>
                            Period {PERIOD_LABELS[pi] || pi + 1}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                            <label style={{ margin: 0, fontSize: 11, color: 'var(--text4)' }}>From</label>
                            <input type="date" value={p.from} onChange={e => updateAnalystOverridePeriod(c.analyst, p.id, 'from', e.target.value)} style={{ fontSize: 12, padding: '4px 6px' }} />
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                            <label style={{ margin: 0, fontSize: 11, color: 'var(--text4)' }}>To</label>
                            <input type="date" value={p.to} onChange={e => updateAnalystOverridePeriod(c.analyst, p.id, 'to', e.target.value)} style={{ fontSize: 12, padding: '4px 6px' }} />
                          </div>
                          {override.length > 1 && (
                            <button className="btn btn-sm" style={{ fontSize: 11, color: 'var(--text4)', padding: '3px 7px' }} onClick={() => removeAnalystOverridePeriod(c.analyst, p.id)}>× Remove</button>
                          )}
                        </div>
                      ))}
                    </div>
                    <button className="btn btn-sm" style={{ marginTop: '.6rem', fontSize: 11 }} onClick={() => addAnalystOverridePeriod(c.analyst)}>+ Add period</button>
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: `repeat(${c.periodResults.length}, 1fr)`, gap: '.5rem' }}>
                  {c.periodResults.map(({ label, data, from, to, color }) => {
                    const rc = data.rate === null ? 'var(--text4)' : data.rate > 20 ? '#c0392b' : data.rate > 10 ? '#e65100' : '#2e7d32';
                    return (
                      <div key={label} className="metric" style={{ borderLeft: `3px solid ${color}`, paddingLeft: '.75rem' }}>
                        <div className="metric-label" style={{ color }}>{label}{from ? ` (${fmtD(from)}–${to ? fmtD(to) : 'now'})` : ''}</div>
                        <div className="metric-val" style={{ fontSize: 20, color: rc, display: 'flex', alignItems: 'baseline', gap: 6 }}>
                          {data.rate !== null ? `${data.rate}%` : '—'}
                          {data.highRate !== null && (
                            <span style={{ fontSize: 12, fontWeight: 400, color: data.highRate > 10 ? '#c0392b' : 'var(--text4)' }}>({data.highRate}% high impact)</span>
                          )}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text4)' }}>{data.total} reviews · {data.issues} issues · {data.highImp} high impact</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ══════════════════════════════════════════
          MANUAL MODE — individual slots with their own periods
      ══════════════════════════════════════════ */}
      {!activePreset && (
        <div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: '.75rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13, color: 'var(--text4)' }}>Compare analysts across multiple periods. Add as many analysts and periods as you need.</span>
            <button className="btn btn-sm btn-primary" onClick={addSlot}>+ Add analyst</button>
            <button className="btn btn-sm btn-danger" style={{ fontSize: 11, padding: '3px 8px' }} onClick={clearAllSlots}>✕ Clear all</button>
            <button className="btn btn-sm" style={{ color: 'var(--text4)' }} onClick={clearSlotDates}>× clear dates</button>
          </div>

          {/* Chart — fixed above slots so it never moves when analysts are added */}
          {chartData.length > 0 && (
            <div className="card" style={{ marginBottom: '.75rem' }}>
              <div className="card-title">Issue rate comparison</div>
              <CompareChart chartData={chartData} />
            </div>
          )}

          {slots.map((sl, si) => (
            <div key={sl.id} className="card" style={{ marginBottom: '.75rem', padding: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '.85rem' }}>
                <div style={{ fontWeight: 500, fontSize: 13, color: 'var(--text2)' }}>Analyst {si + 1}</div>
                {slots.length > 1 && (
                  <button className="btn btn-sm btn-danger" style={{ padding: '3px 8px', fontSize: 11 }} onClick={() => removeSlot(sl.id)}>× Remove</button>
                )}
              </div>
              <div style={{ marginBottom: '1rem', maxWidth: 240 }}>
                <label style={{ marginTop: 0 }}>Analyst</label>
                <SearchableDropdown options={analystNames} value={sl.analyst} onChange={v => updateSlotAnalyst(sl.id, v)} placeholder="Select analyst" allowBlank={true} blankLabel="All analysts" />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '.6rem' }}>
                {sl.periods.map((p, pi) => (
                  <div key={p.id} style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '.6rem' }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: PERIOD_COLORS[pi % PERIOD_COLORS.length], minWidth: 58 }}>
                      Period {PERIOD_LABELS[pi] || pi + 1}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <label style={{ margin: 0, fontSize: 11, color: 'var(--text4)' }}>From</label>
                      <input type="date" value={p.from} onChange={e => updateSlotPeriod(sl.id, p.id, 'from', e.target.value)} style={{ fontSize: 12, padding: '4px 6px' }} />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <label style={{ margin: 0, fontSize: 11, color: 'var(--text4)' }}>To</label>
                      <input type="date" value={p.to} onChange={e => updateSlotPeriod(sl.id, p.id, 'to', e.target.value)} style={{ fontSize: 12, padding: '4px 6px' }} />
                    </div>
                    {sl.periods.length > 1 && (
                      <button className="btn btn-sm" style={{ fontSize: 11, color: 'var(--text4)', padding: '3px 7px' }} onClick={() => removeSlotPeriod(sl.id, p.id)}>× Remove period</button>
                    )}
                  </div>
                ))}
              </div>
              <button className="btn btn-sm" style={{ marginTop: '.75rem', fontSize: 11 }} onClick={() => addSlotPeriod(sl.id)}>+ Add period</button>
            </div>
          ))}

          {/* Analyst cards */}
          <div style={{ marginTop: '1rem' }}>
            {cards.length === 0 ? (
              <div style={{ color: 'var(--text4)', fontSize: 14, padding: '1rem 0' }}>Select analysts and date ranges above.</div>
            ) : (
              cards.map((c, i) => {
                const dl = diffLabel(c.diff);
                return (
                  <div key={`${c.analyst}-${i}`} className="card" style={{ marginBottom: '.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: '1rem', flexWrap: 'wrap' }}>
                      <div className="av" style={{ width: 36, height: 36, fontSize: 13 }}>{ini(c.analyst)}</div>
                      <div style={{ fontWeight: 600, color: 'var(--text1)' }}>{c.analyst}</div>
                      <span className={`badge ${dashBadge}`} style={{ fontSize: 10 }}>{dash}</span>
                      {c.diff !== null && <span style={{ marginLeft: 'auto', fontSize: 13, fontWeight: 600, color: dl.color }}>{dl.text}</span>}
                      {slots.length > 1 && (
                        <button className="btn btn-sm btn-danger" style={{ fontSize: 11, padding: '3px 8px', marginLeft: c.diff === null ? 'auto' : undefined }} onClick={() => removeSlot(c.slotId)}>× Remove</button>
                      )}
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${c.periodResults.length}, 1fr)`, gap: '.5rem' }}>
                      {c.periodResults.map(({ label, data, from, to, color }) => {
                        const rc = data.rate === null ? 'var(--text4)' : data.rate > 20 ? '#c0392b' : data.rate > 10 ? '#e65100' : '#2e7d32';
                        return (
                          <div key={label} className="metric" style={{ borderLeft: `3px solid ${color}`, paddingLeft: '.75rem' }}>
                            <div className="metric-label" style={{ color }}>{label}{from ? ` (${fmtD(from)}–${to ? fmtD(to) : 'now'})` : ''}</div>
                            <div className="metric-val" style={{ fontSize: 20, color: rc, display: 'flex', alignItems: 'baseline', gap: 6 }}>
                              {data.rate !== null ? `${data.rate}%` : '—'}
                              {data.highRate !== null && (
                                <span style={{ fontSize: 12, fontWeight: 400, color: data.highRate > 10 ? '#c0392b' : 'var(--text4)' }}>({data.highRate}% high impact)</span>
                              )}
                            </div>
                            <div style={{ fontSize: 11, color: 'var(--text4)' }}>{data.total} reviews · {data.issues} issues · {data.highImp} high impact</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {showModal && <PresetModal analystNames={analystNames} onSave={savePreset} onClose={() => setShowModal(false)} />}
      {editingPreset && <PresetModal analystNames={analystNames} onSave={updatePreset} onClose={() => setEditingPreset(null)} initialPreset={editingPreset} />}
      {showDeleteModal && <DeletePresetModal presets={presets} onDelete={deletePreset} onClose={() => setShowDeleteModal(false)} />}
    </div>
  );
}
