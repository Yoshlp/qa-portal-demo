'use client';
import { useMemo, useState } from 'react';
import { useData } from '../../hooks/useData';
import { useAuth } from '../../hooks/useAuth';
import { api } from '../../lib/api';
import { logActivity } from '../../lib/activity';
import { localDateStr, fmtD, SUBMISSION_TYPES } from '../../lib/constants';
import SearchableDropdown from '../ui/SearchableDropdown';
import Chart from '../ui/Chart';
import CountUp from '../ui/CountUp';
import Modal from '../ui/Modal';
import { toast } from '../ui/Toast';
import { AXIS, yAxis } from '../../lib/chartTheme';

const TARGET = 20; // analyst issue-rate target (%)

const PERIODS = [
  { id: '4w',  label: '4 weeks', weeks: 4 },
  { id: 'mtd', label: 'This month' },
  { id: '8w',  label: '8 weeks', weeks: 8 },
  { id: 'all', label: 'All time' },
];

function periodRange(id) {
  const today = new Date();
  const to = localDateStr(today);
  if (id === 'all') return { from: '', to: '' };
  if (id === 'mtd') return { from: localDateStr(new Date(today.getFullYear(), today.getMonth(), 1)), to };
  // Whole weeks: from the Monday (weeks - 1) weeks ago through today
  const p = PERIODS.find(x => x.id === id);
  const f = new Date(today);
  f.setDate(f.getDate() + (f.getDay() === 0 ? -6 : 1 - f.getDay()) - (p.weeks - 1) * 7);
  return { from: localDateStr(f), to };
}

function weekKey(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + (dt.getDay() === 0 ? -6 : 1 - dt.getDay()));
  return localDateStr(dt);
}
const shortDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const fmtMins = m => (m == null || isNaN(m) ? '—' : `${Math.round(m)} min`);

function rateTone(r) { return r > TARGET ? 'var(--bad)' : r > TARGET - 5 ? 'var(--warn)' : 'var(--ok)'; }

function Result({ d }) {
  if (d.accStatus === 'Issue Found') {
    return <span className="badge b-red"><span className="dot" style={{ background: 'currentColor' }} />{d.accIssueType || 'Issue found'}</span>;
  }
  return <span className="badge b-green"><span className="dot" style={{ background: 'currentColor' }} />No issues</span>;
}
function Impact({ v }) {
  if (!v) return <span style={{ color: 'var(--text5)' }}>—</span>;
  const cls = v === 'High' ? 'b-red' : v === 'Medium' ? 'b-amber' : 'b-gray';
  return <span className={`badge ${cls}`}>{v}</span>;
}
function Delta({ now, prev, invert, unit = '' }) {
  if (prev == null || isNaN(prev) || prev === 0 && now === 0) return null;
  const diff = Math.round((now - prev) * 10) / 10;
  if (diff === 0) return <span className="metric-sub">Same as previous period</span>;
  const good = invert ? diff < 0 : diff > 0;
  return (
    <span className="metric-sub" style={{ color: good ? 'var(--ok)' : 'var(--bad)' }}>
      {diff > 0 ? '▲' : '▼'} {Math.abs(diff)}{unit} vs previous period
    </span>
  );
}

