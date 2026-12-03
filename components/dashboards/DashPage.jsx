'use client';
import { useState, useMemo, useCallback } from 'react';
import { useData } from '../../hooks/useData';
import { useAuth } from '../../hooks/useAuth';
import { api } from '../../lib/api';
import { fmtD, ini } from '../../lib/constants';
import { logActivity } from '../../lib/activity';
import { toast } from '../ui/Toast';
import { StatusBadge, ImpactBadge, IssueTypeBadge, SubmissionTypeBadge } from '../ui/Badge';
import MetricCard from '../ui/MetricCard';
import SearchableDropdown from '../ui/SearchableDropdown';
import DataTable from '../ui/DataTable';
import PieChart from '../ui/PieChart';
import TrendChart from '../ui/TrendChart';
import Modal from '../ui/Modal';

// ── Copy deal ID button ────────────────────────────────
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

// ── Trend helpers ─────────────────────────────────────
function monthKey(dateStr) { return String(dateStr || '').slice(0, 7); }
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

// ── Login QA priority classification ─────────────────
function lqCategory(d) {
  if (d.accStatus === 'Issue Found') return 'accuracy';
  if (d.accStatus === 'No Issues' && d.qualStatus === 'Issue Found') return 'quality';
  if (d.accStatus === 'No Issues' && d.qualStatus === 'No Issues') return 'clean';
  return null;
}

function buildTrendLQ(deals, trendMode) {
  const buckets = {};
  deals.forEach(d => {
    const key = trendMode === 'week' ? weekKey(d.date) : monthKey(d.date);
    if (!key) return;
    if (!buckets[key]) buckets[key] = { total: 0, acc: 0, qual: 0 };
    buckets[key].total++;
    const cat = lqCategory(d);
    if (cat === 'accuracy') buckets[key].acc++;
    if (cat === 'quality')  buckets[key].qual++;
  });
  const labels = Object.keys(buckets).sort();
  return { labels, totals: labels.map(k => buckets[k].total), accIssues: labels.map(k => buckets[k].acc), qualIssues: labels.map(k => buckets[k].qual) };
}

function buildTrend(deals, statusField, trendMode) {
  const buckets = {};
  deals.forEach(d => {
    const key = trendMode === 'week' ? weekKey(d.date) : monthKey(d.date);
    if (!key) return;
    if (!buckets[key]) buckets[key] = { total: 0, issues: 0 };
    buckets[key].total++;
    if (d[statusField] === 'Issue Found') buckets[key].issues++;
  });
  const labels  = Object.keys(buckets).sort();
  const totals  = labels.map(k => buckets[k].total);
  const issues  = labels.map(k => buckets[k].issues);
  return { labels, totals, issues };
}

// ── Shared filter group style ─────────────────────────
const FG = { display: 'flex', flexDirection: 'column', gap: 2, minWidth: 130 };

