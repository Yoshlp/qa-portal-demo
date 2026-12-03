'use client';
import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useData } from '../../hooks/useData';
import { useAuth } from '../../hooks/useAuth';
import { fmtD, localDateStr } from '../../lib/constants';
import MetricCard from '../ui/MetricCard';
import TrendChart from '../ui/TrendChart';
import PieChart from '../ui/PieChart';
import SearchableDropdown from '../ui/SearchableDropdown';
import DataTable from '../ui/DataTable';
import { StatusBadge, ImpactBadge, IssueTypeBadge } from '../ui/Badge';
import { toast } from '../ui/Toast';
import Modal from '../ui/Modal';
import { api } from '../../lib/api';

// ── Inline bar chart ──────────────────────────────
function BarChart({ labels, rates, totals }) {
  const canvasRef = useRef(null);
  const chartRef  = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;
    import('chart.js').then(({
      Chart, BarController, BarElement,
      CategoryScale, LinearScale, Tooltip, Legend,
    }) => {
      if (cancelled) return;
      Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip, Legend);
      if (chartRef.current) { chartRef.current.destroy(); chartRef.current = null; }
      if (!canvasRef.current || !labels?.length) return;

      const bgColors = rates.map(r => r > 20 ? 'rgba(192,57,43,.7)' : r > 15 ? 'rgba(230,81,0,.7)' : 'rgba(46,125,50,.7)');
      const bColors  = rates.map(r => r > 20 ? '#c0392b' : r > 15 ? '#e65100' : '#2e7d32');

      chartRef.current = new Chart(canvasRef.current, {
        type: 'bar',
        data: {
          labels,
          datasets: [
            { label: 'Issue rate %', data: rates,  backgroundColor: bgColors, borderColor: bColors, borderWidth: 1, yAxisID: 'y'  },
            { label: 'Reviews',      data: totals, backgroundColor: 'rgba(26,86,219,.3)', borderColor: '#1a56db', borderWidth: 1, yAxisID: 'y1' },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { labels: { font: { size: 11 } } },
            tooltip: { mode: 'index', intersect: false },
          },
          scales: {
            x:  { grid: { color: 'rgba(0,0,0,.05)' }, ticks: { font: { size: 10 }, maxRotation: 35 } },
            y:  { beginAtZero: true, max: 100, grid: { color: 'rgba(0,0,0,.05)' }, ticks: { font: { size: 10 } }, title: { display: true, text: 'Issue rate %' } },
            y1: { position: 'right', grid: { display: false }, beginAtZero: true, ticks: { font: { size: 10 } }, title: { display: true, text: 'Reviews' } },
          },
        },
      });
    });
    return () => {
      cancelled = true;
      if (chartRef.current) { chartRef.current.destroy(); chartRef.current = null; }
    };
  }, [labels, rates, totals]);

  return <div style={{ height: 260 }}><canvas ref={canvasRef} /></div>;
}

// ── Copy deal ID button ────────────────────────────
function CopyIdBtn({ id }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={e => { e.preventDefault(); e.stopPropagation(); navigator.clipboard.writeText(id).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
      title="Copy deal ID"
      style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '3px 5px', marginLeft: 1, borderRadius: 4, color: copied ? '#2e7d32' : 'var(--text4)', transition: 'color .2s', lineHeight: 1, verticalAlign: 'middle' }}
    >
      {copied
        ? <span style={{ fontSize: 11, fontWeight: 700 }}>✓</span>
        : <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
      }
    </button>
  );
}

// ── Helpers ───────────────────────────────────────
function rateColor(r) { return r > 20 ? '#c0392b' : r > 10 ? '#e65100' : '#2e7d32'; }

function weekKey(dateStr) {
  const d = new Date(dateStr);
  if (isNaN(d)) return '';
  const day  = d.getDay() || 7;
  d.setDate(d.getDate() + 4 - day);
  const yr   = d.getFullYear();
  const jan1 = new Date(yr, 0, 1);
  const wk   = Math.ceil(((d - jan1) / 86400000 + 1) / 7);
  return `${yr}-W${String(wk).padStart(2, '0')}`;
}
function monthKey(d) { return String(d || '').slice(0, 7); }