export default function Overview({ openEdit }) {
  const { S, loadAll } = useData();
  const { currentUser, canEditDeal, canChallenge } = useAuth();

  const [period, setPeriod]   = useState('4w');
  const [tl, setTl]           = useState('');
  const [analyst, setAnalyst] = useState('');
  const [client, setClient]   = useState('');
  const [type, setType]       = useState('');

  // Case list controls
  const [q, setQ]           = useState('');
  const [result, setResult] = useState('');
  const [page, setPage]     = useState(1);
  const PAGE = 12;

  const [view, setView]           = useState(null);
  const [confirmDel, setConfirmDel] = useState(null);
  const [dispute, setDispute]     = useState(null);
  const [reason, setReason]       = useState('');

  const range = periodRange(period);

  const filtered = useMemo(() => S.deals.filter(d => {
    if (range.from && d.date < range.from) return false;
    if (range.to && d.date > range.to) return false;
    if (tl && d.tl !== tl) return false;
    if (analyst && d.analyst !== analyst) return false;
    if (client && d.client !== client) return false;
    if (type && d.submissionType !== type) return false;
    return true;
  }), [S.deals, range.from, range.to, tl, analyst, client, type]);

  // Same filters except the analyst, so the ranking table keeps showing everyone
  const peers = useMemo(() => analyst ? S.deals.filter(d => {
    if (range.from && d.date < range.from) return false;
    if (range.to && d.date > range.to) return false;
    if (tl && d.tl !== tl) return false;
    if (client && d.client !== client) return false;
    if (type && d.submissionType !== type) return false;
    return true;
  }) : filtered, [S.deals, filtered, range.from, range.to, tl, analyst, client, type]);

  // Same filters, previous period of equal length (for the deltas)
  const previous = useMemo(() => {
    if (!range.from) return null;
    const [y, m, d] = range.from.split('-').map(Number);
    const start = new Date(y, m - 1, d);
    const [y2, m2, d2] = range.to.split('-').map(Number);
    const len = Math.round((new Date(y2, m2 - 1, d2) - start) / 864e5) + 1;
    const pTo = new Date(start); pTo.setDate(pTo.getDate() - 1);
    const pFrom = new Date(start); pFrom.setDate(pFrom.getDate() - len);
    const f = localDateStr(pFrom), t = localDateStr(pTo);
    const rows = S.deals.filter(x => x.date >= f && x.date <= t
      && (!tl || x.tl === tl) && (!analyst || x.analyst === analyst) && (!client || x.client === client) && (!type || x.submissionType === type));
    return rows.length ? rows : null;
  }, [S.deals, range.from, range.to, tl, analyst, client, type]);

  function statsOf(rows) {
    const total  = rows.length;
    const issues = rows.filter(d => d.accStatus === 'Issue Found').length;
    const high   = rows.filter(d => d.accImpact === 'High').length;
    const timed  = rows.filter(d => d.handleMins);
    const mins   = timed.length ? timed.reduce((s, d) => s + d.handleMins, 0) / timed.length : null;
    return { total, issues, high, rate: pct(issues, total), mins };
  }
  const cur  = useMemo(() => statsOf(filtered), [filtered]);
  const prev = useMemo(() => previous ? statsOf(previous) : null, [previous]);

  // Weekly trend
  const weekly = useMemo(() => {
    const map = {};
    filtered.forEach(d => {
      const k = weekKey(d.date);
      map[k] = map[k] || { total: 0, issues: 0 };
      map[k].total++;
      if (d.accStatus === 'Issue Found') map[k].issues++;
    });
    const keys = Object.keys(map).sort();
    return { labels: keys.map(k => `Week of ${shortDate(k)}`), short: keys.map(shortDate), totals: keys.map(k => map[k].total), rates: keys.map(k => pct(map[k].issues, map[k].total)) };
  }, [filtered]);

  // Issues by type
  const byType = useMemo(() => {
    const map = {};
    filtered.forEach(d => { if (d.accStatus === 'Issue Found') map[d.accIssueType || 'Other'] = (map[d.accIssueType || 'Other'] || 0) + 1; });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [filtered]);

  // Per analyst
  const analysts = useMemo(() => {
    const map = {};
    peers.forEach(d => {
      const a = map[d.analyst] = map[d.analyst] || { name: d.analyst, total: 0, issues: 0, high: 0, mins: 0, timed: 0 };
      a.total++;
      if (d.accStatus === 'Issue Found') a.issues++;
      if (d.accImpact === 'High') a.high++;
      if (d.handleMins) { a.mins += d.handleMins; a.timed++; }
    });
    return Object.values(map).map(a => ({ ...a, rate: pct(a.issues, a.total), avgMins: a.timed ? a.mins / a.timed : null }))
      .sort((a, b) => b.rate - a.rate);
  }, [peers]);

  // Per client
  const clients = useMemo(() => {
    const map = {};
    filtered.forEach(d => {
      const c = map[d.client] = map[d.client] || { name: d.client, total: 0, issues: 0 };
      c.total++; if (d.accStatus === 'Issue Found') c.issues++;
    });
    return Object.values(map).map(c => ({ ...c, rate: pct(c.issues, c.total) })).sort((a, b) => b.rate - a.rate).slice(0, 6);
  }, [filtered]);

  // Case list
  const cases = useMemo(() => {
    const term = q.trim().toLowerCase();
    return filtered.filter(d => {
      if (result === 'issue' && d.accStatus !== 'Issue Found') return false;
      if (result === 'clean' && d.accStatus === 'Issue Found') return false;
      if (result === 'high' && d.accImpact !== 'High') return false;
      if (term && !`${d.dealId} ${d.analyst} ${d.client}`.toLowerCase().includes(term)) return false;
      return true;
    }).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }, [filtered, q, result]);
  const pages = Math.max(1, Math.ceil(cases.length / PAGE));
  const curPage = Math.min(page, pages);
  const shown = cases.slice((curPage - 1) * PAGE, curPage * PAGE);

  const tlOpts      = useMemo(() => S.teamLeaders.map(t => t.name), [S.teamLeaders]);
  const analystOpts = useMemo(() => S.analysts.map(a => a.name), [S.analysts]);
  const clientOpts  = useMemo(() => S.clients.map(c => c.name), [S.clients]);
  const anyFilter = tl || analyst || client || type;

  function resetFilters() { setTl(''); setAnalyst(''); setClient(''); setType(''); setPage(1); }

  async function doDelete() {
    const d = confirmDel;
    const res = await api({ action: 'deleteDeal', id: d.id });
    setConfirmDel(null); setView(null);
    if (res.success) {
      logActivity('del', `Deleted review of case ${d.dealId}`, currentUser?.name);
      toast('Review deleted.', 'ok');
      loadAll(false);
    } else toast(res.error || 'Could not delete the review.', 'err');
  }

  async function sendDispute() {
    if (!reason.trim()) { toast('Explain why the review should change.', 'err'); return; }
    const d = dispute;
    const res = await api({ action: 'saveChallenge', data: JSON.stringify({
      dealId: d.dealId, dealDbId: d.id, analyst: d.analyst, client: d.client, dealDate: d.date,
      submittedBy: currentUser?.name, reason: reason.trim(),
    }) });
    if (res.success) {
      logActivity('info', `Disputed the review of case ${d.dealId}`, currentUser?.name);
      toast('Dispute sent to the QA team.', 'ok');
      setDispute(null); setReason(''); setView(null);
      loadAll(false);
    } else toast(res.error || 'Could not send the dispute.', 'err');
  }

  const disputed = useMemo(() => new Set(S.challenges.map(c => c.dealDbId)), [S.challenges]);

  return (
    <div>
      {/* ── Filters ── */}
      <div className="card" style={{ padding: 14, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <div className="seg" role="group" aria-label="Period">
          {PERIODS.map(p => (
            <button key={p.id} className={period === p.id ? 'active' : ''} aria-pressed={period === p.id}
              onClick={() => { setPeriod(p.id); setPage(1); }}>{p.label}</button>
          ))}
        </div>
        <div style={{ flex: '1 1 150px', minWidth: 150, maxWidth: 220 }}><SearchableDropdown options={tlOpts} value={tl} onChange={v => { setTl(v); setPage(1); }} placeholder="All team leaders" allowBlank blankLabel="All team leaders" /></div>
        <div style={{ flex: '1 1 150px', minWidth: 150, maxWidth: 220 }}><SearchableDropdown options={analystOpts} value={analyst} onChange={v => { setAnalyst(v); setPage(1); }} placeholder="All analysts" allowBlank blankLabel="All analysts" /></div>
        <div style={{ flex: '1 1 150px', minWidth: 150, maxWidth: 220 }}><SearchableDropdown options={clientOpts} value={client} onChange={v => { setClient(v); setPage(1); }} placeholder="All clients" allowBlank blankLabel="All clients" /></div>
        <div style={{ flex: '1 1 150px', minWidth: 150, maxWidth: 220 }}><SearchableDropdown ariaLabel="Review type" options={SUBMISSION_TYPES.map(t => t.name)} value={type} onChange={v => { setType(v); setPage(1); }} placeholder="All review types" allowBlank blankLabel="All review types" /></div>
        {anyFilter && <button className="btn btn-ghost btn-sm" onClick={resetFilters}>Clear filters</button>}
      </div>

      {analyst && (
        <div className="filter-note">
          <span>Showing only <b>{analyst}</b>. The numbers, charts and cases below are for this analyst.</span>
          <button className="btn btn-ghost btn-sm" onClick={() => { setAnalyst(''); setPage(1); }}>Show everyone</button>
        </div>
      )}

      {/* ── Headline numbers ── */}
      <div className="grid4" style={{ marginBottom: 16 }}>
        <div className="metric">
          <div className="metric-label">Cases reviewed</div>
          <div className="metric-val"><CountUp value={cur.total} /></div>
          {prev && <Delta now={cur.total} prev={prev.total} />}
        </div>
        <div className="metric">
          <div className="metric-label">Issue rate <span style={{ color: 'var(--text5)' }}>(target {TARGET}% or less)</span></div>
          <div className="metric-val" style={{ color: rateTone(cur.rate) }}><CountUp value={cur.rate} />%</div>
          {prev ? <Delta now={cur.rate} prev={prev.rate} invert unit=" pts" /> : <span className="metric-sub">{cur.issues} cases with issues</span>}
        </div>
        <div className="metric">
          <div className="metric-label">High-impact issues</div>
          <div className="metric-val"><CountUp value={cur.high} /></div>
          <span className="metric-sub">{pct(cur.high, cur.total)}% of reviewed cases</span>
        </div>
        <div className="metric">
          <div className="metric-label">Avg handling time</div>
          <div className="metric-val">{cur.mins ? <CountUp value={Math.round(cur.mins)} /> : '—'}<span style={{ fontSize: 15, fontWeight: 500, color: 'var(--muted)', marginLeft: 4 }}>min</span></div>
          <span className="metric-sub">From the case management system</span>
        </div>
      </div>

      {/* ── Trend + issue types ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.7fr) minmax(0,1fr)', gap: 16 }} className="ov-row">
        <div className="card">
          <div className="card-title">Issue rate by week</div>
          <div className="chart-legend">
            <span><i style={{ background: 'var(--accent)' }} />Issue rate</span>
            <span><i style={{ background: 'var(--accent-soft)', border: '1px solid var(--line)' }} />Cases reviewed</span>
            <span><i style={{ background: 'none', borderTop: '2px dashed var(--bad)', height: 0, borderRadius: 0 }} />Target {TARGET}%</span>
          </div>
          {weekly.labels.length ? (
            <Chart
              height={250}
              label="Issue rate and cases reviewed by week"
              deps={[weekly]}
              build={p => ({
                type: 'bar',
                data: {
                  labels: weekly.short,
                  datasets: [
                    { type: 'line', label: 'Issue rate', data: weekly.rates, yAxisID: 'y', borderColor: p.accent, backgroundColor: p.accent, borderWidth: 2.5, pointRadius: 3, pointHoverRadius: 5, tension: 0.25, order: 0 },
                    { type: 'line', label: 'Target', data: weekly.rates.map(() => TARGET), yAxisID: 'y', borderColor: p.bad, borderDash: [5, 4], borderWidth: 1.5, pointRadius: 0, order: 1 },
                    { type: 'bar', label: 'Cases reviewed', data: weekly.totals, yAxisID: 'y1', backgroundColor: p.soft, borderRadius: 4, maxBarThickness: 34, order: 2 },
                  ],
                },
                options: {
                  interaction: { mode: 'index', intersect: false },
                  plugins: { tooltip: { callbacks: {
                    title: items => weekly.labels[items[0].dataIndex],
                    label: c => c.dataset.label === 'Cases reviewed' ? ` ${c.raw} cases reviewed` : ` ${c.dataset.label}: ${c.raw}%`,
                  } } },
                  scales: {
                    x: AXIS,
                    y: yAxis({ suggestedMax: 40, ticks: { callback: v => v + '%', padding: 8 } }),
                    y1: { position: 'right', beginAtZero: true, grid: { display: false }, border: { display: false }, ticks: { padding: 8, precision: 0 } },
                  },
                },
              })}
            />
          ) : <div className="empty">No reviews match these filters.</div>}
        </div>

        <div className="card">
          <div className="card-title">Issues by type</div>
          {byType.length ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {byType.map(([name, n]) => (
                <div key={name}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, marginBottom: 5 }}>
                    <span>{name}</span>
                    <span className="num" style={{ color: 'var(--muted)' }}>{n} <span style={{ color: 'var(--text5)' }}>({pct(n, cur.issues)}%)</span></span>
                  </div>
                  <div className="pbar" style={{ height: 8, marginTop: 0 }}>
                    <div className="pfill grow-bar" style={{ width: `${pct(n, byType[0][1])}%`, background: 'var(--accent)' }} />
                  </div>
                </div>
              ))}
            </div>
          ) : <div className="empty">No issues in this period.</div>}
        </div>
      </div>

      {/* ── Analysts + clients ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.7fr) minmax(0,1fr)', gap: 16 }} className="ov-row">
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '18px 20px 6px' }}>
            <div className="card-title" style={{ marginBottom: 4 }}>Analysts</div>
            <div style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 10 }}>Sorted by issue rate. The marker on each bar is the {TARGET}% target. Click an analyst to filter the dashboard.</div>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr>
                <th>Analyst</th><th className="num">Reviewed</th><th className="num">Issues</th>
                <th style={{ width: '32%' }}>Issue rate</th><th className="num">High impact</th><th className="num">Avg handling</th>
              </tr></thead>
              <tbody>
                {analysts.map(a => (
                  <tr key={a.name} className={`row-pick${analyst === a.name ? ' picked' : ''}`} onClick={() => { setAnalyst(analyst === a.name ? '' : a.name); setPage(1); }} title={analyst === a.name ? 'Click to clear this filter' : `Filter the dashboard by ${a.name}`}>
                    <td style={{ fontWeight: 500 }}>{a.name}</td>
                    <td className="num">{a.total}</td>
                    <td className="num">{a.issues}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ position: 'relative', flex: 1, height: 8, background: 'var(--bg5)', borderRadius: 999 }}>
                          <div className="grow-bar" style={{ width: `${Math.min(a.rate * 2, 100)}%`, height: '100%', borderRadius: 999, background: rateTone(a.rate) }} />
                          <div style={{ position: 'absolute', left: `${TARGET * 2}%`, top: -3, bottom: -3, width: 2, background: 'var(--ink)', opacity: .35 }} />
                        </div>
                        <span className="num" style={{ width: 38, fontWeight: 600, color: rateTone(a.rate) }}>{a.rate}%</span>
                      </div>
                    </td>
                    <td className="num">{a.high}</td>
                    <td className="num">{fmtMins(a.avgMins)}</td>
                  </tr>
                ))}
                {!analysts.length && <tr><td colSpan={6} className="empty">No reviews match these filters.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-title">Clients with the most issues</div>
          {clients.map(c => (
            <div key={c.name} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 0', borderBottom: '1px solid var(--line-2)' }}>
              <span style={{ flex: 1, fontSize: 14 }}>{c.name}</span>
              <span className="num" style={{ fontSize: 13, color: 'var(--muted)' }}>{c.issues} of {c.total}</span>
              <span className="num" style={{ width: 44, textAlign: 'right', fontWeight: 600, color: rateTone(c.rate) }}>{c.rate}%</span>
            </div>
          ))}
          {!clients.length && <div className="empty">No reviews match these filters.</div>}
        </div>
      </div>

      {/* ── Case list ── */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '16px 20px', flexWrap: 'wrap' }}>
          <div className="card-title" style={{ margin: 0, flex: 1 }}>Reviewed cases <span style={{ color: 'var(--text5)', fontWeight: 400 }}>{cases.length}</span></div>
          <div className="search-bar" style={{ width: 260 }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
            <input aria-label="Search cases" placeholder="Search reference, analyst or client" value={q} onChange={e => { setQ(e.target.value); setPage(1); }} />
          </div>
          <div className="seg" role="group" aria-label="Result">
            {[['', 'All'], ['issue', 'With issues'], ['high', 'High impact'], ['clean', 'No issues']].map(([v, l]) => (
              <button key={v} className={result === v ? 'active' : ''} aria-pressed={result === v} onClick={() => { setResult(v); setPage(1); }}>{l}</button>
            ))}
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr>
              <th>Case</th><th>Work date</th><th>Analyst</th><th>Client</th><th>Review type</th><th>Result</th><th>Impact</th><th>Reviewer</th><th aria-label="Actions" />
            </tr></thead>
            <tbody>
              {shown.map(d => (
                <tr key={d.id}>
                  <td><button className="deal-link" style={{ background: 'none', border: 'none', cursor: 'pointer', font: 'inherit', fontWeight: 500 }} onClick={() => setView(d)}>{d.dealId}</button></td>
                  <td className="num" style={{ textAlign: 'left', color: 'var(--muted)' }}>{shortDate(d.date)}</td>
                  <td>{d.analyst}</td>
                  <td style={{ color: 'var(--muted)' }}>{d.client}</td>
                  <td style={{ color: 'var(--muted)' }}>{d.submissionType}</td>
                  <td><Result d={d} />{disputed.has(d.id) && <span className="badge b-purple" style={{ marginLeft: 6 }}>Disputed</span>}</td>
                  <td><Impact v={d.accImpact} /></td>
                  <td style={{ color: 'var(--muted)' }}>{d.submittedBy}</td>
                  <td style={{ textAlign: 'right' }}><button className="btn btn-sm" onClick={() => setView(d)}>Details</button></td>
                </tr>
              ))}
              {!shown.length && <tr><td colSpan={9} className="empty">No cases match. Try another filter or clear the search.</td></tr>}
            </tbody>
          </table>
        </div>
        {pages > 1 && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 20px', borderTop: '1px solid var(--line-2)', fontSize: 13, color: 'var(--muted)' }}>
            <span>Showing {(curPage - 1) * PAGE + 1} to {Math.min(curPage * PAGE, cases.length)} of {cases.length}</span>
            <span style={{ display: 'flex', gap: 6 }}>
              <button className="btn btn-sm" disabled={curPage === 1} onClick={() => setPage(curPage - 1)}>Previous</button>
              <button className="btn btn-sm" disabled={curPage === pages} onClick={() => setPage(curPage + 1)}>Next</button>
            </span>
          </div>
        )}
      </div>

      {/* ── Case details ── */}
      <Modal open={!!view} onClose={() => setView(null)} title={view ? `Case ${view.dealId}` : ''} wide
        footer={view && <>
          {canChallenge() && view.accStatus === 'Issue Found' && !disputed.has(view.id) &&
            <button className="btn" onClick={() => { setDispute(view); setReason(''); }}>Dispute this review</button>}
          {canEditDeal(view) && <button className="btn btn-danger" onClick={() => setConfirmDel(view)}>Delete</button>}
          {canEditDeal(view) && <button className="btn btn-primary" onClick={() => { const d = view; setView(null); openEdit(d); }}>Edit review</button>}
          {!canEditDeal(view) && <button className="btn" onClick={() => setView(null)}>Close</button>}
        </>}>
        {view && (
          <div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 16, flexWrap: 'wrap' }}>
              <Result d={view} /><Impact v={view.accImpact} />
              {disputed.has(view.id) && <span className="badge b-purple">Disputed</span>}
            </div>
            <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: '14px 20px', fontSize: 14 }}>
              {[
                ['Analyst', view.analyst], ['Client', view.client], ['Team leader', view.tl],
                ['Work date', fmtD(view.date)], ['Review type', view.submissionType], ['Reviewed by', view.submittedBy],
                ['Handling time', fmtMins(view.handleMins)], ['Turnaround', view.cycleHrs ? `${view.cycleHrs} h` : '—'],
                ['Reviewed on', new Date(view.createdAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })],
              ].map(([k, v]) => (
                <div key={k}><dt style={{ fontSize: 12.5, color: 'var(--muted)', marginBottom: 2 }}>{k}</dt><dd style={{ fontWeight: 500 }}>{v || '—'}</dd></div>
              ))}
            </dl>
            <div style={{ fontSize: 12.5, color: 'var(--text4)', marginTop: 10 }}>Handling time and turnaround are imported from the case management system.</div>
            {view.accStatus === 'Issue Found' && (
              <div style={{ marginTop: 18, padding: 14, background: 'var(--bg3)', borderRadius: 8, borderLeft: '3px solid var(--bad)' }}>
                <div style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 4 }}>Reviewer notes</div>
                <div style={{ fontSize: 14.5, lineHeight: 1.55 }}>{view.accDesc || 'No notes added.'}</div>
              </div>
            )}
            {view.editedBy && <div style={{ fontSize: 12.5, color: 'var(--text4)', marginTop: 12 }}>Edited by {view.editedBy}</div>}
          </div>
        )}
      </Modal>

      <Modal open={!!confirmDel} onClose={() => setConfirmDel(null)} title="Delete this review?"
        footer={<><button className="btn" onClick={() => setConfirmDel(null)}>Cancel</button><button className="btn btn-danger" onClick={doDelete}>Delete review</button></>}>
        <p style={{ fontSize: 14, lineHeight: 1.6, color: 'var(--text2)' }}>
          The review of case <strong>{confirmDel?.dealId}</strong> will be removed from every dashboard, KPI and report.
        </p>
      </Modal>

      <Modal open={!!dispute} onClose={() => setDispute(null)} title={`Dispute the review of ${dispute?.dealId || ''}`}
        footer={<><button className="btn" onClick={() => setDispute(null)}>Cancel</button><button className="btn btn-primary" onClick={sendDispute}>Send dispute</button></>}>
        <p style={{ fontSize: 14, lineHeight: 1.6, color: 'var(--text2)', marginBottom: 10 }}>
          Tell the QA team why this review should change. An admin will approve or reject it in Activity &amp; approvals.
        </p>
        <label htmlFor="dispute-reason">Reason</label>
        <textarea id="dispute-reason" value={reason} onChange={e => setReason(e.target.value)} placeholder="For example: the client updated its guideline this week." />
      </Modal>

      <style>{`@media (max-width: 1000px){ .ov-row{ grid-template-columns: 1fr !important; } }`}</style>
    </div>
  );
}