// ── Description modal content ─────────────────────────
function DescModal({ deal, mode, onClose }) {
  if (!deal) return null;

  if (mode === 'loginqa') {
    return (
      <Modal open onClose={onClose} title={`Login QA Review — ${deal.dealId || ''}`} wide
        footer={<button className="btn" onClick={onClose}>Close</button>}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '.5rem .75rem', marginBottom: '1.25rem', fontSize: 13 }}>
          {[['Client', deal.client || '—'], ['Analyst', deal.analyst || '—'], ['Date', fmtD(deal.date)], ['Submitted by', deal.submittedBy || '—']].map(([lbl, val]) => (
            <div key={lbl}>
              <div style={{ fontSize: 12, color: 'var(--text4)' }}>{lbl}</div>
              <div style={{ fontWeight: 600, marginTop: 2, color: 'var(--text1)' }}>{val}</div>
            </div>
          ))}
          {deal.dealUrl && (
            <div style={{ gridColumn: '1/-1' }}>
              <div style={{ fontSize: 12, color: 'var(--text4)' }}>Deal link</div>
              <a href={deal.dealUrl} target="_blank" rel="noreferrer" style={{ color: '#1a56db', fontSize: 13 }}>Open deal ↗</a>
            </div>
          )}
        </div>
        {/* Accuracy section — always shown */}
        <div style={{ fontSize: 12, fontWeight: 600, color: '#1a56db', textTransform: 'uppercase', letterSpacing: '.3px', marginBottom: '.5rem' }}>Accuracy Review</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '.5rem .75rem', marginBottom: '.75rem', fontSize: 13 }}>
          <div><div style={{ fontSize: 12, color: 'var(--text4)' }}>Status</div><div style={{ marginTop: 2 }}><StatusBadge value={deal.accStatus} /></div></div>
          <div><div style={{ fontSize: 12, color: 'var(--text4)' }}>Impact</div><div style={{ marginTop: 2 }}>{deal.accImpact ? <ImpactBadge value={deal.accImpact} /> : '—'}</div></div>
          <div><div style={{ fontSize: 12, color: 'var(--text4)' }}>Issue type</div><div style={{ marginTop: 2 }}>{deal.accIssueType ? <IssueTypeBadge value={deal.accIssueType} /> : '—'}</div></div>
        </div>
        <div style={{ fontSize: 14, lineHeight: 1.7, whiteSpace: 'pre-wrap', background: 'var(--metric-bg)', color: 'var(--text1)', borderRadius: 8, padding: '.75rem 1rem', minHeight: 40, border: '1px solid var(--border3)', marginBottom: deal.qualStatus ? '1.25rem' : 0 }}>
          {deal.accDesc || 'No description provided.'}
        </div>
        {/* Quality section — only shown if the deal has a quality review */}
        {deal.qualStatus && (<>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#e65100', textTransform: 'uppercase', letterSpacing: '.3px', marginBottom: '.5rem', marginTop: '1.25rem' }}>Quality Review</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '.5rem .75rem', marginBottom: '.75rem', fontSize: 13 }}>
            <div><div style={{ fontSize: 12, color: 'var(--text4)' }}>Status</div><div style={{ marginTop: 2 }}><StatusBadge value={deal.qualStatus} /></div></div>
            <div><div style={{ fontSize: 12, color: 'var(--text4)' }}>Impact</div><div style={{ marginTop: 2 }}>{deal.qualImpact ? <ImpactBadge value={deal.qualImpact} /> : '—'}</div></div>
            <div><div style={{ fontSize: 12, color: 'var(--text4)' }}>Issue type</div><div style={{ marginTop: 2 }}>{deal.qualIssueType ? <IssueTypeBadge value={deal.qualIssueType} /> : '—'}</div></div>
          </div>
          <div style={{ fontSize: 14, lineHeight: 1.7, whiteSpace: 'pre-wrap', background: 'var(--metric-bg)', color: 'var(--text1)', borderRadius: 8, padding: '.75rem 1rem', minHeight: 40, border: '1px solid var(--border3)' }}>
            {deal.qualDesc || 'No description provided.'}
          </div>
        </>)}
      </Modal>
    );
  }

  const sf = mode === 'accuracy' ? 'accStatus'    : 'qualStatus';
  const if_ = mode === 'accuracy' ? 'accImpact'   : 'qualImpact';
  const itf = mode === 'accuracy' ? 'accIssueType': 'qualIssueType';
  const df  = mode === 'accuracy' ? 'accDesc'     : 'qualDesc';
  const title = (mode === 'accuracy' ? 'Accuracy' : 'Quality') + ' Review — ' + (deal.dealId || '');

  return (
    <Modal open onClose={onClose} title={title} wide
      footer={<button className="btn" onClick={onClose}>Close</button>}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '.5rem .75rem', marginBottom: '1.25rem', fontSize: 13 }}>
        {[
          ['Client',       deal.client    || '—'],
          ['Analyst',      deal.analyst   || '—'],
          ['Date',         fmtD(deal.date)],
          ['Submitted by', deal.submittedBy || '—'],
        ].map(([lbl, val]) => (
          <div key={lbl}>
            <div style={{ fontSize: 12, color: 'var(--text4)' }}>{lbl}</div>
            <div style={{ fontWeight: 600, marginTop: 2, color: 'var(--text1)' }}>{val}</div>
          </div>
        ))}
        <div>
          <div style={{ fontSize: 12, color: 'var(--text4)' }}>Status</div>
          <div style={{ marginTop: 2 }}><StatusBadge value={deal[sf]} /></div>
        </div>
        <div>
          <div style={{ fontSize: 12, color: 'var(--text4)' }}>Impact</div>
          <div style={{ marginTop: 2 }}>{deal[if_] ? <ImpactBadge value={deal[if_]} /> : '—'}</div>
        </div>
        <div>
          <div style={{ fontSize: 12, color: 'var(--text4)' }}>Issue type</div>
          <div style={{ marginTop: 2 }}>{deal[itf] ? <IssueTypeBadge value={deal[itf]} /> : '—'}</div>
        </div>
        {deal.dealUrl && (
          <div>
            <div style={{ fontSize: 12, color: 'var(--text4)' }}>Deal link</div>
            <div style={{ marginTop: 2 }}>
              <a href={deal.dealUrl} target="_blank" rel="noreferrer"
                style={{ color: '#1a56db', fontSize: 13 }}>Open deal ↗</a>
            </div>
          </div>
        )}
      </div>
      <div style={{ fontSize: 12, fontWeight: 600, color: '#888', textTransform: 'uppercase', letterSpacing: '.3px', marginBottom: '.5rem' }}>Description</div>
      <div style={{ fontSize: 14, lineHeight: 1.7, whiteSpace: 'pre-wrap', background: 'var(--metric-bg)', color: 'var(--text1)', borderRadius: 8, padding: '1rem', minHeight: 60, border: '1px solid var(--border3)' }}>
        {deal[df] || 'No description provided.'}
      </div>
    </Modal>
  );
}

