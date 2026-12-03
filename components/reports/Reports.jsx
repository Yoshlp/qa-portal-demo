'use client';
import { useState, useMemo, useEffect } from 'react';
import { useData } from '../../hooks/useData';
import { useAuth } from '../../hooks/useAuth';
import { fmtD, filterDeals, ini, localDateStr } from '../../lib/constants';
import Modal from '../ui/Modal';
import { StatusBadge, ImpactBadge } from '../ui/Badge';
import MetricCard from '../ui/MetricCard';
import SearchableDropdown from '../ui/SearchableDropdown';

// Issue rate above this % = red, above 75% of it = orange, else green
const ISSUE_RATE_TARGET = 10;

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

function rateColor(rate) {
  if (rate > ISSUE_RATE_TARGET)           return '#c0392b';
  if (rate > ISSUE_RATE_TARGET * 0.75)    return '#e65100';
  return '#2e7d32';
}

function qcsv(v) {
  const s = String(v == null ? '' : v);
  return (s.includes(',') || s.includes('"') || s.includes('\n'))
    ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function downloadCSV(rows, filename) {
  const csv  = '﻿' + rows.map(r => r.map(qcsv).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click();
  setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 200);
}

// ── Shared filter row style ───────────────────────────
const FG = { display: 'flex', flexDirection: 'column', gap: 2, minWidth: 130 };

// ── Pager (shared by DashboardReport) ────────────────
function Pager({ total, page, pageSize, onChange }) {
  const totalPages = Math.ceil(total / pageSize);
  if (totalPages <= 1) return null;
  const pages = [];
  const delta = 2;
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || (i >= page - delta && i <= page + delta)) pages.push(i);
    else if (pages[pages.length - 1] !== '...') pages.push('...');
  }
  return (
    <div className="pager">
      <button disabled={page === 1} onClick={() => onChange(page - 1)}>‹</button>
      {pages.map((p, i) =>
        p === '...'
          ? <span key={`e-${i}`}>…</span>
          : <button key={`p-${p}`} className={p === page ? 'active' : ''} onClick={() => onChange(p)}>{p}</button>
      )}
      <button disabled={page === totalPages} onClick={() => onChange(page + 1)}>›</button>
      <span>{total} rows</span>
    </div>
  );
}

// ═══════════════════════════════════════════════════════
// TAB 1 — Dashboard Report
// ═══════════════════════════════════════════════════════
function PillBtn({ active, onClick, children }) {
  return (
    <button className="btn btn-sm" onClick={onClick}
      style={{ background: active ? 'var(--bg5)' : undefined, fontWeight: active ? 600 : 400 }}>
      {children}
    </button>
  );
}