// ═══════════════════════════════════════════════════
// MAIN Overview
// ═══════════════════════════════════════════════════
export default function Overview({ openEdit }) {
  const { S, loadAll } = useData();
  const { canEditDeal, isViewer, canChallenge, currentUser } = useAuth();

  // ── Filters ──────────────────────────────────────
  const [searchId,  setSearchId]  = useState('');
  const [mode,      setMode]      = useState('both');
  const [from,      setFrom]      = useState('');
  const [to,        setTo]        = useState('');
  const [tl,        setTl]        = useState('');
  const [analyst,   setAnalyst]   = useState('');
  const [client,    setClient]    = useState('');
  const [status,    setStatus]    = useState('');
  const [submitter, setSubmitter] = useState('');
  const [impact,    setImpact]    = useState('');
  const [issueType, setIssueType] = useState('');
  const [trendMode, setTrendMode] = useState('week');
  const [subType,   setSubType]   = useState('');
  const [descDeal,        setDescDeal]        = useState(null);
  const [challengeDeal,   setChallengeDeal]   = useState(null);
  const [challengeReason, setChallengeReason] = useState('');
  const [challengeSaving, setChallengeSaving] = useState(false);

  const tlOpts = useMemo(() => S.teamLeaders.map(t => t.name).sort(), [S.teamLeaders]);
  const anOpts = useMemo(() => S.analysts.map(a => a.name).sort(),    [S.analysts]);
  const clOpts = useMemo(() => S.clients.map(c => c.name).sort(),     [S.clients]);
  const itOpts = useMemo(() => {
    const names = new Set([...S.issueTypes.map(t => t.name), ...S.qualityIssueTypes.map(t => t.name)]);
    return [...names].sort();
  }, [S.issueTypes, S.qualityIssueTypes]);
  const submitterOpts = useMemo(
    () => [...new Set(S.deals.map(d => d.submittedBy).filter(Boolean))].sort(),
    [S.deals]
  );

  function clearFilters() {
    setSearchId(''); setMode('both'); setFrom(''); setTo('');
    setTl(''); setAnalyst(''); setClient(''); setStatus(''); setSubmitter(''); setImpact(''); setIssueType(''); setSubType('');
  }

  // ── Filtered deals ────────────────────────────────
  const filtered = useMemo(() => {
    const sid = searchId.toLowerCase().trim();
    return S.deals.filter(d => {
      if ((d.submissionType || 'QA Review') === 'Login QA') return false;
      if (tl      && d.tl      !== tl)      return false;
      if (analyst && d.analyst !== analyst) return false;
      if (client  && d.client  !== client)  return false;
      if (from    && localDateStr(d.createdAt) < from) return false;
      if (to      && localDateStr(d.createdAt) > to)   return false;
      if (sid     && !String(d.dealId || '').toLowerCase().includes(sid)) return false;
      if (mode === 'accuracy' && !d.accStatus)  return false;
      if (mode === 'quality'  && !d.qualStatus) return false;
      if (impact) {
        const ok = (mode !== 'quality'  && d.accImpact  === impact) ||
                   (mode !== 'accuracy' && d.qualImpact === impact);
        if (!ok) return false;
      }
      if (issueType) {
        const ok = (mode !== 'quality'  && d.accIssueType  === issueType) ||
                   (mode !== 'accuracy' && d.qualIssueType === issueType);
        if (!ok) return false;
      }
      if (status === 'Issue Found') {
        const ok = (mode !== 'quality'  && d.accStatus  === 'Issue Found') ||
                   (mode !== 'accuracy' && d.qualStatus === 'Issue Found');
        if (!ok) return false;
      }
      if (status === 'No Issues') {
        const accOk  = !d.accStatus  || d.accStatus  === 'No Issues';
        const qualOk = !d.qualStatus || d.qualStatus === 'No Issues';
        if (mode === 'accuracy' && !accOk)             return false;
        if (mode === 'quality'  && !qualOk)            return false;
        if (mode === 'both'     && !(accOk && qualOk)) return false;
      }
      if (subType && (d.submissionType || 'QA Review') !== subType) return false;
      if (submitter && d.submittedBy !== submitter) return false;
      return true;
    });
  }, [S.deals, tl, analyst, client, from, to, searchId, mode, impact, issueType, status, subType, submitter]);

  // ── Metrics ───────────────────────────────────────
  const metrics = useMemo(() => {
    const total    = filtered.length;
    const accIss   = mode !== 'quality'  ? filtered.filter(d => d.accStatus  === 'Issue Found').length : 0;
    const qualIss  = mode !== 'accuracy' ? filtered.filter(d => d.qualStatus === 'Issue Found').length : 0;
    const combined = total ? Math.round((accIss + qualIss) / total * 100) : 0;
    const highImp  = filtered.filter(d =>
      (mode !== 'quality'  && d.accImpact  === 'High') ||
      (mode !== 'accuracy' && d.qualImpact === 'High')
    ).length;
    const highRate = total ? Math.round(highImp / total * 100) : 0;
    return { total, accIss, qualIss, combined, highImp, highRate };
  }, [filtered, mode]);

  // ── Trend: accuracy issues vs quality issues ──────
  const trend = useMemo(() => {
    const buckets = {};
    filtered.forEach(d => {
      const key = trendMode === 'week' ? weekKey(d.createdAt) : monthKey(localDateStr(d.createdAt));
      if (!key) return;
      if (!buckets[key]) buckets[key] = { acc: 0, qual: 0 };
      if (d.accStatus  === 'Issue Found') buckets[key].acc++;
      if (d.qualStatus === 'Issue Found') buckets[key].qual++;
    });
    const labels = Object.keys(buckets).sort();
    return {
      labels,
      datasets: [
        { label: 'Accuracy issues', data: labels.map(k => buckets[k].acc),  borderColor: '#c0392b', backgroundColor: 'rgba(192,57,43,.08)', tension: 0.35, fill: true, pointRadius: 3 },
        { label: 'Quality issues',  data: labels.map(k => buckets[k].qual), borderColor: '#e65100', backgroundColor: 'rgba(230,81,0,.08)',   tension: 0.35, fill: true, pointRadius: 3 },
      ],
    };
  }, [filtered, trendMode]);

  // ── Combined status distribution pie ──────────────
  const pieStatus = useMemo(() => ({
    labels: ['Acc: No Issues', 'Acc: Issue Found', 'Q: No Issues', 'Q: Quality Issue'],
    data:   [
      filtered.filter(d => d.accStatus  === 'No Issues').length,
      filtered.filter(d => d.accStatus  === 'Issue Found').length,
      filtered.filter(d => d.qualStatus === 'No Issues').length,
      filtered.filter(d => d.qualStatus === 'Issue Found').length,
    ],
    colors: ['#2e7d32', '#c0392b', '#66bb6a', '#e65100'],
  }), [filtered]);

  // ── Accuracy issue types pie ──────────────────────
  const pieAccTypes = useMemo(() => {
    const iss    = filtered.filter(d => d.accStatus === 'Issue Found');
    const labels = S.issueTypes.map(t => t.name);
    return {
      labels,
      data:   labels.map(n => iss.filter(d => d.accIssueType === n).length),
      colors: ['#6b21a8', '#1a56db', '#e65100', '#666', '#2e7d32', '#c0392b', '#854f0b'],
    };
  }, [filtered, S.issueTypes]);

  // ── Quality issue types pie ───────────────────────
  const pieQualTypes = useMemo(() => {
    const iss    = filtered.filter(d => d.qualStatus === 'Issue Found');
    const labels = S.qualityIssueTypes.map(t => t.name);
    return {
      labels,
      data:   labels.map(n => iss.filter(d => d.qualIssueType === n).length),
      colors: ['#c0392b', '#e65100', '#854f0b', '#6b21a8', '#666'],
    };
  }, [filtered, S.qualityIssueTypes]);

  // ── Impact distribution pie ───────────────────────
  const pieImpact = useMemo(() => {
    const cnt = imp => filtered.filter(d =>
      (mode !== 'quality'  && d.accImpact  === imp) ||
      (mode !== 'accuracy' && d.qualImpact === imp)
    ).length;
    return {
      labels: ['Low', 'Medium', 'High'],
      data:   ['Low', 'Medium', 'High'].map(cnt),
      colors: ['#2e7d32', '#e65100', '#c0392b'],
    };
  }, [filtered, mode]);

  // ── Bar: issue rate by analyst (top 10) ───────────
  const barAnalyst = useMemo(() => {
    const activeNames = new Set(S.analysts.map(a => a.name));
    const names  = [...new Set(filtered.map(d => d.analyst).filter(n => n && activeNames.has(n)))];
    const ranked = names.map(name => {
      const g   = filtered.filter(d => d.analyst === name);
      const iss = g.filter(d => d.accStatus === 'Issue Found' || d.qualStatus === 'Issue Found').length;
      return { name, total: g.length, rate: g.length ? Math.round(iss / g.length * 100) : 0 };
    }).filter(r => r.total > 0).sort((a, b) => b.rate - a.rate).slice(0, 10);
    return { labels: ranked.map(r => r.name), rates: ranked.map(r => r.rate), totals: ranked.map(r => r.total) };
  }, [filtered]);

  // ── Bar: issue rate by client (top 10) ────────────
  const barClient = useMemo(() => {
    const names  = [...new Set(filtered.map(d => d.client).filter(Boolean))];
    const ranked = names.map(name => {
      const g   = filtered.filter(d => d.client === name);
      const iss = g.filter(d => d.accStatus === 'Issue Found' || d.qualStatus === 'Issue Found').length;
      return { name, total: g.length, rate: g.length ? Math.round(iss / g.length * 100) : 0 };
    }).filter(r => r.total > 0).sort((a, b) => b.rate - a.rate).slice(0, 10);
    return { labels: ranked.map(r => r.name), rates: ranked.map(r => r.rate), totals: ranked.map(r => r.total) };
  }, [filtered]);

  // ── Delete handlers ───────────────────────────────
  const handleDeleteOne = useCallback(async (deal) => {
    if (!canEditDeal(deal)) { toast('You can only delete deals you submitted.', 'err'); return; }
    if (!confirm('Delete this deal? This cannot be undone.')) return;
    try {
      await api({ action: 'deleteDeal', id: deal.id });
      toast('Deal deleted.', 'ok');
      loadAll(true);
    } catch {
      toast('Error deleting. Try again.', 'err');
    }
  }, [canEditDeal, loadAll]);

  // ── Table columns (vary by mode) ──────────────────
  const columns = useMemo(() => {
    const cols = [
      { key: 'createdAt', label: 'Date',       sortable: true, render: r => fmtD(localDateStr(r.createdAt)) },
      { key: 'dealId',  label: 'Deal ID',     sortable: true, render: r => (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 0 }}>
          {r.dealUrl
            ? <a href={r.dealUrl} target="_blank" rel="noreferrer" style={{ color: '#1a56db' }}>{r.dealId || '—'} ↗</a>
            : <code style={{ fontSize: 12 }}>{r.dealId || '—'}</code>}
          {r.dealId && <CopyIdBtn id={r.dealId} />}
        </span>
      ) },
      { key: 'client',  label: 'Client',      sortable: true, toggleable: true },
      { key: 'tl',      label: 'Team Leader', sortable: true, toggleable: true },
      { key: 'analyst', label: 'Analyst',     sortable: true, toggleable: true },
    ];
    if (mode !== 'quality') {
      cols.push({ key: 'accStatus',    label: 'Acc Status',    sortable: true, render: r => <StatusBadge value={r.accStatus} /> });
      cols.push({ key: 'accImpact',    label: 'Acc Impact',    sortable: true, toggleable: true, render: r => <ImpactBadge value={r.accImpact} /> });
      cols.push({ key: 'accIssueType', label: 'Acc Issue Type',sortable: true, toggleable: true, render: r => <IssueTypeBadge value={r.accIssueType} /> });
      cols.push({ key: 'accDesc', label: 'Acc Description', toggleable: true, render: r => {
        const desc = r.accDesc;
        if (!desc || !String(desc).trim()) return <span style={{ color: 'var(--text5)' }}>—</span>;
        const snippet = String(desc).slice(0, 45) + (String(desc).length > 45 ? '…' : '');
        return <span style={{ color: '#1a56db', cursor: 'pointer', fontSize: 12 }} onClick={() => setDescDeal({ deal: r, section: 'accuracy' })}>{snippet}</span>;
      }});
    }
    if (mode !== 'accuracy') {
      cols.push({ key: 'qualStatus',    label: 'Qual Status',    sortable: true, render: r => <StatusBadge value={r.qualStatus} /> });
      cols.push({ key: 'qualImpact',    label: 'Qual Impact',    sortable: true, toggleable: true, render: r => <ImpactBadge value={r.qualImpact} /> });
      cols.push({ key: 'qualIssueType', label: 'Qual Issue Type',sortable: true, toggleable: true, render: r => <IssueTypeBadge value={r.qualIssueType} /> });
      cols.push({ key: 'qualDesc', label: 'Qual Description', toggleable: true, render: r => {
        const desc = r.qualDesc;
        if (!desc || !String(desc).trim()) return <span style={{ color: 'var(--text5)' }}>—</span>;
        const snippet = String(desc).slice(0, 45) + (String(desc).length > 45 ? '…' : '');
        return <span style={{ color: '#1a56db', cursor: 'pointer', fontSize: 12 }} onClick={() => setDescDeal({ deal: r, section: 'quality' })}>{snippet}</span>;
      }});
    }
    cols.push({ key: 'submissionType', label: 'Type', sortable: true, toggleable: true,
      render: r => {
        const t = r.submissionType || 'QA Review';
        return <span className={`badge ${t === 'Login' ? 'b-amber' : 'b-blue'}`} style={{ fontSize: 11 }}>{t === 'Login' ? 'L' : 'QR'}</span>;
      }});
    cols.push({ key: 'submittedBy', label: 'Submitted by', sortable: true, toggleable: true,
      render: r => (
        <span style={{ fontSize: 12, color: 'var(--text3)' }}>
          {r.submittedBy || '—'}
          {r.editedBy && (
            <span style={{ color: 'var(--text5)', fontStyle: 'italic' }}> (Edited by {r.editedBy})</span>
          )}
        </span>
      )});
    cols.push({ label: 'Actions', sortable: false, toggleable: false,
      render: r => canEditDeal(r) ? (
        <span style={{ display: 'flex', gap: 4 }}>
          <button className="btn btn-sm" onClick={() => openEdit && openEdit(r)}>Edit</button>
          <button className="btn btn-sm btn-danger" onClick={() => handleDeleteOne(r)}>Delete</button>
        </span>
      ) : canChallenge() ? (
        <button className="btn btn-sm" style={{ borderColor: '#f59e0b', color: '#92400e', background: 'transparent' }}
          onClick={() => { setChallengeDeal(r); setChallengeReason(''); }}>
          Challenge
        </button>
      ) : null });
    return cols;
  }, [mode, canEditDeal, openEdit, handleDeleteOne]);

  async function submitChallenge() {
    if (!challengeReason.trim()) { toast('Please describe the reason for your challenge.', 'err'); return; }
    setChallengeSaving(true);
    await api({ action: 'saveChallenge', data: JSON.stringify({
      dealId:      challengeDeal.dealId,
      dealDbId:    challengeDeal.id,
      analyst:     challengeDeal.analyst,
      client:      challengeDeal.client,
      dealDate:    challengeDeal.date,
      submittedBy: currentUser?.name,
      reason:      challengeReason.trim(),
    })});
    setChallengeSaving(false);
    setChallengeDeal(null);
    setChallengeReason('');
    toast('Challenge submitted. An approver will review it shortly.', 'ok');
    loadAll(false);
  }

  async function handleDelete(ids, done) {
    const count = ids.length;
    if (!confirm(`Delete ${count} deal${count !== 1 ? 's' : ''}? This cannot be undone.`)) return;
    try {
      await Promise.all(ids.map(id => api({ action: 'deleteDeal', id })));
      toast(`Deleted ${count} deal${count !== 1 ? 's' : ''}.`, 'ok');
      done();
      loadAll(true);
    } catch {
      toast('Error deleting. Try again.', 'err');
    }
  }

  const FG = { display: 'flex', flexDirection: 'column', gap: 2, minWidth: 120 };

  return (
    <div>
      {/* ── Header + filters ── */}
      <div className="sh" style={{ flexWrap: 'wrap', gap: '.75rem', marginBottom: '1rem' }}>
        <div className="stitle">Overview Dashboard</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <div className="search-bar">
            <span>&#128269;</span>
            <input type="text" placeholder="Search by Deal ID..." value={searchId}
              onChange={e => setSearchId(e.target.value)} style={{ minWidth: 160 }} />
          </div>
          <div style={{ minWidth: 150 }}>
            <SearchableDropdown options={tlOpts} value={tl} onChange={setTl}
              placeholder="All TLs" allowBlank blankLabel="All TLs" />
          </div>
          <div style={{ minWidth: 140 }}>
            <SearchableDropdown options={anOpts} value={analyst} onChange={setAnalyst}
              placeholder="All analysts" allowBlank blankLabel="All analysts" />
          </div>
          <div style={{ minWidth: 140 }}>
            <SearchableDropdown options={clOpts} value={client} onChange={setClient}
              placeholder="All clients" allowBlank blankLabel="All clients" />
          </div>
          <div style={{ minWidth: 140 }}>
            <SearchableDropdown options={submitterOpts} value={submitter} onChange={setSubmitter}
              placeholder="All submitters" allowBlank blankLabel="All submitters" />
          </div>
          <div style={{ minWidth: 150 }}>
            <SearchableDropdown options={itOpts} value={issueType} onChange={setIssueType}
              placeholder="All issue types" allowBlank blankLabel="All issue types" />
          </div>
          <div style={{ minWidth: 140 }}>
            <SearchableDropdown
              options={['Issue Found', 'No Issues']}
              value={status} onChange={setStatus}
              placeholder="All statuses" allowBlank blankLabel="All statuses" />
          </div>
          <select value={impact} onChange={e => setImpact(e.target.value)}
            style={{ width: 'auto', minWidth: 110, padding: '8px 32px 8px 10px', fontSize: 13 }}>
            <option value="">All impacts</option>
            <option>Low</option>
            <option>Medium</option>
            <option>High</option>
            <option>N/A</option>
          </select>
          <select value={mode} onChange={e => setMode(e.target.value)}
            style={{ width: 'auto', minWidth: 120, padding: '8px 32px 8px 10px', fontSize: 13 }}>
            <option value="both">Both</option>
            <option value="accuracy">Accuracy</option>
            <option value="quality">Quality</option>
          </select>
          <div style={FG}>
            <label style={{ margin: 0, fontSize: 11 }}>From</label>
            <input type="date" value={from} onChange={e => setFrom(e.target.value)}
              style={{ width: 'auto', minWidth: 120, padding: '7px 10px', fontSize: 13 }} />
          </div>
          <div style={FG}>
            <label style={{ margin: 0, fontSize: 11 }}>To</label>
            <input type="date" value={to} onChange={e => setTo(e.target.value)}
              style={{ width: 'auto', minWidth: 120, padding: '7px 10px', fontSize: 13 }} />
          </div>
          <select value={subType} onChange={e => setSubType(e.target.value)}
            style={{ width: 'auto', minWidth: 120, padding: '8px 32px 8px 10px', fontSize: 13 }}>
            <option value="">All types</option>
            <option value="QA Review">QA Review</option>
            <option value="Login">Login</option>
          </select>
          <button className="btn btn-sm" onClick={clearFilters}
            style={{ fontSize: 11, padding: '5px 8px', color: 'var(--text4)' }}>× clear</button>
        </div>
      </div>

      {/* ── Metrics ── */}
      <div className="grid5" style={{ marginBottom: '1rem' }}>
        <MetricCard label="Total reviews"        value={metrics.total} />
        <MetricCard label="Accuracy issues"      value={metrics.accIss}  color="#c0392b" />
        <MetricCard label="Quality issues"       value={metrics.qualIss} color="#e65100" />
        <MetricCard label="Combined rate"        value={`${metrics.combined}%`} color={rateColor(metrics.combined)} />
        <MetricCard label="High impact issues"
          value={metrics.highImp} pct={metrics.highRate || undefined}
          color="#c0392b" />
      </div>

      {/* ── Trend + Combined status pie ── */}
      <div className="grid2" style={{ marginBottom: '1rem' }}>
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '.75rem', flexWrap: 'wrap', gap: '.5rem' }}>
            <div className="card-title" style={{ margin: 0 }}>Issues over time (Accuracy vs Quality)</div>
            <div style={{ display: 'flex', gap: 4 }}>
              <button className="btn btn-sm" style={{ background: trendMode === 'week'  ? 'var(--bg5)' : undefined }} onClick={() => setTrendMode('week')}>Weekly</button>
              <button className="btn btn-sm" style={{ background: trendMode === 'month' ? 'var(--bg5)' : undefined }} onClick={() => setTrendMode('month')}>Monthly</button>
            </div>
          </div>
          {trend.labels.length === 0
            ? <div style={{ color: 'var(--text4)', fontSize: 13, padding: '1rem 0' }}>No data to display.</div>
            : <TrendChart labels={trend.labels} datasets={trend.datasets} />}
        </div>
        <div className="card">
          <div className="card-title">Combined status distribution</div>
          <PieChart labels={pieStatus.labels} data={pieStatus.data} colors={pieStatus.colors} />
        </div>
      </div>

      {/* ── Three pie charts ── */}
      <div className="grid3" style={{ marginBottom: '1rem' }}>
        <div className="card">
          <div className="card-title">Accuracy issue types</div>
          {pieAccTypes.data.every(v => v === 0)
            ? <div style={{ color: 'var(--text4)', fontSize: 13 }}>No accuracy issues found.</div>
            : <PieChart labels={pieAccTypes.labels} data={pieAccTypes.data} colors={pieAccTypes.colors} />}
        </div>
        <div className="card">
          <div className="card-title">Quality issue types</div>
          {pieQualTypes.data.every(v => v === 0)
            ? <div style={{ color: 'var(--text4)', fontSize: 13 }}>No quality issues found.</div>
            : <PieChart labels={pieQualTypes.labels} data={pieQualTypes.data} colors={pieQualTypes.colors} />}
        </div>
        <div className="card">
          <div className="card-title">Impact distribution (all)</div>
          {pieImpact.data.every(v => v === 0)
            ? <div style={{ color: 'var(--text4)', fontSize: 13 }}>No impact data.</div>
            : <PieChart labels={pieImpact.labels} data={pieImpact.data} colors={pieImpact.colors} />}
        </div>
      </div>

      {/* ── Bar charts ── */}
      <div className="grid2" style={{ marginBottom: '1rem' }}>
        <div className="card">
          <div className="card-title">Issue rate by analyst (top 10)</div>
          {barAnalyst.labels.length === 0
            ? <div style={{ color: 'var(--text4)', fontSize: 13 }}>No data.</div>
            : <BarChart labels={barAnalyst.labels} rates={barAnalyst.rates} totals={barAnalyst.totals} />}
        </div>
        <div className="card">
          <div className="card-title">Issue rate by client (top 10)</div>
          {barClient.labels.length === 0
            ? <div style={{ color: 'var(--text4)', fontSize: 13 }}>No data.</div>
            : <BarChart labels={barClient.labels} rates={barClient.rates} totals={barClient.totals} />}
        </div>
      </div>

      {/* ── All submissions table ── */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '.75rem', flexWrap: 'wrap', gap: '.5rem' }}>
          <div className="card-title" style={{ margin: 0 }}>All submissions</div>
          <span style={{ fontSize: 11, color: 'var(--text5)' }}>Click headers to sort</span>
        </div>
        <DataTable
          key={mode}
          columns={columns}
          rows={filtered}
          defaultSort={{ col: 'createdAt', dir: 'desc' }}
          pageSize={50}
          selectable
          canSelect={r => canEditDeal(r)}
          onDelete={handleDelete}
          emptyText={searchId ? 'No deals match that ID.' : 'No submissions yet.'}
        />
      </div>

      {challengeDeal && (
        <Modal open onClose={() => setChallengeDeal(null)} title={`Challenge deal ${challengeDeal.dealId || ''}`}
          footer={
            <>
              <button className="btn btn-primary" onClick={submitChallenge} disabled={challengeSaving}
                style={{ background: '#d97706', borderColor: '#d97706' }}>
                {challengeSaving ? 'Submitting...' : 'Submit challenge'}
              </button>
              <button className="btn" onClick={() => setChallengeDeal(null)}>Cancel</button>
            </>
          }>
          <div style={{ fontSize: 13, color: 'var(--text3)', marginBottom: '1rem', padding: '.75rem', background: 'var(--bg2)', borderRadius: 8 }}>
            <div><strong>Deal:</strong> {challengeDeal.dealId || '—'}</div>
            <div style={{ marginTop: 4 }}><strong>Analyst:</strong> {challengeDeal.analyst || '—'}</div>
            <div style={{ marginTop: 4 }}><strong>Client:</strong> {challengeDeal.client || '—'}</div>
          </div>
          <div style={{ fontSize: 12, color: '#92400e', background: '#fef3c7', padding: '.5rem .75rem', borderRadius: 6, marginBottom: '.75rem' }}>
            Describe clearly why you believe this deal review should be reconsidered. An approver will review your request.
          </div>
          <label>Reason for challenge *</label>
          <textarea
            value={challengeReason}
            onChange={e => setChallengeReason(e.target.value)}
            placeholder="Explain why this deal result should be challenged..."
            rows={4}
          />
        </Modal>
      )}

      {descDeal && (
        <Modal
          open
          onClose={() => setDescDeal(null)}
          title={`${descDeal.section === 'accuracy' ? 'Accuracy' : 'Quality'} Review — ${descDeal.deal.dealId || ''}`}
          wide
          footer={<button className="btn" onClick={() => setDescDeal(null)}>Close</button>}
        >
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '.5rem .75rem', marginBottom: '1.25rem', fontSize: 13 }}>
            {[
              ['Client',       descDeal.deal.client      || '—'],
              ['Analyst',      descDeal.deal.analyst     || '—'],
              ['Date',         fmtD(descDeal.deal.date)],
              ['Submitted by', descDeal.deal.submittedBy || '—'],
            ].map(([lbl, val]) => (
              <div key={lbl}>
                <div style={{ fontSize: 12, color: 'var(--text4)' }}>{lbl}</div>
                <div style={{ fontWeight: 600, marginTop: 2, color: 'var(--text1)' }}>{val}</div>
              </div>
            ))}
            <div>
              <div style={{ fontSize: 12, color: 'var(--text4)' }}>Status</div>
              <div style={{ marginTop: 2 }}>
                <StatusBadge value={descDeal.section === 'accuracy' ? descDeal.deal.accStatus : descDeal.deal.qualStatus} />
              </div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: 'var(--text4)' }}>Impact</div>
              <div style={{ marginTop: 2 }}>
                {(descDeal.section === 'accuracy' ? descDeal.deal.accImpact : descDeal.deal.qualImpact)
                  ? <ImpactBadge value={descDeal.section === 'accuracy' ? descDeal.deal.accImpact : descDeal.deal.qualImpact} />
                  : '—'}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: 'var(--text4)' }}>Issue type</div>
              <div style={{ marginTop: 2 }}>
                {(descDeal.section === 'accuracy' ? descDeal.deal.accIssueType : descDeal.deal.qualIssueType)
                  ? <IssueTypeBadge value={descDeal.section === 'accuracy' ? descDeal.deal.accIssueType : descDeal.deal.qualIssueType} />
                  : '—'}
              </div>
            </div>
            {descDeal.deal.dealUrl && (
              <div>
                <div style={{ fontSize: 12, color: 'var(--text4)' }}>Deal link</div>
                <div style={{ marginTop: 2 }}>
                  <a href={descDeal.deal.dealUrl} target="_blank" rel="noreferrer" style={{ color: '#1a56db', fontSize: 13 }}>Open deal ↗</a>
                </div>
              </div>
            )}
          </div>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#888', textTransform: 'uppercase', letterSpacing: '.3px', marginBottom: '.5rem' }}>Description</div>
          <div style={{ fontSize: 14, lineHeight: 1.7, whiteSpace: 'pre-wrap', background: 'var(--metric-bg)', color: 'var(--text1)', borderRadius: 8, padding: '1rem', minHeight: 60, border: '1px solid var(--border3)' }}>
            {(descDeal.section === 'accuracy' ? descDeal.deal.accDesc : descDeal.deal.qualDesc) || 'No description provided.'}
          </div>
        </Modal>
      )}
    </div>
  );
}