// ═══════════════════════════════════════════════════════
// MAIN DashPage — used for both Accuracy + Quality
// ═══════════════════════════════════════════════════════
export default function DashPage({ mode = 'accuracy', openEdit }) {
  const { S, loadAll } = useData();
  const { canEditDeal, isViewer, canChallenge, currentUser, isAdmin } = useAuth();

  // Config based on mode
  const cfg = mode === 'accuracy' ? {
    title:      'Accuracy Dashboard',
    sf:         'accStatus',
    impF:       'accImpact',
    itF:        'accIssueType',
    descF:      'accDesc',
    issueTypes: S.issueTypes,
    trendTitle: 'Issues over time',
  } : mode === 'loginqa' ? {
    title:      'Logins QA Dashboard',
    sf:         'accStatus',
    impF:       'accImpact',
    itF:        'accIssueType',
    descF:      'accDesc',
    issueTypes: S.issueTypes,
    trendTitle: 'Login QA issues over time',
  } : {
    title:      'Quality Dashboard',
    sf:         'qualStatus',
    impF:       'qualImpact',
    itF:        'qualIssueType',
    descF:      'qualDesc',
    issueTypes: S.qualityIssueTypes,
    trendTitle: 'Quality issues over time',
  };

  // Filters
  const [search,    setSearch]    = useState('');
  const [tl,        setTl]        = useState('');
  const [analyst,   setAnalyst]   = useState('');
  const [client,    setClient]    = useState('');
  const [status,    setStatus]    = useState('');
  const [subType,   setSubType]   = useState('');
  const [submitter, setSubmitter] = useState('');
  const [issueType, setIssueType] = useState('');
  const [impact,    setImpact]    = useState('');
  const [from,      setFrom]      = useState('');
  const [to,        setTo]        = useState('');
  const [trendMode, setTrendMode] = useState('week');
  const [descDeal,      setDescDeal]      = useState(null);
  const [challengeDeal, setChallengeDeal] = useState(null);
  const [challengeReason, setChallengeReason] = useState('');
  const [challengeSaving, setChallengeSaving] = useState(false);
  const [moveModal,  setMoveModal]  = useState({ open: false, ids: [], done: null });
  const [moveWhich,  setMoveWhich]  = useState({ date: true, createdAt: true });
  const [moveDealDate,      setMoveDealDate]      = useState('');
  const [moveSubmittedDate, setMoveSubmittedDate] = useState('');
  const [moveSaving, setMoveSaving] = useState(false);

  // Dropdown options from reference tables
  const tlOpts  = useMemo(() => S.teamLeaders.map(t => t.name).sort(),    [S.teamLeaders]);
  const anOpts  = useMemo(() =>
    (mode === 'loginqa'
      ? S.analysts.filter(a => a.isLoginTeam)
      : S.analysts
    ).map(a => a.name).sort(),
  [S.analysts, mode]);
  const clOpts  = useMemo(() => S.clients.map(c => c.name).sort(),        [S.clients]);
  const itOpts  = useMemo(() =>
    mode === 'loginqa'
      ? [...new Set(S.deals.filter(d => (d.submissionType || 'QA Review') === 'Login QA').flatMap(d => [d.accIssueType, d.qualIssueType]).filter(Boolean))].sort()
      : cfg.issueTypes.map(t => t.name),
  [cfg.issueTypes, mode, S.deals]);
  const submitterOpts = useMemo(
    () => [...new Set(S.deals.map(d => d.submittedBy).filter(Boolean))].sort(),
    [S.deals]
  );

  function clearFilters() {
    setSearch(''); setTl(''); setAnalyst(''); setClient('');
    setStatus(''); setSubType(''); setSubmitter(''); setIssueType(''); setImpact(''); setFrom(''); setTo('');
  }

  // Filtered deals
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return S.deals.filter(d => {
      const st = d.submissionType || 'QA Review';
      if (mode === 'loginqa') {
        if (st !== 'Login QA') return false;
        if (!d.accStatus) return false;
        if (status) {
          const cat = lqCategory(d);
          if (status === 'Accuracy Issue' && cat !== 'accuracy') return false;
          if (status === 'Quality Issue'  && cat !== 'quality')  return false;
          if (status === 'No Issues'      && cat !== 'clean')    return false;
        }
        if (issueType && d.accIssueType !== issueType && d.qualIssueType !== issueType) return false;
        if (impact    && d.accImpact    !== impact    && d.qualImpact    !== impact)    return false;
      } else {
        if (st === 'Login QA') return false;
        if (!d[cfg.sf]) return false;
        if (subType   && st           !== subType)  return false;
        if (status    && d[cfg.sf]   !== status)    return false;
        if (issueType && d[cfg.itF]  !== issueType) return false;
        if (impact    && d[cfg.impF] !== impact)    return false;
      }
      if (q         && !String(d.dealId || '').toLowerCase().includes(q)) return false;
      if (tl        && d.tl          !== tl)        return false;
      if (analyst   && d.analyst     !== analyst)   return false;
      if (client    && d.client      !== client)    return false;
      if (submitter && d.submittedBy !== submitter) return false;
      if (from      && String(d.date).slice(0, 10) < from) return false;
      if (to        && String(d.date).slice(0, 10) > to)   return false;
      return true;
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [S.deals, search, tl, analyst, client, status, subType, submitter, issueType, impact, from, to, mode]);

  // Metrics
  const metrics = useMemo(() => {
    if (mode === 'loginqa') {
      const total    = filtered.length;
      const accIss   = filtered.filter(d => lqCategory(d) === 'accuracy').length;
      const qualIss  = filtered.filter(d => lqCategory(d) === 'quality').length;
      const clean    = filtered.filter(d => lqCategory(d) === 'clean').length;
      const highImp  = filtered.filter(d => {
        const cat = lqCategory(d);
        return (cat === 'accuracy' && d.accImpact === 'High') || (cat === 'quality' && d.qualImpact === 'High');
      }).length;
      const accRate  = total ? Math.round(accIss  / total * 100) : 0;
      const qualRate = total ? Math.round(qualIss / total * 100) : 0;
      const combRate = total ? Math.round((accIss + qualIss) / total * 100) : 0;
      const highRate = total ? Math.round(highImp / total * 100) : 0;
      return { total, accIss, qualIss, clean, highImp, accRate, qualRate, combRate, highRate };
    }
    const total     = filtered.length;
    const issues    = filtered.filter(d => d[cfg.sf] === 'Issue Found').length;
    const high      = filtered.filter(d => d[cfg.impF] === 'High').length;
    const rate      = total ? Math.round(issues / total * 100) : 0;
    const highRate  = total ? Math.round(high / total * 100) : 0;
    const qaCount   = filtered.filter(d => (d.submissionType || 'QA Review') === 'QA Review').length;
    const loginCount= filtered.filter(d => d.submissionType === 'Login').length;
    return { total, issues, high, rate, highRate, qaCount, loginCount };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered, mode]);

  // Trend chart data
  const trend = useMemo(
    () => mode === 'loginqa' ? buildTrendLQ(filtered, trendMode) : buildTrend(filtered, cfg.sf, trendMode),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [filtered, trendMode, mode]);

  const trendDatasets = useMemo(() => {
    if (mode === 'loginqa') return [
      { label: 'Total reviews',   data: trend.totals,    borderColor: '#1a56db', backgroundColor: '#1a56db22', tension: 0.3, fill: true,  pointRadius: 3 },
      { label: 'Accuracy Issues', data: trend.accIssues, borderColor: '#c0392b', backgroundColor: '#c0392b22', tension: 0.3, fill: false, pointRadius: 3 },
      { label: 'Quality Issues',  data: trend.qualIssues,borderColor: '#e65100', backgroundColor: '#e6510022', tension: 0.3, fill: false, pointRadius: 3 },
    ];
    return [
      { label: 'Total reviews', data: trend.totals, borderColor: '#1a56db', backgroundColor: '#1a56db22', tension: 0.3, fill: true, pointRadius: 3 },
      { label: 'Issues',        data: trend.issues, borderColor: '#c0392b', backgroundColor: '#c0392b22', tension: 0.3, fill: true, pointRadius: 3 },
    ];
  }, [trend, mode]);

  // Pie chart data
  const pieStatus = useMemo(() => {
    if (mode === 'loginqa') {
      const acc   = filtered.filter(d => lqCategory(d) === 'accuracy').length;
      const qual  = filtered.filter(d => lqCategory(d) === 'quality').length;
      const clean = filtered.filter(d => lqCategory(d) === 'clean').length;
      return { labels: ['Accuracy Issue', 'Quality Issue', 'No Issues'], data: [acc, qual, clean], colors: ['#c0392b', '#e65100', '#2e7d32'] };
    }
    const iss  = filtered.filter(d => d[cfg.sf] === 'Issue Found').length;
    const none = filtered.filter(d => d[cfg.sf] === 'No Issues').length;
    return { labels: ['No Issues', 'Issue Found'], data: [none, iss], colors: ['#2e7d32', '#c0392b'] };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered, mode]);

  const pieType = useMemo(() => {
    const itColors = ['#6b21a8','#1a56db','#e65100','#666','#2e7d32','#c0392b','#854f0b'];
    if (mode === 'loginqa') {
      const counts = {};
      filtered.forEach(d => {
        const cat = lqCategory(d);
        const it = cat === 'accuracy' ? d.accIssueType : cat === 'quality' ? d.qualIssueType : null;
        if (it) counts[it] = (counts[it] || 0) + 1;
      });
      const names = Object.keys(counts);
      return { labels: names, data: names.map(n => counts[n]), colors: itColors };
    }
    const issDeals = filtered.filter(d => d[cfg.sf] === 'Issue Found');
    const names    = cfg.issueTypes.map(t => t.name);
    const data     = names.map(n => issDeals.filter(d => d[cfg.itF] === n).length);
    return { labels: names, data, colors: itColors };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered, mode, cfg.issueTypes]);

  const pieImpact = useMemo(() => {
    const lvls = ['High', 'Medium', 'Low'];
    const clrs = ['#c0392b', '#e65100', '#2e7d32'];
    if (mode === 'loginqa') {
      const data = lvls.map(l => filtered.filter(d => {
        const cat = lqCategory(d);
        return (cat === 'accuracy' && d.accImpact === l) || (cat === 'quality' && d.qualImpact === l);
      }).length);
      return { labels: lvls, data, colors: clrs };
    }
    const impDeals = filtered.filter(d => d[cfg.sf] === 'Issue Found');
    const data  = lvls.map(l => impDeals.filter(d => d[cfg.impF] === l).length);
    return { labels: lvls, data, colors: clrs };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered, mode]);

  // Submit challenge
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

  // Delete deal
  const handleDelete = useCallback(async (deal) => {
    if (!canEditDeal(deal)) { toast('You can only delete deals you submitted.', 'err'); return; }
    if (!confirm(`Delete deal ${deal.dealId} for ${deal.client}? This cannot be undone.`)) return;
    const res = await api({ action: 'deleteDeal', id: deal.id });
    if (res.success !== false) {
      logActivity('del', `Deleted deal ${deal.dealId}`, currentUser?.name);
      toast('Deleted.', 'ok');
      loadAll(false);
    } else {
      toast('Could not delete.', 'err');
    }
  }, [canEditDeal, loadAll]);

  // Bulk delete
  const handleBulkDelete = useCallback(async (ids, done) => {
    if (!confirm(`Delete ${ids.length} deal${ids.length !== 1 ? 's' : ''} permanently?`)) return;
    await Promise.all(ids.map(id => api({ action: 'deleteDeal', id })));
    logActivity('del', `Bulk deleted ${ids.length} deals`, currentUser?.name);
    toast(`Deleted ${ids.length} deal${ids.length !== 1 ? 's' : ''}.`, 'ok');
    loadAll(false);
    done();
  }, [loadAll]);

  // Bulk move — open the "Move to date" modal for the selected rows
  const handleBulkMove = useCallback((ids, done) => {
    setMoveDealDate('');
    setMoveSubmittedDate('');
    setMoveWhich({ date: true, createdAt: true });
    setMoveModal({ open: true, ids, done });
  }, []);

  async function confirmBulkMove() {
    if (moveWhich.date && !moveDealDate) { toast('Pick a deal date first.', 'err'); return; }
    if (moveWhich.createdAt && !moveSubmittedDate) { toast('Pick a submitted date first.', 'err'); return; }
    if (!moveWhich.date && !moveWhich.createdAt) { toast('Pick at least one field to update.', 'err'); return; }
    setMoveSaving(true);
    const ids = moveModal.ids;
    await Promise.all(ids.map((id, i) => {
      const data = { id };
      if (moveWhich.date) data.date = moveDealDate;
      if (moveWhich.createdAt) {
        const minute = String(i % 60).padStart(2, '0');
        data.createdAt = `${moveSubmittedDate}T12:${minute}:00+00:00`;
      }
      return api({ action: 'moveDealDate', data: JSON.stringify(data) });
    }));
    const parts = [];
    if (moveWhich.date)      parts.push(`deal date → ${fmtD(moveDealDate)}`);
    if (moveWhich.createdAt) parts.push(`submitted date → ${fmtD(moveSubmittedDate)}`);
    logActivity('edit', `Moved ${ids.length} deal${ids.length !== 1 ? 's' : ''} (${parts.join(', ')})`, currentUser?.name);
    toast(`Moved ${ids.length} deal${ids.length !== 1 ? 's' : ''}.`, 'ok');
    setMoveSaving(false);
    moveModal.done && moveModal.done();
    setMoveModal({ open: false, ids: [], done: null });
    loadAll(false);
  }

  // Table columns
  const dealIdCol = { key: 'dealId', label: 'Deal ID', sortable: true,
    render: r => (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 0 }}>
        {r.dealUrl
          ? <a className="deal-link" href={r.dealUrl} target="_blank" rel="noreferrer">{r.dealId} ↗</a>
          : <code style={{ fontSize: 12 }}>{r.dealId}</code>}
        {r.dealId && <CopyIdBtn id={r.dealId} />}
      </span>
    ) };
  const actionsCol = { label: 'Actions', sortable: false, toggleable: false,
    render: r => canEditDeal(r) ? (
      <div style={{ display: 'flex', gap: 4 }}>
        <button className="btn btn-sm btn-info" onClick={() => openEdit && openEdit(r)}>Edit</button>
        <button className="btn btn-sm btn-danger" onClick={() => handleDelete(r)}>Delete</button>
      </div>
    ) : canChallenge() ? (
      <button className="btn btn-sm" style={{ borderColor: '#f59e0b', color: '#92400e', background: 'transparent' }}
        onClick={() => { setChallengeDeal(r); setChallengeReason(''); }}>
        Challenge
      </button>
    ) : <span style={{ fontSize: 11, color: 'var(--text5)' }}>—</span> };

  const columns = useMemo(() => {
    if (mode === 'loginqa') return [
      { key: 'date', label: 'Date', sortable: true, render: r => <span style={{ whiteSpace: 'nowrap' }}>{fmtD(r.date)}</span> },
      dealIdCol,
      { key: 'client',  label: 'Client',      sortable: true, toggleable: true },
      { key: 'tl',      label: 'Team leader', sortable: true, toggleable: true, render: r => <span style={{ color: 'var(--text3)' }}>{r.tl || '—'}</span> },
      { key: 'analyst', label: 'Analyst',     sortable: true, toggleable: true },
      { label: 'Acc Status', sortable: false, toggleable: true, render: r => <StatusBadge value={r.accStatus} /> },
      { label: 'Qual Status', sortable: false, toggleable: true, render: r => r.qualStatus ? <StatusBadge value={r.qualStatus} /> : <span style={{ color: 'var(--text5)' }}>—</span> },
      { label: 'Impact', sortable: false, toggleable: true,
        render: r => {
          const cat = lqCategory(r);
          const imp = cat === 'accuracy' ? r.accImpact : cat === 'quality' ? r.qualImpact : null;
          return imp ? <ImpactBadge value={imp} /> : <span style={{ color: 'var(--text5)' }}>—</span>;
        }},
      { label: 'Issue type', sortable: false, toggleable: true,
        render: r => {
          const cat = lqCategory(r);
          const it = cat === 'accuracy' ? r.accIssueType : cat === 'quality' ? r.qualIssueType : null;
          return it ? <span style={{ fontSize: 12 }}>{it}</span> : <span style={{ color: 'var(--text5)' }}>—</span>;
        }},
      { label: 'Acc Description', sortable: false, toggleable: true,
        render: r => {
          if (!r.accDesc || !String(r.accDesc).trim()) return <span style={{ color: 'var(--text5)' }}>—</span>;
          const snippet = String(r.accDesc).slice(0, 40) + (String(r.accDesc).length > 40 ? '…' : '');
          return <span style={{ color: '#1a56db', cursor: 'pointer', fontSize: 12 }} onClick={() => setDescDeal(r)}>{snippet}</span>;
        }},
      { label: 'Qual Description', sortable: false, toggleable: true,
        render: r => {
          if (!r.qualDesc || !String(r.qualDesc).trim()) return <span style={{ color: 'var(--text5)' }}>—</span>;
          const snippet = String(r.qualDesc).slice(0, 40) + (String(r.qualDesc).length > 40 ? '…' : '');
          return <span style={{ color: '#e65100', cursor: 'pointer', fontSize: 12 }} onClick={() => setDescDeal(r)}>{snippet}</span>;
        }},
      { key: 'submittedBy', label: 'Submitted by', sortable: true, toggleable: true,
        render: r => (
          <span style={{ fontSize: 12, color: 'var(--text3)' }}>
            {r.submittedBy || '—'}
            {r.editedBy && <span style={{ color: 'var(--text5)', fontStyle: 'italic' }}> (Edited by {r.editedBy})</span>}
          </span>
        )},
      actionsCol,
    ];
    return [
      { key: 'date',   label: 'Date',   sortable: true,
        render: r => <span style={{ whiteSpace: 'nowrap' }}>{fmtD(r.date)}</span> },
      dealIdCol,
      { key: 'client',  label: 'Client',      sortable: true, toggleable: true },
      { key: 'tl',      label: 'Team leader', sortable: true, toggleable: true,
        render: r => <span style={{ color: 'var(--text3)' }}>{r.tl || '—'}</span> },
      { key: 'analyst', label: 'Analyst',     sortable: true, toggleable: true },
      { label: 'Submission type', sortable: false, toggleable: true,
        render: r => <SubmissionTypeBadge value={r.submissionType} /> },
      { label: 'Status', sortable: false, toggleable: false,
        render: r => <StatusBadge value={r[cfg.sf]} /> },
      { label: 'Impact', sortable: false, toggleable: true,
        render: r => r[cfg.impF] ? <ImpactBadge value={r[cfg.impF]} /> : <span style={{ color: 'var(--text5)' }}>—</span> },
      { label: 'Issue type', sortable: false, toggleable: true,
        render: r => r[cfg.itF] ? <span style={{ fontSize: 12 }}>{r[cfg.itF]}</span> : <span style={{ color: 'var(--text5)' }}>—</span> },
      { label: 'Description', sortable: false, toggleable: true,
        render: r => {
          const desc = r[cfg.descF];
          if (!desc || !String(desc).trim()) return <span style={{ color: 'var(--text5)' }}>—</span>;
          const snippet = String(desc).slice(0, 45) + (String(desc).length > 45 ? '…' : '');
          return (
            <span style={{ color: '#1a56db', cursor: 'pointer', fontSize: 12 }}
              onClick={() => setDescDeal(r)}>
              {snippet}
            </span>
          );
        }},
      { key: 'submittedBy', label: 'Submitted by', sortable: true, toggleable: true,
        render: r => (
          <span style={{ fontSize: 12, color: 'var(--text3)' }}>
            {r.submittedBy || '—'}
            {r.editedBy && (
              <span style={{ color: 'var(--text5)', fontStyle: 'italic' }}> (Edited by {r.editedBy})</span>
            )}
          </span>
        )},
      actionsCol,
    ];
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, canEditDeal, openEdit, handleDelete]);

  const rateColor = metrics.rate > 20 ? '#c0392b' : metrics.rate > 10 ? '#e65100' : '#2e7d32';

  return (
    <div>
      {/* ── Header + filters ── */}
      <div className="sh" style={{ flexWrap: 'wrap', gap: '.75rem', marginBottom: '1rem' }}>
        <div className="stitle">{cfg.title}</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {/* Search */}
          <div className="search-bar" style={{ minWidth: 200 }}>
            <span>🔍</span>
            <input type="text" value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search by Deal ID..." />
          </div>
          {/* TL */}
          <div style={{ minWidth: 150 }}>
            <SearchableDropdown options={tlOpts} value={tl} onChange={setTl}
              placeholder="All team leaders" allowBlank blankLabel="All team leaders" />
          </div>
          {/* Analyst */}
          <div style={{ minWidth: 140 }}>
            <SearchableDropdown options={anOpts} value={analyst} onChange={setAnalyst}
              placeholder="All analysts" allowBlank blankLabel="All analysts" />
          </div>
          {/* Client */}
          <div style={{ minWidth: 140 }}>
            <SearchableDropdown options={clOpts} value={client} onChange={setClient}
              placeholder="All clients" allowBlank blankLabel="All clients" />
          </div>
          {/* Submitted by */}
          <div style={{ minWidth: 140 }}>
            <SearchableDropdown options={submitterOpts} value={submitter} onChange={setSubmitter}
              placeholder="All submitters" allowBlank blankLabel="All submitters" />
          </div>
          {/* Status */}
          <div style={{ minWidth: 120 }}>
            <SearchableDropdown
              options={mode === 'loginqa' ? ['Accuracy Issue', 'Quality Issue', 'No Issues'] : ['Issue Found', 'No Issues']}
              value={status} onChange={setStatus}
              placeholder="All statuses" allowBlank blankLabel="All" />
          </div>
          {/* Submission type — Login QA is its own dashboard, so this only applies here */}
          {mode !== 'loginqa' && (
            <div style={{ minWidth: 140 }}>
              <SearchableDropdown options={['QA Review', 'Login']} value={subType} onChange={setSubType}
                placeholder="All submission types" allowBlank blankLabel="All submission types" />
            </div>
          )}
          {/* Issue type */}
          <div style={{ minWidth: 150 }}>
            <SearchableDropdown options={itOpts} value={issueType} onChange={setIssueType}
              placeholder="All issue types" allowBlank blankLabel="All" />
          </div>
          {/* Impact */}
          <select value={impact} onChange={e => setImpact(e.target.value)}
            style={{ width: 'auto', minWidth: 110, padding: '8px 32px 8px 10px', fontSize: 13 }}>
            <option value="">All impacts</option>
            <option>Low</option><option>Medium</option><option>High</option><option>N/A</option>
          </select>
          {/* Dates */}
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
          <button className="btn btn-sm" onClick={clearFilters}
            style={{ fontSize: 11, padding: '5px 8px', color: 'var(--text4)' }}>× clear</button>
        </div>
      </div>

      {/* ── Metrics ── */}
      {mode === 'loginqa' ? (
        <>
          <div className="grid4" style={{ marginBottom: '.75rem' }}>
            <MetricCard label={`Total Login QA reviews${from || to ? ` (${from ? fmtD(from) : 'start'} – ${to ? fmtD(to) : 'now'})` : ''}`} value={metrics.total} />
            <MetricCard label="Accuracy Issues" value={metrics.accIss}  pct={metrics.accRate  || undefined} color="#c0392b" />
            <MetricCard label="Quality Issues"  value={metrics.qualIss} pct={metrics.qualRate || undefined} color="#e65100" />
            <MetricCard label="No Issues"       value={metrics.clean}   pct={metrics.total ? Math.round(metrics.clean / metrics.total * 100) : undefined} color="#2e7d32" />
          </div>
          <div className="grid2" style={{ marginBottom: '1rem' }}>
            <MetricCard label="Combined issue rate" value={`${metrics.combRate}%`} color={metrics.combRate > 20 ? '#c0392b' : metrics.combRate > 10 ? '#e65100' : '#2e7d32'} />
            <MetricCard label="High impact issues"  value={metrics.highImp} pct={metrics.highRate || undefined} color="#e65100" />
          </div>
        </>
      ) : (
        <div className="grid4" style={{ marginBottom: '1rem' }}>
          <MetricCard label={`Total ${mode === 'accuracy' ? 'Accuracy' : 'Quality'} reviews${from || to ? ` (${from ? fmtD(from) : 'start'} – ${to ? fmtD(to) : 'now'})` : ''}`}
            value={metrics.total} sub={`QA Review: ${metrics.qaCount} · Login: ${metrics.loginCount}`} />
          <MetricCard label="Issues found"  value={metrics.issues}  color="#c0392b" />
          <MetricCard label="High impact"
            value={metrics.high} pct={metrics.highRate || undefined}
            color="#e65100" />
          <MetricCard label="Issue rate"    value={`${metrics.rate}%`} color={rateColor} />
        </div>
      )}

      {/* ── Trend chart ── */}
      <div className="card" style={{ marginBottom: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '.75rem', flexWrap: 'wrap', gap: '.5rem' }}>
          <div className="card-title" style={{ margin: 0 }}>{cfg.trendTitle}</div>
          <div style={{ display: 'flex', gap: 4 }}>
            <button className="btn btn-sm"
              style={{ background: trendMode === 'week' ? 'var(--bg5)' : undefined }}
              onClick={() => setTrendMode('week')}>Weekly</button>
            <button className="btn btn-sm"
              style={{ background: trendMode === 'month' ? 'var(--bg5)' : undefined }}
              onClick={() => setTrendMode('month')}>Monthly</button>
          </div>
        </div>
        {trend.labels.length === 0
          ? <div style={{ color: 'var(--text4)', fontSize: 13, padding: '1rem 0' }}>No data to display.</div>
          : <TrendChart labels={trend.labels} datasets={trendDatasets} />}
      </div>

      {/* ── Pie charts ── */}
      <div className="grid3" style={{ marginBottom: '1rem' }}>
        <div className="card">
          <div className="card-title">Status distribution</div>
          <PieChart labels={pieStatus.labels} data={pieStatus.data} colors={pieStatus.colors} />
        </div>
        <div className="card">
          <div className="card-title">Issues by type</div>
          <PieChart labels={pieType.labels} data={pieType.data} colors={pieType.colors} />
        </div>
        <div className="card">
          <div className="card-title">Impact distribution</div>
          <PieChart labels={pieImpact.labels} data={pieImpact.data} colors={pieImpact.colors} />
        </div>
      </div>

      {/* ── DataTable ── */}
      <div className="card">
        <div className="card-title" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '.5rem' }}>
          <span>Submissions</span>
          <span style={{ fontSize: 11, color: 'var(--text5)', fontWeight: 400, textTransform: 'none' }}>
            {filtered.length} record{filtered.length !== 1 ? 's' : ''}
          </span>
        </div>
        <DataTable
          columns={columns}
          rows={filtered}
          defaultSort={{ col: 'date', dir: 'desc' }}
          pageSize={50}
          selectable={true}
          onDelete={handleBulkDelete}
          onMove={isAdmin() ? handleBulkMove : undefined}
          emptyText="No submissions match the current filters."
        />
      </div>

      {/* ── Description modal ── */}
      {descDeal && (
        <DescModal deal={descDeal} mode={mode} onClose={() => setDescDeal(null)} />
      )}

      {/* ── Move to date modal (bulk) ── */}
      <Modal
        open={moveModal.open}
        onClose={() => setMoveModal({ open: false, ids: [], done: null })}
        title={`Move ${moveModal.ids.length} deal${moveModal.ids.length !== 1 ? 's' : ''} to another date`}
        footer={
          <>
            <button className="btn btn-primary" onClick={confirmBulkMove} disabled={moveSaving}>
              {moveSaving ? 'Moving...' : 'Move'}
            </button>
            <button className="btn" onClick={() => setMoveModal({ open: false, ids: [], done: null })}>Cancel</button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: '.9rem' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 400 }}>
            <input type="checkbox" checked={moveWhich.date}
              onChange={e => setMoveWhich(w => ({ ...w, date: e.target.checked }))} />
            Deal date — the date shown on the deal itself
          </label>
          {moveWhich.date && (
            <input type="date" value={moveDealDate} onChange={e => setMoveDealDate(e.target.value)}
              style={{ marginLeft: 24, maxWidth: 200 }} />
          )}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 400 }}>
            <input type="checkbox" checked={moveWhich.createdAt}
              onChange={e => setMoveWhich(w => ({ ...w, createdAt: e.target.checked }))} />
            Submitted date — controls which work week it counts toward in KPIs
          </label>
          {moveWhich.createdAt && (
            <input type="date" value={moveSubmittedDate} onChange={e => setMoveSubmittedDate(e.target.value)}
              style={{ marginLeft: 24, maxWidth: 200 }} />
          )}
        </div>
        <div style={{ fontSize: 12, color: '#92400e', background: '#fef3c7', padding: '.5rem .75rem', borderRadius: 6, marginTop: '.75rem' }}>
          This changes historical records directly. Double-check the filters above match only the deals you intend to move before confirming.
        </div>
      </Modal>

      {/* ── Challenge modal ── */}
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
    </div>
  );
}