function DashboardReport() {
  const { S } = useData();
  const { canSeeLoginQA } = useAuth();

  const [dash,     setDash]     = useState('both');
  const [tl,       setTl]       = useState('');
  const [analyst,  setAnalyst]  = useState('');
  const [client,   setClient]   = useState('');
  const [accSt,    setAccSt]    = useState('');
  const [qualSt,   setQualSt]   = useState('');
  const [impact,   setImpact]   = useState('');
  const [accIT,    setAccIT]    = useState('');
  const [qualIT,   setQualIT]   = useState('');
  const [subBy,    setSubBy]    = useState('');
  const [subType,  setSubType]  = useState('');
  const [from,     setFrom]     = useState('');
  const [to,       setTo]       = useState('');
  const [descDeal, setDescDeal] = useState(null);
  const [page,     setPage]     = useState(1);
  const [pageSz,   setPageSz]   = useState(25);

  const isLoginQA = dash === 'loginqa';
  const showAcc  = dash !== 'quality';
  const showQual = !isLoginQA && dash !== 'accuracy';

  const tlOpts      = useMemo(() => S.teamLeaders.map(t => t.name).sort(),                            [S.teamLeaders]);
  const analystOpts = useMemo(() => S.analysts.map(a => a.name).sort(),                               [S.analysts]);
  const clientOpts  = useMemo(() => S.clients.map(c => c.name).sort(),                                [S.clients]);
  const subByOpts   = useMemo(() => S.users.map(u => u.name || u.username).filter(Boolean).sort(),    [S.users]);
  const accITOpts   = useMemo(() => S.issueTypes.map(t => t.name),        [S.issueTypes]);
  const qualITOpts  = useMemo(() => S.qualityIssueTypes.map(t => t.name), [S.qualityIssueTypes]);

  const filtered = useMemo(() => {
    return S.deals.filter(d => {
      const st = d.submissionType || 'QA Review';
      if (isLoginQA) {
        if (st !== 'Login QA') return false;
      } else {
        if (st === 'Login QA') return false;
        if (dash === 'accuracy' && !d.accStatus)  return false;
        if (dash === 'quality'  && !d.qualStatus) return false;
      }
      if (tl      && d.tl          !== tl)      return false;
      if (analyst && d.analyst     !== analyst)  return false;
      if (client  && d.client      !== client)   return false;
      if (subBy   && d.submittedBy !== subBy)    return false;
      if (subType && (d.submissionType || 'QA Review') !== subType) return false;
      if (accSt   && showAcc  && d.accStatus  !== accSt)  return false;
      if (qualSt  && showQual && d.qualStatus !== qualSt) return false;
      if (impact) {
        const accMatch  = showAcc  && d.accImpact  === impact;
        const qualMatch = showQual && d.qualImpact === impact;
        if (!accMatch && !qualMatch) return false;
      }
      if (accIT  && showAcc  && d.accIssueType  !== accIT)  return false;
      if (qualIT && showQual && d.qualIssueType !== qualIT) return false;
      if (from && localDateStr(d.createdAt) < from) return false;
      if (to   && localDateStr(d.createdAt) > to)   return false;
      return true;
    });
  }, [S.deals, dash, tl, analyst, client, subBy, subType, accSt, qualSt, impact, accIT, qualIT, from, to, showAcc, showQual]);

  const metrics = useMemo(() => {
    const total    = filtered.length;
    const accIss   = filtered.filter(d => d.accStatus  === 'Issue Found').length;
    const qualIss  = filtered.filter(d => d.qualStatus === 'Issue Found').length;
    const accRate  = total ? Math.round(accIss  / total * 100) : 0;
    const qRate    = total ? Math.round(qualIss / total * 100) : 0;
    const clean    = filtered.filter(d => {
      if (dash === 'accuracy' || dash === 'loginqa') return d.accStatus === 'No Issues';
      if (dash === 'quality')  return d.qualStatus === 'No Issues';
      const accOk  = !d.accStatus  || d.accStatus  === 'No Issues';
      const qualOk = !d.qualStatus || d.qualStatus === 'No Issues';
      return (d.accStatus || d.qualStatus) && accOk && qualOk;
    }).length;
    return { total, accIss, qualIss, accRate, qRate, clean };
  }, [filtered, dash]);

  useEffect(() => { setPage(1); }, [filtered]);

  const paged = pageSz === 9999 ? filtered : filtered.slice((page - 1) * pageSz, page * pageSz);

  function clearAll() {
    setDash('both');
    setTl(''); setAnalyst(''); setClient(''); setAccSt(''); setQualSt('');
    setImpact(''); setAccIT(''); setQualIT(''); setSubBy(''); setSubType(''); setFrom(''); setTo('');
  }

  function exportCSV() {
    const base = ['Date','Deal ID','Deal URL','Client','TL','Analyst'];
    const accCols  = ['Acc Status','Acc Impact','Acc Issue Type','Acc Description'];
    const qualCols = ['Qual Status','Qual Impact','Qual Issue Type','Qual Description'];
    const hdr = [...base, ...(showAcc ? accCols : []), ...(showQual ? qualCols : []), 'Type', 'Submitted By'];
    const rows = [hdr, ...filtered.map(d => [
      d.date || '', d.dealId || '', d.dealUrl || '', d.client || '', d.tl || '', d.analyst || '',
      ...(showAcc  ? [d.accStatus || '', d.accImpact || '', d.accIssueType || '', d.accDesc || ''] : []),
      ...(showQual ? [d.qualStatus || '', d.qualImpact || '', d.qualIssueType || '', d.qualDesc || ''] : []),
      d.submissionType || 'QA Review',
      d.submittedBy || '',
    ])];
    downloadCSV(rows, `QA_Portal_Dashboard_Report_${dash}_${new Date().toISOString().slice(0, 10)}.csv`);
  }

  const colSpanCount = 6 + (showAcc ? 3 : 0) + (showQual ? 3 : 0) + 2;

  return (
    <div>
      {/* Filters */}
      <div className="card" style={{ marginBottom: '1rem' }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text3)', marginBottom: '.75rem' }}>Filters</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '.75rem', marginBottom: '.75rem', alignItems: 'flex-end' }}>
          {/* Dashboard type */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <label style={{ marginTop: 0 }}>Dashboard</label>
            <div style={{ display: 'flex', gap: 4 }}>
              <PillBtn active={dash === 'both'}     onClick={() => setDash('both')}>Both</PillBtn>
              <PillBtn active={dash === 'accuracy'} onClick={() => setDash('accuracy')}>Accuracy</PillBtn>
              <PillBtn active={dash === 'quality'}  onClick={() => setDash('quality')}>Quality</PillBtn>
              {canSeeLoginQA() && <PillBtn active={dash === 'loginqa'} onClick={() => setDash('loginqa')}>Login QA</PillBtn>}
            </div>
          </div>
          <div style={FG}>
            <label style={{ marginTop: 0 }}>Team leader</label>
            <SearchableDropdown options={tlOpts} value={tl} onChange={setTl} placeholder="All" allowBlank blankLabel="All" />
          </div>
          <div style={FG}>
            <label style={{ marginTop: 0 }}>Analyst</label>
            <SearchableDropdown options={analystOpts} value={analyst} onChange={setAnalyst} placeholder="All" allowBlank blankLabel="All" />
          </div>
          <div style={FG}>
            <label style={{ marginTop: 0 }}>Client</label>
            <SearchableDropdown options={clientOpts} value={client} onChange={setClient} placeholder="All" allowBlank blankLabel="All" />
          </div>
          {showAcc && (
            <div style={FG}>
              <label style={{ marginTop: 0 }}>Acc status</label>
              <select value={accSt} onChange={e => setAccSt(e.target.value)}>
                <option value="">All</option>
                <option>Issue Found</option>
                <option>No Issues</option>
              </select>
            </div>
          )}
          {showQual && (
            <div style={FG}>
              <label style={{ marginTop: 0 }}>Qual status</label>
              <select value={qualSt} onChange={e => setQualSt(e.target.value)}>
                <option value="">All</option>
                <option>Issue Found</option>
                <option>No Issues</option>
              </select>
            </div>
          )}
          <div style={FG}>
            <label style={{ marginTop: 0 }}>Impact</label>
            <select value={impact} onChange={e => setImpact(e.target.value)}>
              <option value="">All</option>
              <option>Low</option><option>Medium</option><option>High</option><option>N/A</option>
            </select>
          </div>
          {showAcc && (
            <div style={{ ...FG, minWidth: 160 }}>
              <label style={{ marginTop: 0 }}>Acc issue type</label>
              <SearchableDropdown options={accITOpts} value={accIT} onChange={setAccIT} placeholder="All" allowBlank blankLabel="All" />
            </div>
          )}
          {showQual && (
            <div style={{ ...FG, minWidth: 160 }}>
              <label style={{ marginTop: 0 }}>Qual issue type</label>
              <SearchableDropdown options={qualITOpts} value={qualIT} onChange={setQualIT} placeholder="All" allowBlank blankLabel="All" />
            </div>
          )}
          <div style={FG}>
            <label style={{ marginTop: 0 }}>Submitted by</label>
            <SearchableDropdown options={subByOpts} value={subBy} onChange={setSubBy} placeholder="All" allowBlank blankLabel="All" />
          </div>
          <div style={FG}>
            <label style={{ marginTop: 0 }}>Type</label>
            <select value={subType} onChange={e => setSubType(e.target.value)} style={{ minWidth: 120 }}>
              <option value="">All types</option>
              <option value="QA Review">QA Review</option>
              <option value="Login">Login</option>
            </select>
          </div>
          <div style={FG}>
            <label style={{ marginTop: 0 }}>From</label>
            <input type="date" value={from} onChange={e => setFrom(e.target.value)} />
          </div>
          <div style={FG}>
            <label style={{ marginTop: 0 }}>To</label>
            <input type="date" value={to} onChange={e => setTo(e.target.value)} />
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-primary btn-sm" onClick={exportCSV}>↧ Export CSV</button>
          <button className="btn btn-sm" onClick={clearAll} style={{ color: 'var(--text4)' }}>× Clear filters</button>
          <span style={{ fontSize: 12, color: 'var(--text4)', alignSelf: 'center', marginLeft: 4 }}>
            {filtered.length} record{filtered.length !== 1 ? 's' : ''}
          </span>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid4" style={{ marginBottom: '1rem' }}>
        <MetricCard label="Total deals" value={metrics.total} />
        {showAcc  && <MetricCard label="Accuracy issues" value={metrics.accIss}  sub={`${metrics.accRate}% issue rate`} color={rateColor(metrics.accRate)} />}
        {showQual && <MetricCard label="Quality issues"  value={metrics.qualIss} sub={`${metrics.qRate}% issue rate`}   color="#e65100" />}
        <MetricCard label="Clean deals" value={metrics.clean} />
      </div>

      {/* Description modal */}
      <Modal open={!!descDeal} onClose={() => setDescDeal(null)} title={`Description — Deal ${descDeal?.dealId || ''}`}>
        {descDeal && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {descDeal.accDesc && (
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text3)', marginBottom: 4 }}>Accuracy</div>
                <div style={{ fontSize: 13, color: 'var(--text1)', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{descDeal.accDesc}</div>
              </div>
            )}
            {descDeal.qualDesc && (
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text3)', marginBottom: 4 }}>Quality</div>
                <div style={{ fontSize: 13, color: 'var(--text1)', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{descDeal.qualDesc}</div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Table */}
      <div className="card" style={{ padding: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '.6rem 1rem', borderBottom: '1px solid var(--border3)', flexWrap: 'wrap', gap: 8 }}>
          <span style={{ fontSize: 12, color: 'var(--text4)' }}>
            {filtered.length} record{filtered.length !== 1 ? 's' : ''}
            {pageSz !== 9999 && filtered.length > 0 && (
              <span> · showing {(page - 1) * pageSz + 1}–{Math.min(page * pageSz, filtered.length)}</span>
            )}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 12, color: 'var(--text4)' }}>Rows per page:</span>
            <select value={pageSz} onChange={e => { setPageSz(Number(e.target.value)); setPage(1); }}
              style={{ padding: '3px 6px', fontSize: 12, borderRadius: 6, border: '1px solid var(--border)', background: 'var(--bg2)', color: 'var(--text1)' }}>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
              <option value={9999}>All</option>
            </select>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th><th>Deal ID</th><th>Client</th><th>TL</th><th>Analyst</th>
                {showAcc  && <><th>Acc status</th><th>Acc impact</th><th>Acc issue type</th></>}
                {showQual && <><th>Qual status</th><th>Qual impact</th><th>Qual issue type</th></>}
                <th>Type</th><th>Submitted by</th><th>Description</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={colSpanCount} className="empty">No records match the current filters.</td></tr>
              ) : paged.map(d => (
                <tr key={d.id}>
                  <td style={{ whiteSpace: 'nowrap' }}>{fmtD(localDateStr(d.createdAt))}</td>
                  <td>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 0 }}>
                      {d.dealUrl
                        ? <a className="deal-link" href={d.dealUrl} target="_blank" rel="noreferrer">{d.dealId} ↗</a>
                        : <code style={{ fontSize: 12 }}>{d.dealId}</code>}
                      {d.dealId && <CopyIdBtn id={d.dealId} />}
                    </span>
                  </td>
                  <td>{d.client || '—'}</td>
                  <td style={{ color: 'var(--text3)' }}>{d.tl || '—'}</td>
                  <td>{d.analyst || '—'}</td>
                  {showAcc && <>
                    <td><StatusBadge value={d.accStatus} /></td>
                    <td>{d.accImpact ? <ImpactBadge value={d.accImpact} /> : <span style={{ color: 'var(--text5)' }}>—</span>}</td>
                    <td style={{ fontSize: 12 }}>{d.accIssueType || <span style={{ color: 'var(--text5)' }}>—</span>}</td>
                  </>}
                  {showQual && <>
                    <td><StatusBadge value={d.qualStatus} /></td>
                    <td>{d.qualImpact ? <ImpactBadge value={d.qualImpact} /> : <span style={{ color: 'var(--text5)' }}>—</span>}</td>
                    <td style={{ fontSize: 12 }}>{d.qualIssueType || <span style={{ color: 'var(--text5)' }}>—</span>}</td>
                  </>}
                  <td>
                    {(() => { const t = d.submissionType || 'QA Review'; return <span className={`badge ${t === 'Login' ? 'b-amber' : 'b-blue'}`} style={{ fontSize: 11 }}>{t === 'Login' ? 'L' : 'QR'}</span>; })()}
                  </td>
                  <td style={{ fontSize: 12, color: 'var(--text3)' }}>{d.submittedBy || '—'}</td>
                  <td>
                    {(d.accDesc || d.qualDesc) ? (
                      <button className="btn btn-sm" onClick={() => setDescDeal(d)}>View</button>
                    ) : <span style={{ color: 'var(--text5)' }}>—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {pageSz !== 9999 && <Pager total={filtered.length} page={page} pageSize={pageSz} onChange={setPage} />}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════
// TAB 2 — Team Report (admin only)
// ═══════════════════════════════════════════════════════
function TeamReport() {
  const { S }       = useData();
  const { isAdmin } = useAuth();

  if (!isAdmin()) return <div className="empty" style={{ padding: '2rem' }}>Admin access required.</div>;

  const rows = useMemo(() => {
    const result = [];

    // Analysts
    S.analysts.forEach(a => {
      const d    = S.deals.filter(x => x.analyst === a.name);
      const accI = d.filter(x => x.accStatus === 'Issue Found').length;
      const qualD = d.filter(x => x.qualStatus);
      const qI   = qualD.filter(x => x.qualStatus === 'Issue Found').length;
      result.push({ name: a.name, type: 'Analyst',
        accD: d.length, accI, accR: d.length ? Math.round(accI / d.length * 100) : 0,
        qD: qualD.length, qI, qR: qualD.length ? Math.round(qI / qualD.length * 100) : 0,
        total: d.length });
    });

    // Clients
    S.clients.forEach(c => {
      const d    = S.deals.filter(x => x.client === c.name);
      const accI = d.filter(x => x.accStatus === 'Issue Found').length;
      const qualD = d.filter(x => x.qualStatus);
      const qI   = qualD.filter(x => x.qualStatus === 'Issue Found').length;
      result.push({ name: c.name, type: 'Client',
        accD: d.length, accI, accR: d.length ? Math.round(accI / d.length * 100) : 0,
        qD: qualD.length, qI, qR: qualD.length ? Math.round(qI / qualD.length * 100) : 0,
        total: d.length });
    });

    // Team leaders
    S.teamLeaders.forEach(tl => {
      const tlClients = S.clients.filter(c => c.tl === tl.name).map(c => c.name);
      const d    = S.deals.filter(x => tlClients.includes(x.client));
      const accI = d.filter(x => x.accStatus === 'Issue Found').length;
      const qualD = d.filter(x => x.qualStatus);
      const qI   = qualD.filter(x => x.qualStatus === 'Issue Found').length;
      result.push({ name: tl.name, type: 'Team Leader',
        accD: d.length, accI, accR: d.length ? Math.round(accI / d.length * 100) : 0,
        qD: qualD.length, qI, qR: qualD.length ? Math.round(qI / qualD.length * 100) : 0,
        total: d.length });
    });

    return result;
  }, [S]);

  function exportCSV() {
    const hdr  = ['Name','Type','Acc Reviews','Acc Issues','Acc Rate','Qual Reviews','Qual Issues','Qual Rate','Total'];
    const data = rows.map(r => [r.name, r.type, r.accD, r.accI, `${r.accR}%`, r.qD, r.qI, `${r.qR}%`, r.total]);
    downloadCSV([hdr, ...data], `QA_Portal_Team_Report_${new Date().toISOString().slice(0, 10)}.csv`);
  }

  const typeBadge = t =>
    t === 'Analyst'     ? 'b-purple' :
    t === 'Client'      ? 'b-blue'   : 'b-green';

  return (
    <div>
      <div className="grid3" style={{ marginBottom: '1rem' }}>
        <MetricCard label="Clients"      value={S.clients.length} />
        <MetricCard label="Team leaders" value={S.teamLeaders.length} />
        <MetricCard label="Analysts"     value={S.analysts.length} />
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '.75rem 1rem', borderBottom: '1px solid var(--border3)' }}>
          <button className="btn btn-primary btn-sm" onClick={exportCSV}>↧ Export CSV</button>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th><th>Type</th>
                <th>Acc reviews</th><th>Acc issues</th><th>Acc rate</th>
                <th>Qual reviews</th><th>Qual issues</th><th>Qual rate</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={9} className="empty">No data.</td></tr>
              ) : rows.map((r, i) => (
                <tr key={i}>
                  <td style={{ fontWeight: 500 }}>{r.name}</td>
                  <td><span className={`badge ${typeBadge(r.type)}`}>{r.type}</span></td>
                  <td>{r.accD}</td>
                  <td>{r.accI}</td>
                  <td style={{ fontWeight: 600, color: rateColor(r.accR) }}>{r.accR}%</td>
                  <td>{r.qD}</td>
                  <td>{r.qI}</td>
                  <td style={{ fontWeight: 600, color: rateColor(r.qR) }}>{r.qR}%</td>
                  <td><strong>{r.total}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════
// TAB 3 — Activity Report (admin only)
// ═══════════════════════════════════════════════════════
function ActivityReport() {
  const { S }       = useData();
  const { isAdmin } = useAuth();

  const [filterUser, setFilterUser] = useState('');
  const [from,       setFrom]       = useState('');
  const [to,         setTo]         = useState('');
  const [pdfLoading, setPdfLoading] = useState(false);

  if (!isAdmin()) return <div className="empty" style={{ padding: '2rem' }}>Admin access required.</div>;

  const userOpts = useMemo(() => S.users.map(u => u.name || u.username).sort(), [S.users]);

  const dateDeals = useMemo(() =>
    S.deals.filter(d => {
      const dt = String(d.createdAt || '').slice(0, 10);
      if (from && dt < from) return false;
      if (to   && dt > to)   return false;
      return true;
    }), [S.deals, from, to]);

  const summaryDeals = useMemo(() =>
    filterUser ? dateDeals.filter(d => d.submittedBy === filterUser) : dateDeals,
    [dateDeals, filterUser]);

  // Metrics — match User Data tab exactly
  const totalSub  = summaryDeals.length;
  const totalQAR  = summaryDeals.filter(d => (d.submissionType || 'QA Review') === 'QA Review').length;
  const totalLogs = summaryDeals.filter(d => d.submissionType === 'Login').length;
  const totalLQA  = summaryDeals.filter(d => d.submissionType === 'Login QA').length;
  const totalQual = summaryDeals.filter(d => d.qualStatus).length;
  const activeCount = useMemo(() => {
    if (filterUser) return summaryDeals.length > 0 ? 1 : 0;
    return new Set(dateDeals.map(d => d.submittedBy).filter(Boolean)).size;
  }, [dateDeals, summaryDeals, filterUser]);

  // Day-by-day breakdown (only when specific user selected)
  const dailyBreakdown = useMemo(() => {
    if (!filterUser || summaryDeals.length === 0) return null;
    const byDate = {};
    summaryDeals.forEach(d => {
      const day = String(d.createdAt).slice(0, 10);
      if (!byDate[day]) byDate[day] = [];
      byDate[day].push(d);
    });
    return Object.entries(byDate)
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([date, deals]) => ({
        date,
        total:     deals.length,
        qaReviews: deals.filter(d => (d.submissionType || 'QA Review') === 'QA Review').length,
        logins:    deals.filter(d => d.submissionType === 'Login').length,
        loginQA:   deals.filter(d => d.submissionType === 'Login QA').length,
        accuracy:  deals.filter(d => d.accStatus).length,
        quality:   deals.filter(d => d.qualStatus).length,
      }));
  }, [filterUser, summaryDeals]);

  // All-users summary rows
  const allUsersRows = useMemo(() => {
    if (filterUser) return [];
    return S.users.map(u => {
      const uName    = u.name || u.username;
      const uDeals   = dateDeals.filter(d => d.submittedBy === uName);
      if (uDeals.length === 0) return null;
      const qaReviews = uDeals.filter(d => (d.submissionType || 'QA Review') === 'QA Review').length;
      const logins    = uDeals.filter(d => d.submissionType === 'Login').length;
      const loginQA   = uDeals.filter(d => d.submissionType === 'Login QA').length;
      const accIss    = uDeals.filter(d => d.accStatus === 'Issue Found').length;
      const qualDeals = uDeals.filter(d => d.qualStatus);
      const qIss      = qualDeals.filter(d => d.qualStatus === 'Issue Found').length;
      const accRate   = uDeals.length    ? Math.round(accIss / uDeals.length    * 100) : 0;
      const qRate     = qualDeals.length ? Math.round(qIss   / qualDeals.length * 100) : 0;
      const last      = [...uDeals].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0]?.createdAt;
      return { u, uName, total: uDeals.length, qaReviews, logins, loginQA,
               accIss, accRate, qD: qualDeals.length, qIss, qRate,
               last: last ? String(last).slice(0, 10) : '—' };
    }).filter(Boolean).sort((a, b) => b.total - a.total);
  }, [S.users, dateDeals, filterUser]);

  const hasLogs = dailyBreakdown?.some(r => r.logins  > 0) ?? false;
  const hasLQA  = dailyBreakdown?.some(r => r.loginQA > 0) ?? false;
  const subCols = [
    { key: 'qaReviews', label: 'QA Reviews', color: 'var(--col-blue)'   },
    ...(hasLogs ? [{ key: 'logins',  label: 'Logins',   color: 'var(--col-orange)' }] : []),
    ...(hasLQA  ? [{ key: 'loginQA', label: 'Login QA', color: 'var(--col-teal)'   }] : []),
  ];
  const revCols = [
    { key: 'accuracy', label: 'Accuracy', color: 'var(--col-blue)'   },
    { key: 'quality',  label: 'Quality',  color: 'var(--col-orange)' },
  ];
  const vSep = '2px solid var(--border)';

  async function downloadPDF() {
    setPdfLoading(true);
    try {
      const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([
        import('jspdf'),
        import('html2canvas'),
      ]);

      const today     = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
      const dateRange = (from || to) ? `${from || '…'} → ${to || 'present'}` : 'All time';

      const headerHTML = `
        <div style="border-bottom:3px solid #1a56db;padding-bottom:20px;margin-bottom:24px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;">
            <div>
              <div style="font-size:11px;color:#1a56db;font-weight:700;letter-spacing:1px;text-transform:uppercase;margin-bottom:4px;">QA Portal</div>
              <div style="font-size:24px;font-weight:800;color:#1a1a2e;">Activity Report</div>
              <div style="font-size:13px;color:#888;margin-top:6px;">
                ${filterUser
                  ? `User: <strong style="color:#1a1a2e;">${filterUser}</strong>`
                  : `${allUsersRows.length} user${allUsersRows.length !== 1 ? 's' : ''}`}
                &nbsp;&middot;&nbsp; <strong style="color:#1a1a2e;">${dateRange}</strong>
              </div>
            </div>
            <div style="text-align:right;">
              <div style="font-size:11px;color:#aaa;text-transform:uppercase;letter-spacing:.5px;">Generated</div>
              <div style="font-size:13px;font-weight:600;color:#1a1a2e;">${today}</div>
            </div>
          </div>
        </div>`;

      const footerHTML = `
        <div style="margin-top:28px;padding-top:14px;border-top:1px solid #ececec;font-size:11px;color:#ccc;text-align:center;">
          QA Portal &nbsp;&middot;&nbsp; Activity Report &nbsp;&middot;&nbsp; Generated ${today}
        </div>`;

      const pdf   = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW = pdf.internal.pageSize.getWidth();

      if (filterUser && dailyBreakdown && dailyBreakdown.length > 0) {
        // ── Single-user mode ──────────────────────────────────────────
        const userInitials = filterUser.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

        const subColsHdr = [
          { label: 'QA Reviews', color: '#1a56db' },
          ...(hasLogs ? [{ label: 'Logins',   color: '#e65100' }] : []),
          ...(hasLQA  ? [{ label: 'Login QA', color: '#0f766e' }] : []),
        ];

        const tableHeader = `
          <table style="border-collapse:collapse;font-size:12px;width:100%;">
            <thead>
              <tr style="background:#f8f9fa;">
                <th rowspan="2" style="padding:8px 12px;text-align:left;font-size:9px;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.5px;border-bottom:1px solid #e0e0e0;border-right:2px solid #d1d5db;white-space:nowrap;vertical-align:middle;">Date</th>
                <th rowspan="2" style="padding:8px 12px;text-align:center;font-size:9px;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.5px;border-bottom:1px solid #e0e0e0;border-right:2px solid #d1d5db;vertical-align:middle;">Total</th>
                <th colspan="${subColsHdr.length}" style="padding:5px 12px;text-align:center;font-size:8px;font-weight:700;color:#1a56db;text-transform:uppercase;letter-spacing:.6px;border-bottom:2px solid #1a56db;border-right:2px solid #d1d5db;">Submission Type</th>
                <th colspan="2" style="padding:5px 12px;text-align:center;font-size:8px;font-weight:700;color:#7c3aed;text-transform:uppercase;letter-spacing:.6px;border-bottom:2px solid #7c3aed;">Review Type</th>
              </tr>
              <tr style="background:#f8f9fa;">
                ${subColsHdr.map((c, i) => `<th style="padding:6px 12px;text-align:center;font-size:9px;font-weight:600;color:${c.color};text-transform:uppercase;letter-spacing:.3px;border-bottom:1px solid #e0e0e0;${i === subColsHdr.length - 1 ? 'border-right:2px solid #d1d5db;' : ''}">${c.label}</th>`).join('')}
                <th style="padding:6px 12px;text-align:center;font-size:9px;font-weight:600;color:#1a56db;text-transform:uppercase;letter-spacing:.3px;border-bottom:1px solid #e0e0e0;">Accuracy</th>
                <th style="padding:6px 12px;text-align:center;font-size:9px;font-weight:600;color:#e65100;text-transform:uppercase;letter-spacing:.3px;border-bottom:1px solid #e0e0e0;">Quality</th>
              </tr>
            </thead>
            <tbody>`;

        const makeRows = (rows) => rows.map((row, ri) => {
          const d     = new Date(row.date + 'T12:00:00');
          const label = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
          const bg    = ri % 2 === 0 ? '#ffffff' : '#f9fafb';
          const cell  = (val, color, extraStyle = '') =>
            `<td style="padding:7px 12px;text-align:center;background:${bg};color:${val > 0 ? color : '#d1d5db'};font-weight:${val > 0 ? 600 : 400};border-bottom:1px solid #f0f0f0;${extraStyle}">${val > 0 ? val : '—'}</td>`;
          return `<tr>
            <td style="padding:7px 12px;font-weight:500;color:#374151;background:${bg};border-bottom:1px solid #f0f0f0;border-right:2px solid #d1d5db;white-space:nowrap;">${label}</td>
            <td style="padding:7px 12px;text-align:center;font-weight:700;font-size:14px;color:#1a1a2e;background:${bg};border-bottom:1px solid #f0f0f0;border-right:2px solid #d1d5db;">${row.total}</td>
            ${cell(row.qaReviews, '#1a56db', hasLogs || hasLQA ? '' : 'border-right:2px solid #d1d5db;')}
            ${hasLogs ? cell(row.logins,  '#e65100', !hasLQA ? 'border-right:2px solid #d1d5db;' : '') : ''}
            ${hasLQA  ? cell(row.loginQA, '#0f766e', 'border-right:2px solid #d1d5db;') : ''}
            ${cell(row.accuracy, '#1a56db')}
            ${cell(row.quality,  '#e65100')}
          </tr>`;
        }).join('');

        const userSummary = `
          <div style="background:#f0f6ff;border:1px solid #bfdbfe;border-radius:10px;padding:16px 20px;margin-bottom:16px;display:flex;align-items:center;gap:14px;">
            <div style="width:40px;height:40px;border-radius:50%;background:#1a56db;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:14px;flex-shrink:0;">${userInitials}</div>
            <div style="flex:1;">
              <div style="font-size:16px;font-weight:700;color:#1a1a2e;">${filterUser}</div>
              <div style="font-size:11px;color:#888;margin-top:2px;">Day-by-day submission breakdown</div>
            </div>
            <div style="display:flex;gap:0;">
              ${[
                { label: 'Total',      val: totalSub,            color: '#1a1a2e' },
                { label: 'QA Reviews', val: totalQAR,            color: '#1a56db' },
                { label: 'Logins',     val: totalLogs + totalLQA, color: '#e65100' },
                { label: 'Quality',    val: totalQual,           color: '#7c3aed' },
              ].map(m => `
                <div style="text-align:center;padding:0 18px;border-left:1px solid #bfdbfe;">
                  <div style="font-size:9px;color:#6b7280;font-weight:700;text-transform:uppercase;letter-spacing:.4px;margin-bottom:4px;">${m.label}</div>
                  <div style="font-size:20px;font-weight:800;color:${m.color};">${m.val}</div>
                </div>`).join('')}
            </div>
          </div>`;

        const FIRST_PAGE_ROWS = 15;
        const REST_ROWS       = 22;
        const chunks = [];
        chunks.push(dailyBreakdown.slice(0, FIRST_PAGE_ROWS));
        for (let i = FIRST_PAGE_ROWS; i < dailyBreakdown.length; i += REST_ROWS) {
          chunks.push(dailyBreakdown.slice(i, i + REST_ROWS));
        }

        for (let ci = 0; ci < chunks.length; ci++) {
          const isFirst = ci === 0;
          const isLast  = ci === chunks.length - 1;
          const container = document.createElement('div');
          container.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:760px;background:#fff;padding:32px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#1a1a2e;box-sizing:border-box;';
          container.innerHTML = `
            ${isFirst ? headerHTML : ''}
            ${isFirst ? userSummary : ''}
            ${tableHeader}${makeRows(chunks[ci])}</tbody></table>
            ${isLast ? footerHTML : ''}`;
          document.body.appendChild(container);
          const canvas = await html2canvas(container, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
          document.body.removeChild(container);
          const imgData = canvas.toDataURL('image/png');
          const imgH    = (canvas.height * pageW) / canvas.width;
          if (ci > 0) pdf.addPage();
          pdf.addImage(imgData, 'PNG', 0, 0, pageW, imgH);
        }

        pdf.save(`QA_Portal_Activity_Report_${filterUser.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.pdf`);

      } else {
        // ── All-users mode ────────────────────────────────────────────
        const pRateCol = (r) => r > 20 ? '#dc2626' : r > 10 ? '#e65100' : '#16a34a';

        const metricsHTML = `
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:24px;">
            ${[
              { label: 'Total Accuracy Deals',  val: totalSub,             color: '#1a56db' },
              { label: 'Total Quality Reviews', val: totalQual,            color: '#7c3aed' },
              { label: 'Combined Total',        val: totalSub + totalQual, color: '#1a56db' },
              { label: 'Active Users',          val: activeCount,          color: '#1a56db' },
            ].map(m => `
              <div style="border:1px solid #e5e7eb;border-radius:8px;padding:16px;background:#f9fafb;text-align:center;">
                <div style="font-size:9px;color:#9ca3af;font-weight:700;letter-spacing:.5px;text-transform:uppercase;margin-bottom:6px;">${m.label}</div>
                <div style="font-size:28px;font-weight:800;color:${m.color};">${m.val}</div>
              </div>`).join('')}
          </div>`;

        const makeUserCard = (r) => {
          const initials = r.uName.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
          const roleBg   = r.u.role === 'admin' ? '#dbeafe' : '#f3f4f6';
          const roleClr  = r.u.role === 'admin' ? '#1a56db' : '#6b7280';
          const stat = (label, val, color) => `
            <div style="text-align:center;padding:0 14px;border-left:1px solid #e5e7eb;">
              <div style="font-size:8px;color:#9ca3af;font-weight:700;text-transform:uppercase;letter-spacing:.4px;margin-bottom:3px;">${label}</div>
              <div style="font-size:17px;font-weight:700;color:${color};">${val}</div>
            </div>`;
          return `
            <div style="background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:13px 18px;margin-bottom:8px;display:flex;align-items:center;gap:12px;">
              <div style="width:36px;height:36px;border-radius:50%;background:#1a56db;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;flex-shrink:0;">${initials}</div>
              <div style="min-width:120px;">
                <div style="font-size:14px;font-weight:600;color:#1a1a2e;">${r.uName}</div>
                <span style="display:inline-block;margin-top:3px;padding:2px 7px;border-radius:4px;font-size:9px;font-weight:700;background:${roleBg};color:${roleClr};">${r.u.role || 'user'}</span>
              </div>
              <div style="display:flex;flex:1;justify-content:flex-end;align-items:center;">
                ${stat('Total',      r.total,                '#1a1a2e')}
                ${stat('QA Reviews', r.qaReviews || 0,       '#1a56db')}
                ${r.logins  > 0 ? stat('Logins',   r.logins,  '#e65100') : ''}
                ${r.loginQA > 0 ? stat('Login QA', r.loginQA, '#0f766e') : ''}
                ${stat('Acc Rate',   `${r.accRate}%`,         pRateCol(r.accRate))}
                ${r.qD > 0 ? stat('Qual Rate', `${r.qRate}%`, pRateCol(r.qRate)) : ''}
                <div style="text-align:center;padding:0 14px;border-left:1px solid #e5e7eb;">
                  <div style="font-size:8px;color:#9ca3af;font-weight:700;text-transform:uppercase;letter-spacing:.4px;margin-bottom:3px;">Last Submission</div>
                  <div style="font-size:11px;font-weight:500;color:#6b7280;">${r.last !== '—' ? r.last : '—'}</div>
                </div>
              </div>
            </div>`;
        };

        const PER_PAGE = 5;
        const chunks = [];
        for (let i = 0; i < allUsersRows.length; i += PER_PAGE) chunks.push(allUsersRows.slice(i, i + PER_PAGE));
        if (chunks.length === 0) chunks.push([]);

        for (let ci = 0; ci < chunks.length; ci++) {
          const isFirst = ci === 0;
          const isLast  = ci === chunks.length - 1;
          const container = document.createElement('div');
          container.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:760px;background:#fff;padding:32px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#1a1a2e;box-sizing:border-box;';
          container.innerHTML = `
            ${isFirst ? headerHTML : ''}
            ${isFirst ? metricsHTML : ''}
            ${chunks[ci].map(makeUserCard).join('')}
            ${isLast ? footerHTML : ''}`;
          document.body.appendChild(container);
          const canvas = await html2canvas(container, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
          document.body.removeChild(container);
          const imgData = canvas.toDataURL('image/png');
          const imgH    = (canvas.height * pageW) / canvas.width;
          if (ci > 0) pdf.addPage();
          pdf.addImage(imgData, 'PNG', 0, 0, pageW, imgH);
        }

        pdf.save(`QA_Portal_Activity_Report_${new Date().toISOString().slice(0, 10)}.pdf`);
      }
    } finally {
      setPdfLoading(false);
    }
  }

  function exportCSV() {
    if (filterUser && dailyBreakdown) {
      const hdr  = ['User', 'Date', 'Total', 'QA Reviews', 'Logins', 'Login QA', 'Accuracy Reviews', 'Quality Reviews'];
      const data = dailyBreakdown.map(r => [filterUser, r.date, r.total, r.qaReviews, r.logins, r.loginQA, r.accuracy, r.quality]);
      downloadCSV([hdr, ...data], `QA_Portal_Activity_Report_${filterUser.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.csv`);
    } else {
      const hdr  = ['User', 'Role', 'Total', 'QA Reviews', 'Logins', 'Login QA', 'Acc Issues', 'Acc Rate', 'Qual Reviews', 'Qual Issues', 'Qual Rate', 'Last Submission'];
      const data = allUsersRows.map(r => [r.uName, r.u.role || 'user', r.total, r.qaReviews, r.logins, r.loginQA, r.accIss, `${r.accRate}%`, r.qD, r.qIss, `${r.qRate}%`, r.last]);
      downloadCSV([hdr, ...data], `QA_Portal_Activity_Report_${new Date().toISOString().slice(0, 10)}.csv`);
    }
  }

  return (
    <div>
      {/* Filters */}
      <div className="card" style={{ marginBottom: '1rem', padding: '1rem' }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div style={{ ...FG, minWidth: 170 }}>
            <label style={{ marginTop: 0 }}>User</label>
            <SearchableDropdown options={userOpts} value={filterUser} onChange={setFilterUser}
              placeholder="All users" allowBlank blankLabel="All users" />
          </div>
          <div style={FG}>
            <label style={{ marginTop: 0 }}>From</label>
            <input type="date" value={from} onChange={e => setFrom(e.target.value)} />
          </div>
          <div style={FG}>
            <label style={{ marginTop: 0 }}>To</label>
            <input type="date" value={to} onChange={e => setTo(e.target.value)} />
          </div>
          <button className="btn btn-sm" onClick={() => { setFilterUser(''); setFrom(''); setTo(''); }}
            style={{ color: 'var(--text4)' }}>× clear</button>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: '.75rem' }}>
          <button className="btn btn-sm" onClick={downloadPDF} disabled={pdfLoading}>
            {pdfLoading ? 'Generating…' : '↧ Download PDF'}
          </button>
          <button className="btn btn-primary btn-sm" onClick={exportCSV}>↧ Export CSV</button>
          <span style={{ fontSize: 12, color: 'var(--text4)', alignSelf: 'center' }}>
            {filterUser
              ? `${dailyBreakdown?.length ?? 0} day${(dailyBreakdown?.length ?? 0) !== 1 ? 's' : ''}`
              : `${allUsersRows.length} user${allUsersRows.length !== 1 ? 's' : ''}`}
          </span>
        </div>
      </div>

      {/* Summary metrics — same logic as User Data tab */}
      <div className="grid4" style={{ marginBottom: '1rem' }}>
        {filterUser ? (
          <>
            <MetricCard label="Total submissions" value={totalSub} />
            <MetricCard label="QA Reviews"        value={totalQAR} />
            <MetricCard label="Logins"            value={totalLogs + totalLQA} />
            <MetricCard label="Quality reviews"   value={totalQual} />
          </>
        ) : (
          <>
            <MetricCard label="Total accuracy deals"  value={totalSub} />
            <MetricCard label="Total quality reviews" value={totalQual} />
            <MetricCard label="Combined total"        value={totalSub + totalQual} />
            <MetricCard label="Active users"          value={activeCount} />
          </>
        )}
      </div>

      {/* Day-by-day breakdown — specific user selected */}
      {filterUser && dailyBreakdown && dailyBreakdown.length > 0 && (() => {
        const hdrBg  = 'var(--bg3)';
        const baseHdr = { background: hdrBg, padding: '0 12px', whiteSpace: 'nowrap' };
        const baseTd  = { padding: '8px 12px', borderBottom: '1px solid var(--border4)' };
        const grpTh = (color, sep) => ({
          ...baseHdr, height: 30, fontSize: 10, fontWeight: 700, textTransform: 'uppercase',
          letterSpacing: '.6px', color, textAlign: 'center',
          borderBottom: `2px solid ${color}`, ...(sep ? { borderRight: vSep } : {}),
        });
        const colTh = (color, sep) => ({
          ...baseHdr, height: 32, fontSize: 11, fontWeight: 600, textTransform: 'uppercase',
          letterSpacing: '.3px', color, textAlign: 'center',
          borderBottom: '1px solid var(--border)', ...(sep ? { borderRight: vSep } : {}),
        });
        return (
          <div className="card" style={{ padding: 0 }}>
            <div style={{ padding: '.75rem 1rem', borderBottom: '1px solid var(--border3)', display: 'flex', alignItems: 'center', gap: 10 }}>
              <div className="av" style={{ width: 28, height: 28, fontSize: 11 }}>
                {filterUser.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()}
              </div>
              <span style={{ fontWeight: 600, fontSize: 14, color: 'var(--text1)' }}>{filterUser}</span>
              <span style={{ fontSize: 12, color: 'var(--text4)' }}>· Day-by-day breakdown</span>
            </div>
            <div className="table-wrap">
              <table style={{ borderCollapse: 'collapse', fontSize: 13, width: '100%' }}>
                <thead>
                  <tr>
                    <th rowSpan={2} style={{ ...colTh('var(--text3)', true), textAlign: 'left', verticalAlign: 'middle' }}>Date</th>
                    <th rowSpan={2} style={{ ...colTh('var(--text3)', true), verticalAlign: 'middle' }}>Total</th>
                    <th colSpan={subCols.length} style={grpTh('var(--col-blue)', true)}>Submission type</th>
                    <th colSpan={revCols.length} style={grpTh('var(--col-violet)', false)}>Review type</th>
                  </tr>
                  <tr>
                    {subCols.map((c, i) => <th key={c.key} style={colTh(c.color, i === subCols.length - 1)}>{c.label}</th>)}
                    {revCols.map(c => <th key={c.key} style={colTh(c.color, false)}>{c.label}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {dailyBreakdown.map((row, ri) => {
                    const d     = new Date(row.date + 'T12:00:00');
                    const label = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
                    const rowBg = ri % 2 === 0 ? 'var(--bg2)' : 'var(--bg3)';
                    const cell  = (val, color, sep = false) => (
                      <td style={{ ...baseTd, textAlign: 'center', background: rowBg,
                        color: val > 0 ? color : 'var(--text5)', fontWeight: val > 0 ? 600 : 400,
                        ...(sep ? { borderRight: vSep } : {}) }}>
                        {val > 0 ? val : '—'}
                      </td>
                    );
                    return (
                      <tr key={row.date}>
                        <td style={{ ...baseTd, fontWeight: 500, color: 'var(--text2)', background: rowBg, borderRight: vSep }}>{label}</td>
                        <td style={{ ...baseTd, textAlign: 'center', fontWeight: 700, fontSize: 14, color: 'var(--text1)', background: rowBg, borderRight: vSep }}>{row.total}</td>
                        {subCols.map((c, ci) => cell(row[c.key], c.color, ci === subCols.length - 1))}
                        {revCols.map(c => cell(row[c.key], c.color, false))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {filterUser && (!dailyBreakdown || dailyBreakdown.length === 0) && (
        <div className="card"><div className="empty">No submissions for {filterUser} in the selected range.</div></div>
      )}

      {/* All-users summary table */}
      {!filterUser && (
        <div className="card" style={{ padding: 0 }}>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>User</th><th>Role</th><th>Total</th>
                  <th>QA Reviews</th><th>Logins</th><th>Login QA</th>
                  <th>Acc issues</th><th>Acc rate</th>
                  <th>Qual reviews</th><th>Qual issues</th><th>Qual rate</th>
                  <th>Last submission</th>
                </tr>
              </thead>
              <tbody>
                {allUsersRows.length === 0 ? (
                  <tr><td colSpan={12} className="empty">No data for the selected range.</td></tr>
                ) : allUsersRows.map((r, i) => (
                  <tr key={i}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div className="av">{ini(r.uName)}</div>
                        {r.uName}
                      </div>
                    </td>
                    <td><span className={`badge ${r.u.role === 'admin' ? 'b-blue' : 'b-gray'}`}>{r.u.role || 'user'}</span></td>
                    <td><strong>{r.total}</strong></td>
                    <td style={{ color: 'var(--col-blue)', fontWeight: 600 }}>{r.qaReviews || '—'}</td>
                    <td style={{ color: r.logins  > 0 ? 'var(--col-orange)' : 'var(--text5)' }}>{r.logins  || '—'}</td>
                    <td style={{ color: r.loginQA > 0 ? 'var(--col-teal)'   : 'var(--text5)' }}>{r.loginQA || '—'}</td>
                    <td>{r.accIss}</td>
                    <td style={{ fontWeight: 600, color: rateColor(r.accRate) }}>{r.accRate}%</td>
                    <td>{r.qD || '—'}</td>
                    <td>{r.qIss || '—'}</td>
                    <td style={{ fontWeight: 600, color: rateColor(r.qRate) }}>{r.qRate > 0 ? `${r.qRate}%` : '—'}</td>
                    <td style={{ fontSize: 12, color: 'var(--text3)' }}>{r.last !== '—' ? fmtD(r.last) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════
// TAB — Reviewer KPIs Report (export only)
// ═══════════════════════════════════════════════════════
const MIN_DEALS = 10;

function ReviewerKPIsReport() {
  const { S }       = useData();
  const { isAdmin } = useAuth();
  const [from, setFrom] = useState('');
  const [to,   setTo]   = useState('');

  if (!isAdmin()) return <div className="empty" style={{ padding: '2rem' }}>Admin access required.</div>;

  // Filter by createdAt (when the reviewer submitted the deal)
  const filtered = useMemo(() => S.deals.filter(d => {
    const dt = String(d.createdAt || '').slice(0, 10);
    if (from && dt < from) return false;
    if (to   && dt > to)   return false;
    return true;
  }), [S.deals, from, to]);

  const rows = useMemo(() => {
    const totalAnalysts = S.analysts.length;
    const map = {};
    filtered.forEach(d => {
      const rev = d.submittedBy || '(unknown)';
      if (!map[rev]) map[rev] = { analysts: new Set(), total: 0 };
      map[rev].analysts.add(d.analyst || '(unknown)');
      map[rev].total++;
    });
    return Object.entries(map).map(([name, r]) => {
      const uniqueCount  = r.analysts.size;
      const contribution = totalAnalysts ? Math.round(uniqueCount / totalAnalysts * 100) : 0;
      const avgDeals     = uniqueCount ? Math.round(r.total / uniqueCount) : 0;
      const onTrack      = avgDeals >= MIN_DEALS;
      return { name, totalDeals: r.total, uniqueCount, contribution, avgDeals, onTrack };
    }).sort((a, b) => b.totalDeals - a.totalDeals);
  }, [S.analysts, filtered]);

  function exportCSV() {
    const hdr  = ['Reviewer', 'Total Deals', 'Analysts Covered', 'Dept Coverage %', 'Avg Deals / Analyst', 'On Track'];
    const data = rows.map(r => [r.name, r.totalDeals, r.uniqueCount, `${r.contribution}%`, r.avgDeals, r.onTrack ? 'Yes' : 'No']);
    downloadCSV([hdr, ...data], `QA_Portal_Reviewer_KPIs_${new Date().toISOString().slice(0, 10)}.csv`);
  }

  return (
    <div>
      <div className="card" style={{ marginBottom: '1rem', padding: '1rem' }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text3)', marginBottom: '.75rem' }}>
          Filter by submission date (when the reviewer uploaded the deal)
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div style={FG}>
            <label style={{ marginTop: 0 }}>From</label>
            <input type="date" value={from} onChange={e => setFrom(e.target.value)} />
          </div>
          <div style={FG}>
            <label style={{ marginTop: 0 }}>To</label>
            <input type="date" value={to} onChange={e => setTo(e.target.value)} />
          </div>
          <button className="btn btn-sm" onClick={() => { setFrom(''); setTo(''); }}
            style={{ color: 'var(--text4)' }}>× clear</button>
          <span style={{ fontSize: 12, color: 'var(--text4)', alignSelf: 'center' }}>
            {filtered.length} deal{filtered.length !== 1 ? 's' : ''}
          </span>
        </div>
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '.75rem 1rem', borderBottom: '1px solid var(--border3)' }}>
          <button className="btn btn-primary btn-sm" onClick={exportCSV}>↧ Export CSV</button>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Reviewer</th>
                <th>Total deals</th>
                <th>Analysts covered</th>
                <th>Dept coverage</th>
                <th>Avg deals / analyst</th>
                <th>On track</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={6} className="empty">No data for the selected range.</td></tr>
              ) : rows.map((r, i) => (
                <tr key={i}>
                  <td style={{ fontWeight: 500 }}>{r.name}</td>
                  <td>{r.totalDeals}</td>
                  <td>{r.uniqueCount}</td>
                  <td>{r.contribution}%</td>
                  <td>{r.avgDeals}</td>
                  <td>
                    <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 8px', borderRadius: 999,
                      background: r.onTrack ? '#d1fae5' : '#fee2e2',
                      color: r.onTrack ? '#065f46' : '#7f1d1d' }}>
                      {r.onTrack ? '✓ On track' : '✗ Below min'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════
// TAB — Analyst KPIs Report (export only)
// ═══════════════════════════════════════════════════════
const CRITICAL_KW     = ['financial accuracy', 'breakdown', 'deal structure'];
const COMPLETENESS_KW = ['data completeness'];
const TREND_KEY_R     = 'qa_analyst_trends';

function loadTrendsR() {
  try { return JSON.parse(localStorage.getItem(TREND_KEY_R) || '{}'); }
  catch { return {}; }
}

const TREND_LABEL_MAP = {
  improving:      'Improving',
  stable:         'Stable (±7%)',
  no_improvement: 'No improvement (4+ weeks)',
};

function AnalystKPIsReport() {
  const { S }       = useData();
  const { isAdmin } = useAuth();
  const [from, setFrom] = useState('');
  const [to,   setTo]   = useState('');

  if (!isAdmin()) return <div className="empty" style={{ padding: '2rem' }}>Admin access required.</div>;

  const filtered = useMemo(() => S.deals.filter(d => {
    const dt = String(d.createdAt || '').slice(0, 10);
    if (from && dt < from) return false;
    if (to   && dt > to)   return false;
    return true;
  }), [S.deals, from, to]);

  const rows = useMemo(() => {
    const trends = loadTrendsR();
    return S.analysts.map(a => {
      const deals = filtered.filter(d => d.analyst === a.name);
      const total = deals.length;
      if (total === 0) return null;
      const withError    = deals.filter(d => d.accStatus === 'Issue Found' || d.qualStatus === 'Issue Found').length;
      const issueRate    = Math.round(withError / total * 100);
      const highImpact   = deals.filter(d => d.accImpact === 'High' || d.qualImpact === 'High').length;
      const critical     = deals.filter(d =>
        CRITICAL_KW.some(k => d.accIssueType?.toLowerCase().includes(k) || d.qualIssueType?.toLowerCase().includes(k))
      ).length;
      const completeness = deals.filter(d =>
        COMPLETENESS_KW.some(k => d.accIssueType?.toLowerCase().includes(k) || d.qualIssueType?.toLowerCase().includes(k))
      ).length;
      const rateOk = issueRate <= 20;
      const hiOk   = highImpact <= 2;
      const critOk = critical <= 3;
      const trend  = TREND_LABEL_MAP[trends[a.name]] || '—';
      return { name: a.name, total, withError, issueRate, highImpact, critical, completeness, rateOk, hiOk, critOk, trend };
    }).filter(Boolean).sort((a, b) => b.issueRate - a.issueRate);
  }, [S.analysts, filtered]);

  function exportCSV() {
    const hdr  = ['Analyst','Total Deals','Issues','Issue Rate','High Impact','Critical Issues','Data Completeness','Trend'];
    const data = rows.map(r => [r.name, r.total, r.withError, `${r.issueRate}%`, r.highImpact, r.critical, r.completeness, r.trend]);
    downloadCSV([hdr, ...data], `QA_Portal_Analyst_KPIs_${new Date().toISOString().slice(0, 10)}.csv`);
  }

  function statusChip(ok) {
    return (
      <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 8px', borderRadius: 999,
        background: ok ? '#d1fae5' : '#fee2e2', color: ok ? '#065f46' : '#7f1d1d' }}>
        {ok ? '✓' : '✗'}
      </span>
    );
  }

  return (
    <div>
      <div className="card" style={{ marginBottom: '1rem', padding: '1rem' }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text3)', marginBottom: '.75rem' }}>
          Filter by submission date (when the reviewer uploaded the deal)
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div style={FG}>
            <label style={{ marginTop: 0 }}>From</label>
            <input type="date" value={from} onChange={e => setFrom(e.target.value)} />
          </div>
          <div style={FG}>
            <label style={{ marginTop: 0 }}>To</label>
            <input type="date" value={to} onChange={e => setTo(e.target.value)} />
          </div>
          <button className="btn btn-sm" onClick={() => { setFrom(''); setTo(''); }}
            style={{ color: 'var(--text4)' }}>× clear</button>
          <span style={{ fontSize: 12, color: 'var(--text4)', alignSelf: 'center' }}>
            {filtered.length} deal{filtered.length !== 1 ? 's' : ''}
          </span>
        </div>
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '.75rem 1rem', borderBottom: '1px solid var(--border3)' }}>
          <button className="btn btn-primary btn-sm" onClick={exportCSV}>↧ Export CSV</button>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Analyst</th>
                <th>Total deals</th>
                <th>Issue rate</th>
                <th>High impact</th>
                <th>Critical issues</th>
                <th>Data completeness</th>
                <th>Trend</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={7} className="empty">No data for the selected range.</td></tr>
              ) : rows.map((r, i) => (
                <tr key={i}>
                  <td style={{ fontWeight: 500 }}>{r.name}</td>
                  <td>{r.total}</td>
                  <td>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {statusChip(r.rateOk)}
                      <span style={{ fontWeight: 600, color: r.rateOk ? '#2e7d32' : '#c0392b' }}>{r.issueRate}%</span>
                    </span>
                  </td>
                  <td><span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>{statusChip(r.hiOk)}{r.highImpact}</span></td>
                  <td><span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>{statusChip(r.critOk)}{r.critical}</span></td>
                  <td>{r.completeness}</td>
                  <td style={{ fontSize: 12, color: 'var(--text3)' }}>{r.trend}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════
// TAB — Progress Report (reads config saved by Progress tab)
// ═══════════════════════════════════════════════════════
const PROGRESS_STORAGE_KEY = 'qa_progress_config';

function loadProgressConfig() {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return null;
    const { dash, slots } = JSON.parse(raw);
    if (!Array.isArray(slots)) return null;
    return { dash: dash || 'both', slots };
  } catch { return null; }
}

function calcProgressPeriod(deals, analyst, from, to, dash) {
  const all = deals.filter(d => {
    if (analyst && d.analyst !== analyst) return false;
    if (from && String(d.date).slice(0, 10) < from) return false;
    if (to   && String(d.date).slice(0, 10) > to)   return false;
    return true;
  });
  const iss = all.filter(d => {
    if (dash === 'accuracy') return d.accStatus  === 'Issue Found';
    if (dash === 'quality')  return d.qualStatus === 'Issue Found';
    return d.accStatus === 'Issue Found' || d.qualStatus === 'Issue Found';
  });
  const rate    = all.length ? Math.round(iss.length / all.length * 100) : null;
  const highImp = all.filter(d =>
    (dash !== 'quality'  && d.accImpact  === 'High') ||
    (dash !== 'accuracy' && d.qualImpact === 'High')
  ).length;
  const highRate = all.length ? Math.round(highImp / all.length * 100) : null;
  return { total: all.length, issues: iss.length, rate, highImp, highRate };
}

function ProgressReport() {
  const { S } = useData();
  const [config, setConfig] = useState(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [sortBy, setSortBy] = useState('rate'); // 'rate' = issue rate asc (default) · 'highRate' = high impact rate desc

  useEffect(() => { setConfig(loadProgressConfig()); }, []);

  // Build rows with full N-period support
  const rows = useMemo(() => {
    if (!config) return [];
    return config.slots
      .filter(sl => sl.analyst)
      .map(sl => {
        // Use full periods array if saved; fallback to af/bf for old configs
        const periodDefs = sl.periods?.length
          ? sl.periods.map(p => ({ from: p.from || '', to: p.to || '' }))
          : [{ from: sl.af || '', to: sl.at || '' }, { from: sl.bf || '', to: sl.bt || '' }];

        const periods = periodDefs.map((p, i) => ({
          label: String.fromCharCode(65 + i),
          from: p.from,
          to: p.to,
          data: calcProgressPeriod(S.deals, sl.analyst, p.from, p.to, config.dash),
        }));

        if (periods.every(p => p.data.total === 0)) return null;

        // Diff between each consecutive pair
        const diffs = periods.slice(1).map((p, i) => {
          const prev = periods[i];
          return {
            fromLabel: prev.label,
            toLabel:   p.label,
            rate:     (prev.data.rate     !== null && p.data.rate     !== null) ? prev.data.rate     - p.data.rate     : null,
            highRate: (prev.data.highRate !== null && p.data.highRate !== null) ? prev.data.highRate - p.data.highRate : null,
          };
        });

        return { analyst: sl.analyst, periods, diffs };
      })
      .filter(Boolean)
      .sort((a, b) => sortBy === 'highRate'
        ? (b.periods[0]?.data.highRate ?? 0) - (a.periods[0]?.data.highRate ?? 0)
        : (a.periods[0]?.data.rate ?? 0) - (b.periods[0]?.data.rate ?? 0));
  }, [config, S.deals, sortBy]);

  const maxPeriods = rows.reduce((m, r) => Math.max(m, r.periods.length), 0);

  function diffLabel(diff) {
    if (diff === null) return { text: '—', color: 'var(--text4)' };
    if (diff === 0)    return { text: 'No change', color: 'var(--text4)' };
    if (diff > 0)      return { text: `↓ ${diff}% fewer issues`, color: '#2e7d32' };
    return               { text: `↑ ${Math.abs(diff)}% more issues`, color: '#c0392b' };
  }

  function highDiffLabel(diff) {
    if (diff === null) return { text: '—', color: 'var(--text4)' };
    if (diff === 0)    return { text: 'No change', color: 'var(--text4)' };
    if (diff > 0)      return { text: `↓ ${diff}% fewer high impact`, color: '#2e7d32' };
    return               { text: `↑ ${Math.abs(diff)}% more high impact`, color: '#c0392b' };
  }

  function pRateCol(r) {
    if (r === null) return '#888';
    return r > 20 ? '#c0392b' : r > 10 ? '#e65100' : '#2e7d32';
  }

  async function downloadPDF() {
    setPdfLoading(true);
    try {
      const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([
        import('jspdf'),
        import('html2canvas'),
      ]);

      const dashLabel  = config.dash === 'accuracy' ? 'Accuracy' : config.dash === 'quality' ? 'Quality' : 'Both';
      const today      = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
      const numPeriods = maxPeriods || 2;
      const isCompact  = numPeriods > 2;

      // Responsive font sizes: shrink as more periods are added
      const rateFontSize  = numPeriods >= 4 ? 17 : numPeriods === 3 ? 20 : 26;
      const hRateFontSize = numPeriods >= 4 ? 13 : numPeriods === 3 ? 15 : 18;
      const labelSize     = numPeriods >= 4 ? 8  : 9;
      const rangeSize     = numPeriods >= 4 ? 9  : 11;
      const detailSize    = numPeriods >= 4 ? 9  : 11;
      const blockPad      = isCompact ? '11px 12px' : '16px';

      // Distinct accent colors per period
      const accentColors = ['#1a56db', '#7c3aed', '#0f766e', '#c0392b', '#d97706', '#0369a1'];

      const periodBlock = (p, label, range, pIndex) => {
        const accent = accentColors[pIndex % accentColors.length];
        return `
          <div style="flex:1;border:1px solid #e0e0e0;border-radius:8px;padding:${blockPad};background:#fafafa;min-width:0;overflow:hidden;">
            <div style="font-size:${labelSize}px;color:${accent};font-weight:700;letter-spacing:.5px;text-transform:uppercase;margin-bottom:2px;">Period ${label}</div>
            <div style="font-size:${rangeSize}px;color:#888;margin-bottom:${isCompact ? '7px' : '10px'};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${range}</div>
            <div style="display:flex;align-items:baseline;gap:5px;margin-bottom:4px;">
              <span style="font-size:${rateFontSize}px;font-weight:700;color:${pRateCol(p.rate)};">${p.rate !== null ? p.rate + '%' : '—'}</span>
              <span style="font-size:9px;color:#888;">issue rate</span>
            </div>
            <div style="display:flex;align-items:baseline;gap:5px;margin-bottom:${isCompact ? '7px' : '10px'};">
              <span style="font-size:${hRateFontSize}px;font-weight:600;color:${pRateCol(p.highRate)};">${p.highRate !== null ? p.highRate + '%' : '—'}</span>
              <span style="font-size:9px;color:#888;">high impact</span>
            </div>
            <div style="font-size:${detailSize}px;color:#aaa;border-top:1px solid #ececec;padding-top:6px;white-space:nowrap;">
              ${p.total}&nbsp;reviews &middot; ${p.issues}&nbsp;issues &middot; ${p.highImp}&nbsp;high
            </div>
          </div>`;
      };

      const diffBadge = (d) => {
        const rText  = d.rate     === null ? '—' : d.rate     === 0 ? 'No change' : d.rate     > 0 ? `↓ ${d.rate}% fewer issues`      : `↑ ${Math.abs(d.rate)}% more issues`;
        const rColor = d.rate     === null || d.rate     === 0 ? '#888' : d.rate     > 0 ? '#2e7d32' : '#c0392b';
        const hText  = d.highRate === null ? '—' : d.highRate === 0 ? 'No change' : d.highRate > 0 ? `↓ ${d.highRate}% fewer hi-impact` : `↑ ${Math.abs(d.highRate)}% more hi-impact`;
        const hColor = d.highRate === null || d.highRate === 0 ? '#888' : d.highRate > 0 ? '#2e7d32' : '#c0392b';
        return `
          <div style="display:inline-flex;align-items:center;gap:10px;background:#f8f9fa;border:1px solid #e5e7eb;border-radius:6px;padding:5px 11px;margin-right:8px;margin-bottom:6px;">
            <span style="font-size:9px;color:#9ca3af;font-weight:700;letter-spacing:.3px;">${d.fromLabel}→${d.toLabel}</span>
            <span style="font-size:11px;font-weight:600;color:${rColor};">${rText}</span>
            <span style="font-size:10px;color:#d1d5db;">|</span>
            <span style="font-size:11px;font-weight:600;color:${hColor};">${hText}</span>
          </div>`;
      };

      const makeCard = (r) => {
        const initials = r.analyst.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
        const blocks   = r.periods.map((p, i) => {
          const range = (p.from || p.to) ? `${p.from || '…'} → ${p.to || 'present'}` : 'All time';
          return periodBlock(p.data, p.label, range, i);
        }).join('');
        const badges = r.diffs.map(diffBadge).join('');
        return `
          <div style="background:#fff;border:1px solid #e0e0e0;border-radius:10px;padding:${isCompact ? '16px' : '20px'};margin-bottom:16px;">
            <div style="display:flex;align-items:center;gap:12px;margin-bottom:${isCompact ? '12px' : '16px'};">
              <div style="width:36px;height:36px;border-radius:50%;background:#1a56db;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;flex-shrink:0;">${initials}</div>
              <div style="font-size:15px;font-weight:700;color:#1a1a2e;">${r.analyst}</div>
              <span style="font-size:11px;color:#9ca3af;margin-left:2px;">${r.periods.length} period${r.periods.length !== 1 ? 's' : ''}</span>
            </div>
            <div style="display:flex;gap:10px;margin-bottom:${r.diffs.length ? '10px' : '0'};">
              ${blocks}
            </div>
            ${r.diffs.length ? `<div style="display:flex;flex-wrap:wrap;">${badges}</div>` : ''}
          </div>`;
      };

      const headerHTML = `
        <div style="border-bottom:3px solid #1a56db;padding-bottom:20px;margin-bottom:28px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;">
            <div>
              <div style="font-size:11px;color:#1a56db;font-weight:700;letter-spacing:1px;text-transform:uppercase;margin-bottom:4px;">QA Portal</div>
              <div style="font-size:24px;font-weight:800;color:#1a1a2e;">Progress &amp; Improvement Report</div>
              <div style="font-size:13px;color:#888;margin-top:6px;">
                Type: <strong style="color:#1a1a2e;">${dashLabel}</strong>
                &nbsp;&middot;&nbsp; ${rows.length} analyst${rows.length !== 1 ? 's' : ''}
                &nbsp;&middot;&nbsp; ${numPeriods} period${numPeriods !== 1 ? 's' : ''}
              </div>
            </div>
            <div style="text-align:right;">
              <div style="font-size:11px;color:#aaa;text-transform:uppercase;letter-spacing:.5px;">Generated</div>
              <div style="font-size:13px;font-weight:600;color:#1a1a2e;">${today}</div>
            </div>
          </div>
        </div>`;

      const footerHTML = `
        <div style="margin-top:32px;padding-top:16px;border-top:1px solid #ececec;font-size:11px;color:#ccc;text-align:center;">
          QA Portal &nbsp;&middot;&nbsp; Progress &amp; Improvement Report &nbsp;&middot;&nbsp; Generated ${today}
        </div>`;

      // Fewer analysts per page when many periods (cards are taller)
      const PER_PAGE = numPeriods <= 2 ? 3 : numPeriods === 3 ? 2 : 1;
      const chunks   = [];
      for (let i = 0; i < rows.length; i += PER_PAGE) chunks.push(rows.slice(i, i + PER_PAGE));

      const pdf   = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW = pdf.internal.pageSize.getWidth();

      for (let i = 0; i < chunks.length; i++) {
        const isFirst = i === 0;
        const isLast  = i === chunks.length - 1;
        const container = document.createElement('div');
        container.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:760px;background:#fff;padding:32px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#1a1a2e;box-sizing:border-box;';
        container.innerHTML = `
          ${isFirst ? headerHTML : ''}
          ${chunks[i].map(makeCard).join('')}
          ${isLast ? footerHTML : ''}`;
        document.body.appendChild(container);
        const canvas  = await html2canvas(container, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
        document.body.removeChild(container);
        const imgData = canvas.toDataURL('image/png');
        const imgH    = (canvas.height * pageW) / canvas.width;
        if (i > 0) pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, 0, pageW, imgH);
      }

      pdf.save(`QA_Portal_Progress_Report_${new Date().toISOString().slice(0, 10)}.pdf`);
    } finally {
      setPdfLoading(false);
    }
  }

  function exportCSV() {
    const periodCols = Array.from({ length: maxPeriods }, (_, i) => {
      const lbl = String.fromCharCode(65 + i);
      return [`Period ${lbl} from`, `Period ${lbl} to`, `Period ${lbl} Reviews`, `Period ${lbl} Issues`, `Period ${lbl} Rate`, `Period ${lbl} High Impact Rate`];
    }).flat();
    const diffCols = Array.from({ length: maxPeriods - 1 }, (_, i) => {
      const f = String.fromCharCode(65 + i), t = String.fromCharCode(66 + i);
      return [`${f}→${t} Change`, `${f}→${t} High Impact Change`];
    }).flat();

    const hdr  = ['Analyst', 'Type', ...periodCols, ...diffCols];
    const data = rows.map(r => {
      const pData = Array.from({ length: maxPeriods }, (_, i) => {
        const p = r.periods[i];
        if (!p) return ['—', '—', '—', '—', '—', '—'];
        return [p.from || '—', p.to || '—', p.data.total, p.data.issues,
                p.data.rate !== null ? `${p.data.rate}%` : '—',
                p.data.highRate !== null ? `${p.data.highRate}%` : '—'];
      }).flat();
      const dData = Array.from({ length: maxPeriods - 1 }, (_, i) => {
        const d = r.diffs[i];
        if (!d) return ['—', '—'];
        const rTxt = d.rate === null ? '—' : d.rate === 0 ? 'No change' : d.rate > 0 ? `↓ ${d.rate}% fewer issues` : `↑ ${Math.abs(d.rate)}% more issues`;
        const hTxt = d.highRate === null ? '—' : d.highRate === 0 ? 'No change' : d.highRate > 0 ? `↓ ${d.highRate}% fewer high impact` : `↑ ${Math.abs(d.highRate)}% more high impact`;
        return [rTxt, hTxt];
      }).flat();
      return [r.analyst, config?.dash || 'both', ...pData, ...dData];
    });
    downloadCSV([hdr, ...data], `QA_Portal_Progress_Report_${new Date().toISOString().slice(0, 10)}.csv`);
  }

  if (!config || config.slots.filter(s => s.analyst).length === 0) {
    return (
      <div className="card" style={{ padding: '2rem', textAlign: 'center' }}>
        <div style={{ fontSize: 14, color: 'var(--text3)', marginBottom: '.5rem' }}>No data configured in the Progress tab.</div>
        <div style={{ fontSize: 13, color: 'var(--text4)' }}>
          Go to <strong>Progress</strong> in the menu, add analysts with their date ranges, then come back here to see the report.
        </div>
      </div>
    );
  }

  const dashLabel = config.dash === 'accuracy' ? 'Accuracy' : config.dash === 'quality' ? 'Quality' : 'Both';

  return (
    <div>
      <div className="card" style={{ marginBottom: '1rem', padding: '.75rem 1rem', display: 'flex', alignItems: 'center', gap: 12 }}>
        <span style={{ fontSize: 12, color: 'var(--text4)' }}>
          Data from <strong>Progress tab</strong> · Type: <strong>{dashLabel}</strong> · {rows.length} analyst{rows.length !== 1 ? 's' : ''} · {maxPeriods} period{maxPeriods !== 1 ? 's' : ''}
        </span>
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 8, padding: '.75rem 1rem', borderBottom: '1px solid var(--border3)' }}>
          <span style={{ fontSize: 12, color: 'var(--text4)', marginRight: 4 }}>Sort by</span>
          <select value={sortBy} onChange={e => setSortBy(e.target.value)} style={{ fontSize: 12, padding: '4px 8px', width: 'auto' }}>
            <option value="rate">Issue rate (lowest first)</option>
            <option value="highRate">High impact rate (highest first)</option>
          </select>
          <button className="btn btn-sm" onClick={downloadPDF} disabled={pdfLoading}>
            {pdfLoading ? 'Generating…' : '↧ Download PDF'}
          </button>
          <button className="btn btn-primary btn-sm" onClick={exportCSV}>↧ Export CSV</button>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Analyst</th>
                {Array.from({ length: maxPeriods }, (_, i) => {
                  const lbl = String.fromCharCode(65 + i);
                  return [
                    <th key={`${lbl}-range`} style={{ whiteSpace: 'nowrap' }}>Period {lbl}</th>,
                    <th key={`${lbl}-rev`}>Reviews</th>,
                    <th key={`${lbl}-iss`}>Issues</th>,
                    <th key={`${lbl}-rate`}>Rate</th>,
                    <th key={`${lbl}-hi`}>High impact</th>,
                  ];
                })}
                {Array.from({ length: maxPeriods - 1 }, (_, i) => {
                  const f = String.fromCharCode(65 + i), t = String.fromCharCode(66 + i);
                  return [
                    <th key={`diff-${f}${t}`}>{f}→{t} change</th>,
                    <th key={`hdiff-${f}${t}`}>{f}→{t} hi-impact</th>,
                  ];
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, ri) => (
                <tr key={ri}>
                  <td style={{ fontWeight: 500, whiteSpace: 'nowrap' }}>{r.analyst}</td>
                  {Array.from({ length: maxPeriods }, (_, i) => {
                    const p = r.periods[i];
                    if (!p) return [
                      <td key={`${ri}-${i}-range`} style={{ color: 'var(--text5)', fontSize: 11 }}>—</td>,
                      <td key={`${ri}-${i}-rev`}>—</td>,
                      <td key={`${ri}-${i}-iss`}>—</td>,
                      <td key={`${ri}-${i}-rate`}>—</td>,
                      <td key={`${ri}-${i}-hi`}>—</td>,
                    ];
                    const range = (p.from || p.to) ? `${p.from || '…'} → ${p.to || 'now'}` : 'All time';
                    return [
                      <td key={`${ri}-${i}-range`} style={{ fontSize: 11, color: 'var(--text4)', whiteSpace: 'nowrap' }}>{range}</td>,
                      <td key={`${ri}-${i}-rev`}>{p.data.total || '—'}</td>,
                      <td key={`${ri}-${i}-iss`}>{p.data.issues}</td>,
                      <td key={`${ri}-${i}-rate`} style={{ fontWeight: 600, color: p.data.rate !== null ? rateColor(p.data.rate) : 'var(--text4)' }}>
                        {p.data.rate !== null ? `${p.data.rate}%` : '—'}
                      </td>,
                      <td key={`${ri}-${i}-hi`} style={{ fontWeight: 600, color: p.data.highRate > 10 ? '#c0392b' : 'var(--text4)' }}>
                        {p.data.highRate !== null ? `${p.data.highRate}%` : '—'}
                      </td>,
                    ];
                  })}
                  {r.diffs.map((d, di) => {
                    const dl  = diffLabel(d.rate);
                    const hdl = highDiffLabel(d.highRate);
                    return [
                      <td key={`${ri}-diff-${di}`} style={{ fontWeight: 600, color: dl.color, whiteSpace: 'nowrap' }}>{dl.text}</td>,
                      <td key={`${ri}-hdiff-${di}`} style={{ fontWeight: 600, color: hdl.color, whiteSpace: 'nowrap' }}>{hdl.text}</td>,
                    ];
                  })}
                  {/* Pad missing diffs if this analyst has fewer periods */}
                  {Array.from({ length: (maxPeriods - 1) - r.diffs.length }, (_, i) => [
                    <td key={`${ri}-dpad-${i}`}>—</td>,
                    <td key={`${ri}-hdpad-${i}`}>—</td>,
                  ])}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════
// MAIN Reports component
// ═══════════════════════════════════════════════════════
export default function Reports() {
  const { isAdmin } = useAuth();
  const [tab, setTab] = useState('dashboard');

  const tabs = [
    { id: 'dashboard', label: 'Dashboard report' },
    { id: 'team',      label: 'Team report',     adminOnly: true },
    { id: 'activity',  label: 'Activity report', adminOnly: true },
    { id: 'progress',  label: 'Progress report' },
    { id: 'reviewer',  label: 'Reviewer KPIs',  adminOnly: true },
    { id: 'analysts',  label: 'Analyst KPIs',   adminOnly: true },
  ];

  return (
    <div>
      <div className="sh"><div className="stitle">Reports</div></div>

      <div className="tabs">
        {tabs.filter(t => !t.adminOnly || isAdmin()).map(t => (
          <button
            key={t.id}
            className={`tab${tab === t.id ? ' active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'dashboard' && <DashboardReport />}
      {tab === 'team'      && <TeamReport />}
      {tab === 'activity'  && <ActivityReport />}
      {tab === 'progress'  && <ProgressReport />}
      {tab === 'reviewer'  && <ReviewerKPIsReport />}
      {tab === 'analysts'  && <AnalystKPIsReport />}
    </div>
  );
}
