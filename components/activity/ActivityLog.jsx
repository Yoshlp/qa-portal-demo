'use client';
import { useState, useMemo } from 'react';
import { useData } from '../../hooks/useData';
import { useAuth } from '../../hooks/useAuth';
import { api } from '../../lib/api';
import { verifyMasterPassword } from '../../lib/demoStore';
import { ini, fmtD } from '../../lib/constants';
import { getActivityLog, clearLog } from '../../lib/activity';
import MetricCard from '../ui/MetricCard';
import SearchableDropdown from '../ui/SearchableDropdown';
import { toast } from '../ui/Toast';
import Modal from '../ui/Modal';

// ── Activity Log Tab ──────────────────────────────────
function ActivityLogTab() {
  const [entries, setEntries] = useState(() => getActivityLog());

  function handleClear() {
    if (!confirm('Clear all activity log entries?')) return;
    clearLog();
    setEntries([]);
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '.75rem' }}>
        <button className="btn btn-sm" onClick={handleClear} style={{ color: 'var(--text4)' }}>
          Clear log
        </button>
      </div>
      <div className="card">
        {entries.length === 0 ? (
          <div className="empty">No activity recorded yet.</div>
        ) : (
          <div id="act-list">
            {entries.map((e, i) => {
              const t  = new Date(e.time);
              const ts = t.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) +
                         ' ' + t.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
              return (
                <div key={i} className="act-item">
                  <div className={`act-dot ${e.type}`} />
                  <div style={{ flex: 1 }}>
                    <div style={{ color: 'var(--text1)' }}>{e.msg}</div>
                    <div style={{ fontSize: 11, color: 'var(--text4)', marginTop: 2 }}>
                      {ts}{e.user ? ` · ${e.user}` : ''}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ── User Data Tab ─────────────────────────────────────
function UserDataTab() {
  const { S } = useData();
  const [filterUser, setFilterUser] = useState('');
  const [from, setFrom]             = useState('');
  const [to, setTo]                 = useState('');

  const userNames = useMemo(
    () => S.users.map(u => u.name || u.username).sort(),
    [S.users]
  );

  const dateFiltered = useMemo(() =>
    S.deals.filter(d => {
      const created = String(d.createdAt).slice(0, 10);
      if (from && created < from) return false;
      if (to   && created > to)   return false;
      return true;
    }),
    [S.deals, from, to]
  );

  const usersToShow = useMemo(() => {
    if (filterUser) return S.users.filter(u => (u.name || u.username) === filterUser);
    return S.users;
  }, [S.users, filterUser]);

  // When a user is selected, summary metrics reflect that user only
  const summaryDeals = useMemo(() =>
    filterUser ? dateFiltered.filter(d => d.submittedBy === filterUser) : dateFiltered,
    [dateFiltered, filterUser]
  );

  const totalAcc  = summaryDeals.length;
  const totalQual = summaryDeals.filter(d => d.qualStatus).length;
  const totalQAR  = summaryDeals.filter(d => (d.submissionType || 'QA Review') === 'QA Review').length;
  const totalLogs = summaryDeals.filter(d => d.submissionType === 'Login').length;
  const totalLQA  = summaryDeals.filter(d => d.submissionType === 'Login QA').length;

  const activeCount = useMemo(() => {
    if (filterUser) return summaryDeals.length > 0 ? 1 : 0;
    const names = new Set(dateFiltered.map(d => d.submittedBy).filter(Boolean));
    return names.size;
  }, [dateFiltered, summaryDeals, filterUser]);

  // Day-by-day breakdown — only when a specific user is selected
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

  function issueRateColor(rate) {
    if (rate > 20) return '#c0392b';
    if (rate > 10) return '#e65100';
    return '#2e7d32';
  }

  return (
    <div>
      {/* Filters */}
      <div className="card" style={{ marginBottom: '1rem', padding: '1rem' }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div className="fg">
            <label style={{ marginTop: 0 }}>User</label>
            <SearchableDropdown
              options={userNames}
              value={filterUser}
              onChange={setFilterUser}
              placeholder="All users"
              allowBlank blankLabel="All users"
            />
          </div>
          <div className="fg">
            <label style={{ marginTop: 0 }}>From</label>
            <input type="date" value={from} onChange={e => setFrom(e.target.value)} style={{ minWidth: 130 }} />
          </div>
          <div className="fg">
            <label style={{ marginTop: 0 }}>To</label>
            <input type="date" value={to} onChange={e => setTo(e.target.value)} style={{ minWidth: 130 }} />
          </div>
          <button className="btn btn-sm" onClick={() => { setFilterUser(''); setFrom(''); setTo(''); }}
            style={{ color: 'var(--text4)' }}>
            × clear
          </button>
        </div>
      </div>

      {/* Summary metrics */}
      <div className="grid4" style={{ marginBottom: '1rem' }}>
        {filterUser ? (
          <>
            <MetricCard label="Total submissions"  value={totalAcc} />
            <MetricCard label="QA Reviews"         value={totalQAR} />
            <MetricCard label="Logins"             value={totalLogs + totalLQA} />
            <MetricCard label="Quality reviews"    value={totalQual} />
          </>
        ) : (
          <>
            <MetricCard label="Total accuracy deals"   value={totalAcc} />
            <MetricCard label="Total quality reviews"  value={totalQual} />
            <MetricCard label="Combined total"         value={totalAcc + totalQual} />
            <MetricCard label="Active users"           value={activeCount} />
          </>
        )}
      </div>

      {/* Per-user breakdown */}
      {usersToShow.length === 0 ? (
        <div className="empty">No users found.</div>
      ) : (
        usersToShow.map(u => {
          const uName    = u.name || u.username;
          const uDeals   = dateFiltered.filter(d => d.submittedBy === uName);
          const total    = uDeals.length;
          if (total === 0 && !filterUser) return null;

          const accIss   = uDeals.filter(d => d.accStatus === 'Issue Found').length;
          const accRate  = total ? Math.round(accIss / total * 100) : 0;
          const qualDeals = uDeals.filter(d => d.qualStatus);
          const qIss     = qualDeals.filter(d => d.qualStatus === 'Issue Found').length;
          const qRate    = qualDeals.length ? Math.round(qIss / qualDeals.length * 100) : 0;
          const qaReviews = uDeals.filter(d => (d.submissionType || 'QA Review') === 'QA Review').length;
          const logins    = uDeals.filter(d => d.submissionType === 'Login').length;
          const loginQA   = uDeals.filter(d => d.submissionType === 'Login QA').length;

          const lastDate = uDeals.length
            ? fmtD([...uDeals].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0].createdAt)
            : '—';

          return (
            <div key={u.id} className="card" style={{ marginBottom: '.75rem' }}>
              {/* Header */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: '1rem' }}>
                <div className="av" style={{ width: 38, height: 38, fontSize: 14 }}>{ini(uName)}</div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 15, color: 'var(--text1)' }}>{uName}</div>
                  <div style={{ fontSize: 12, color: 'var(--text4)' }}>
                    {u.role === 'admin' ? 'Admin' : 'User'} · Last submission: {lastDate}
                  </div>
                </div>
                <div style={{ marginLeft: 'auto', textAlign: 'right' }}>
                  <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--text1)' }}>{total}</div>
                  <div style={{ fontSize: 11, color: 'var(--text4)', textTransform: 'uppercase', letterSpacing: '.3px' }}>
                    Total submissions
                  </div>
                </div>
              </div>

              {/* Submission type breakdown */}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: '.75rem' }}>
                <span style={{ fontSize: 12, padding: '3px 10px', borderRadius: 999, background: '#dbeafe', color: '#1e40af', fontWeight: 600 }}>
                  QA Reviews: {qaReviews}
                </span>
                {logins > 0 && (
                  <span style={{ fontSize: 12, padding: '3px 10px', borderRadius: 999, background: '#fed7aa', color: '#9a3412', fontWeight: 600 }}>
                    Logins: {logins}
                  </span>
                )}
                {loginQA > 0 && (
                  <span style={{ fontSize: 12, padding: '3px 10px', borderRadius: 999, background: '#ccfbf1', color: '#115e59', fontWeight: 600 }}>
                    Login QA: {loginQA}
                  </span>
                )}
              </div>

              {/* Acc + Qual breakdown */}
              <div className="grid2">
                <div style={{ background: 'var(--bg3)', borderRadius: 8, padding: '.75rem' }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: '#1a56db', textTransform: 'uppercase', letterSpacing: '.3px', marginBottom: '.5rem' }}>
                    Accuracy
                  </div>
                  <div style={{ display: 'flex', gap: '1.5rem' }}>
                    <div>
                      <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--text1)' }}>{total}</div>
                      <div style={{ fontSize: 11, color: 'var(--text4)' }}>Reviews</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 20, fontWeight: 700, color: '#c0392b' }}>{accIss}</div>
                      <div style={{ fontSize: 11, color: 'var(--text4)' }}>Issues found</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 20, fontWeight: 700, color: issueRateColor(accRate) }}>{accRate}%</div>
                      <div style={{ fontSize: 11, color: 'var(--text4)' }}>Issue rate</div>
                    </div>
                  </div>
                </div>
                <div style={{ background: 'var(--bg3)', borderRadius: 8, padding: '.75rem' }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: '#e65100', textTransform: 'uppercase', letterSpacing: '.3px', marginBottom: '.5rem' }}>
                    Quality
                  </div>
                  <div style={{ display: 'flex', gap: '1.5rem' }}>
                    <div>
                      <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--text1)' }}>{qualDeals.length}</div>
                      <div style={{ fontSize: 11, color: 'var(--text4)' }}>Reviews</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 20, fontWeight: 700, color: '#e65100' }}>{qIss}</div>
                      <div style={{ fontSize: 11, color: 'var(--text4)' }}>Issues found</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 20, fontWeight: 700, color: issueRateColor(qRate) }}>{qRate}%</div>
                      <div style={{ fontSize: 11, color: 'var(--text4)' }}>Issue rate</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Day-by-day breakdown — only when this user is selected */}
              {filterUser && dailyBreakdown && dailyBreakdown.length > 0 && (() => {
                const hasLogs = dailyBreakdown.some(r => r.logins > 0);
                const hasLQA  = dailyBreakdown.some(r => r.loginQA > 0);

                const subCols = [
                  { key: 'qaReviews', label: 'QA Reviews', color: 'var(--col-blue)'   },
                  ...(hasLogs ? [{ key: 'logins',  label: 'Logins',   color: 'var(--col-orange)' }] : []),
                  ...(hasLQA  ? [{ key: 'loginQA', label: 'Login QA', color: 'var(--col-teal)'   }] : []),
                ];
                const revCols = [
                  { key: 'accuracy', label: 'Accuracy', color: 'var(--col-blue)'   },
                  { key: 'quality',  label: 'Quality',  color: 'var(--col-orange)' },
                ];

                const vSep   = '2px solid var(--border)';
                const hdrBg  = 'var(--bg3)';
                const baseHdr = { background: hdrBg, padding: '0 12px', whiteSpace: 'nowrap' };
                const baseTd  = { padding: '8px 12px', borderBottom: '1px solid var(--border4)' };

                const grpTh = (color, sep) => ({
                  ...baseHdr,
                  height: 30,
                  fontSize: 10,
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '.6px',
                  color,
                  textAlign: 'center',
                  borderBottom: `2px solid ${color}`,
                  ...(sep ? { borderRight: vSep } : {}),
                });
                const colTh = (color, sep) => ({
                  ...baseHdr,
                  height: 32,
                  fontSize: 11,
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '.3px',
                  color,
                  textAlign: 'center',
                  borderBottom: '1px solid var(--border)',
                  ...(sep ? { borderRight: vSep } : {}),
                });

                return (
                  <div style={{ marginTop: '1.25rem', borderTop: '1px solid var(--border3)', paddingTop: '1rem' }}>
                    <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text4)', textTransform: 'uppercase', letterSpacing: '.5px', marginBottom: '.65rem' }}>
                      Day-by-day breakdown
                    </div>
                    <div style={{ borderRadius: 8, border: '1px solid var(--border)', overflow: 'hidden' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                        <thead>
                          <tr>
                            <th rowSpan={2} style={{ ...colTh('var(--text3)', true), textAlign: 'left', verticalAlign: 'middle' }}>Date</th>
                            <th rowSpan={2} style={{ ...colTh('var(--text3)', true), verticalAlign: 'middle' }}>Total</th>
                            <th colSpan={subCols.length} style={grpTh('var(--col-blue)', true)}>Submission type</th>
                            <th colSpan={revCols.length} style={grpTh('var(--col-violet)', false)}>Review type</th>
                          </tr>
                          <tr>
                            {subCols.map((c, i) => (
                              <th key={c.key} style={colTh(c.color, i === subCols.length - 1)}>{c.label}</th>
                            ))}
                            {revCols.map(c => (
                              <th key={c.key} style={colTh(c.color, false)}>{c.label}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {dailyBreakdown.map((row, ri) => {
                            const d = new Date(row.date + 'T12:00:00');
                            const label = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
                            const rowBg = ri % 2 === 0 ? 'var(--bg2)' : 'var(--bg3)';
                            const cell = (val, color, sep = false) => (
                              <td style={{ ...baseTd, textAlign: 'center', background: rowBg,
                                color: val > 0 ? color : 'var(--text5)',
                                fontWeight: val > 0 ? 600 : 400,
                                ...(sep ? { borderRight: vSep } : {}) }}>
                                {val > 0 ? val : '—'}
                              </td>
                            );
                            return (
                              <tr key={row.date}>
                                <td style={{ ...baseTd, fontWeight: 500, color: 'var(--text2)', background: rowBg, borderRight: vSep }}>
                                  {label}
                                </td>
                                <td style={{ ...baseTd, textAlign: 'center', fontWeight: 700, fontSize: 14, color: 'var(--text1)', background: rowBg, borderRight: vSep }}>
                                  {row.total}
                                </td>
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
            </div>
          );
        })
      )}
    </div>
  );
}

// ── Exception Requests Tab ────────────────────────────
function ExceptionRequestsTab() {
  const { S, loadAll }    = useData();
  const { currentUser }   = useAuth();
  const [resolving, setResolving] = useState(null);

  const pending = useMemo(
    () => S.exceptions.filter(e => e.status === 'pending')
      .sort((a, b) => String(b.proposedAt).localeCompare(String(a.proposedAt))),
    [S.exceptions]
  );

  const resolved = useMemo(
    () => S.exceptions.filter(e => e.status !== 'pending')
      .sort((a, b) => String(b.resolvedAt || b.proposedAt).localeCompare(String(a.resolvedAt || a.proposedAt)))
      .slice(0, 15),
    [S.exceptions]
  );

  async function resolve(id, status) {
    setResolving(id);
    await api({ action: 'resolveException', data: JSON.stringify({ id, status, resolvedBy: currentUser?.name }) });
    setResolving(null);
    toast(status === 'approved' ? 'Exception approved.' : 'Exception rejected.', 'ok');
    loadAll(false);
  }

  function fmtTs(ts) {
    if (!ts) return '—';
    const d = new Date(ts);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ' ' +
           d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  }

  function ExCard({ e, showActions }) {
    const statusColor = e.status === 'approved' ? { bg: '#d1fae5', color: '#065f46' }
      : e.status === 'rejected' ? { bg: '#fee2e2', color: '#7f1d1d' }
      : { bg: '#fef9c3', color: '#713f12' };
    return (
      <div className="card" style={{ marginBottom: '.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
              <span style={{ fontWeight: 600, fontSize: 14, color: 'var(--text1)' }}>{e.reviewerName}</span>
              <span style={{ fontSize: 12, color: 'var(--text4)' }}>→</span>
              <span style={{ fontWeight: 500, fontSize: 14, color: 'var(--text1)' }}>{e.analystName}</span>
              <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 999, fontWeight: 600, background: statusColor.bg, color: statusColor.color }}>
                {e.status.charAt(0).toUpperCase() + e.status.slice(1)}
              </span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 6, fontStyle: 'italic' }}>
              "{e.reason}"
            </div>
            <div style={{ fontSize: 11, color: 'var(--text4)', display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <span>Week of {e.weekStart}</span>
              <span>Requested by {e.proposedBy} · {fmtTs(e.proposedAt)}</span>
              {e.resolvedBy && <span>{e.status === 'approved' ? 'Approved' : 'Rejected'} by {e.resolvedBy} · {fmtTs(e.resolvedAt)}</span>}
            </div>
          </div>
          {showActions && (
            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
              <button
                className="btn btn-sm btn-primary"
                onClick={() => resolve(e.id, 'approved')}
                disabled={resolving === e.id}
                style={{ background: '#059669', borderColor: '#059669' }}>
                {resolving === e.id ? '...' : 'Approve'}
              </button>
              <button
                className="btn btn-sm btn-danger"
                onClick={() => resolve(e.id, 'rejected')}
                disabled={resolving === e.id}>
                Reject
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text1)', marginBottom: '.75rem' }}>
        Pending requests
        {pending.length > 0 && (
          <span style={{ marginLeft: 8, fontSize: 11, background: '#fef9c3', color: '#713f12',
            padding: '2px 8px', borderRadius: 999, fontWeight: 600 }}>
            {pending.length}
          </span>
        )}
      </div>
      {pending.length === 0
        ? <div className="card"><div className="empty">No pending exception requests.</div></div>
        : pending.map(e => <ExCard key={e.id} e={e} showActions />)
      }

      {resolved.length > 0 && (
        <>
          <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text1)', margin: '1.25rem 0 .75rem' }}>
            Recently resolved
          </div>
          {resolved.map(e => <ExCard key={e.id} e={e} showActions={false} />)}
        </>
      )}
    </div>
  );
}

// ── Challenge Requests Tab (for approvers) ────────────
function ChallengeRequestsTab() {
  const { S, loadAll }  = useData();
  const { currentUser } = useAuth();
  const [resolving, setResolving] = useState(null);
  const [resolveModal, setResolveModal] = useState(null); // { challenge, action }
  const [resolutionNote, setResolutionNote] = useState('');
  const [masterPwd, setMasterPwd] = useState('');
  const [saving, setSaving] = useState(false);

  const pending = useMemo(
    () => (S.challenges || []).filter(c => c.status === 'pending')
      .sort((a, b) => String(b.proposedAt).localeCompare(String(a.proposedAt))),
    [S.challenges]
  );
  const resolved = useMemo(
    () => (S.challenges || []).filter(c => c.status !== 'pending')
      .sort((a, b) => String(b.resolvedAt || b.proposedAt).localeCompare(String(a.resolvedAt || a.proposedAt)))
      .slice(0, 20),
    [S.challenges]
  );

  function fmtTs(ts) {
    if (!ts) return '—';
    const d = new Date(ts);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ' ' +
           d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  }

  function openResolve(challenge, action, isEdit = false, prefillNote = '') {
    setResolveModal({ challenge, action, isEdit });
    setResolutionNote(isEdit ? prefillNote : '');
    setMasterPwd('');
  }

  async function confirmResolve() {
    if (!masterPwd.trim()) { toast('Master password is required.', 'err'); return; }
    if (!resolutionNote.trim()) { toast('Please provide a response note.', 'err'); return; }
    setSaving(true);
    const { valid } = await verifyMasterPassword(masterPwd);
    if (!valid) { setSaving(false); toast('Incorrect master password.', 'err'); return; }
    await api({ action: 'resolveChallenge', data: JSON.stringify({
      id:             resolveModal.challenge.id,
      status:         resolveModal.action,
      resolvedBy:     currentUser?.name,
      resolutionNote: resolutionNote.trim(),
    })});
    setSaving(false);
    setResolveModal(null);
    setResolutionNote('');
    toast(resolveModal.isEdit ? 'Decision updated.' : resolveModal.action === 'approved' ? 'Challenge approved.' : 'Challenge rejected.', 'ok');
    loadAll(false);
  }

  async function deleteChallenge(id) {
    await api({ action: 'deleteChallenge', id });
    toast('Challenge removed.', 'ok');
    loadAll(false);
  }

  function ChallengeCard({ c, showActions, showEdit }) {
    const isApproved = c.status === 'approved';
    const isRejected = c.status === 'rejected';
    const statusColor = isApproved ? { bg: '#d1fae5', color: '#065f46' }
      : isRejected ? { bg: '#fee2e2', color: '#7f1d1d' }
      : { bg: '#fef3c7', color: '#92400e' };
    return (
      <div className="card" style={{ marginBottom: '.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
              <span style={{ fontWeight: 700, fontSize: 14, color: 'var(--text1)' }}>{c.dealId || '—'}</span>
              {c.analyst && <span style={{ fontSize: 12, color: 'var(--text4)' }}>· {c.analyst}</span>}
              {c.client  && <span style={{ fontSize: 12, color: 'var(--text4)' }}>· {c.client}</span>}
              <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 999, fontWeight: 600, background: statusColor.bg, color: statusColor.color }}>
                {c.status.charAt(0).toUpperCase() + c.status.slice(1)}
              </span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 6 }}>
              <span style={{ fontWeight: 600 }}>Reason:</span> <span style={{ fontStyle: 'italic' }}>"{c.reason}"</span>
            </div>
            {c.resolutionNote && (
              <div style={{ fontSize: 12, color: isApproved ? '#065f46' : '#7f1d1d', background: isApproved ? '#d1fae5' : '#fee2e2',
                padding: '.4rem .6rem', borderRadius: 6, marginBottom: 6 }}>
                <span style={{ fontWeight: 600 }}>{isApproved ? 'Approved — change to be made:' : 'Rejected — reason:'}</span>{' '}
                {c.resolutionNote}
              </div>
            )}
            <div style={{ fontSize: 11, color: 'var(--text4)', display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <span>Submitted by {c.submittedBy} · {fmtTs(c.proposedAt)}</span>
              {c.resolvedBy && <span>{isApproved ? 'Approved' : 'Rejected'} by {c.resolvedBy} · {fmtTs(c.resolvedAt)}</span>}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, flexShrink: 0, flexDirection: 'column', alignItems: 'flex-end' }}>
            {showActions && (
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="btn btn-sm" disabled={resolving === c.id}
                  onClick={() => openResolve(c, 'approved')}
                  style={{ background: '#059669', borderColor: '#059669', color: '#fff' }}>
                  Approve
                </button>
                <button className="btn btn-sm btn-danger"
                  disabled={resolving === c.id}
                  onClick={() => openResolve(c, 'rejected')}>
                  Reject
                </button>
              </div>
            )}
            {showEdit && (
              <button className="btn btn-sm"
                onClick={() => openResolve(c, c.status, true, c.resolutionNote || '')}
                style={{ fontSize: 11, color: 'var(--text2)', background: 'var(--bg3)', borderColor: 'var(--border)' }}>
                ✎ Edit decision
              </button>
            )}
            <button onClick={() => deleteChallenge(c.id)}
              style={{ fontSize: 10, color: 'var(--text4)', background: 'none', border: 'none', cursor: 'pointer', padding: '1px 4px' }}>
              × Remove
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text1)', marginBottom: '.75rem' }}>
        Pending challenges
        {pending.length > 0 && (
          <span style={{ marginLeft: 8, fontSize: 11, background: '#fef3c7', color: '#92400e',
            padding: '2px 8px', borderRadius: 999, fontWeight: 600 }}>
            {pending.length}
          </span>
        )}
      </div>
      {pending.length === 0
        ? <div className="card"><div className="empty">No pending challenge requests.</div></div>
        : pending.map(c => <ChallengeCard key={c.id} c={c} showActions />)
      }

      {resolved.length > 0 && (
        <>
          <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text1)', margin: '1.25rem 0 .75rem' }}>
            Recently resolved
          </div>
          {resolved.map(c => <ChallengeCard key={c.id} c={c} showActions={false} showEdit />)}
        </>
      )}

      {resolveModal && (
        <Modal open onClose={() => setResolveModal(null)}
          title={resolveModal.isEdit ? 'Edit challenge decision' : resolveModal.action === 'approved' ? 'Approve challenge' : 'Reject challenge'}
          footer={
            <>
              <button className="btn btn-primary" onClick={confirmResolve} disabled={saving}
                style={resolveModal.action === 'approved'
                  ? { background: '#059669', borderColor: '#059669' }
                  : { background: '#c0392b', borderColor: '#c0392b' }}>
                {saving ? 'Saving...' : resolveModal.isEdit ? 'Update decision' : resolveModal.action === 'approved' ? 'Confirm approval' : 'Confirm rejection'}
              </button>
              <button className="btn" onClick={() => setResolveModal(null)}>Cancel</button>
            </>
          }>
          <div style={{ fontSize: 13, color: 'var(--text3)', marginBottom: '1rem', padding: '.75rem', background: 'var(--bg2)', borderRadius: 8 }}>
            <div><strong>Deal:</strong> {resolveModal.challenge.dealId}</div>
            <div style={{ marginTop: 4 }}><strong>Challenged by:</strong> {resolveModal.challenge.submittedBy}</div>
            <div style={{ marginTop: 4, fontStyle: 'italic' }}>"{resolveModal.challenge.reason}"</div>
          </div>
          {resolveModal.isEdit && (
            <div style={{ marginBottom: '1rem' }}>
              <label style={{ marginBottom: 6, display: 'block' }}>Change decision to</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  onClick={() => setResolveModal(m => ({ ...m, action: 'approved' }))}
                  style={{
                    padding: '6px 18px', borderRadius: 6, fontWeight: 600, fontSize: 13, cursor: 'pointer',
                    background: resolveModal.action === 'approved' ? '#059669' : 'var(--bg3)',
                    color: resolveModal.action === 'approved' ? '#fff' : 'var(--text2)',
                    border: resolveModal.action === 'approved' ? '2px solid #059669' : '2px solid var(--border)',
                  }}>
                  Approve
                </button>
                <button
                  onClick={() => setResolveModal(m => ({ ...m, action: 'rejected' }))}
                  style={{
                    padding: '6px 18px', borderRadius: 6, fontWeight: 600, fontSize: 13, cursor: 'pointer',
                    background: resolveModal.action === 'rejected' ? '#c0392b' : 'var(--bg3)',
                    color: resolveModal.action === 'rejected' ? '#fff' : 'var(--text2)',
                    border: resolveModal.action === 'rejected' ? '2px solid #c0392b' : '2px solid var(--border)',
                  }}>
                  Reject
                </button>
              </div>
            </div>
          )}
          <label style={{ marginBottom: 4 }}>Master password *</label>
          <input
            type="password"
            className="inp"
            value={masterPwd}
            onChange={e => setMasterPwd(e.target.value)}
            placeholder="Master password (demo: demo123)"
            style={{ marginBottom: '1rem' }}
          />
          <label>
            {resolveModal.action === 'approved'
              ? 'Describe the change that will be made *'
              : 'Explain why this challenge is being denied *'}
          </label>
          <textarea
            value={resolutionNote}
            onChange={e => setResolutionNote(e.target.value)}
            placeholder={resolveModal.action === 'approved'
              ? 'Describe what modification will be applied to this deal...'
              : 'Explain why the challenge is not valid or cannot be accepted...'}
            rows={4}
          />
        </Modal>
      )}
    </div>
  );
}

// ── My Challenges Tab (for viewers) ──────────────────
function MyChallengesTab() {
  const { S }           = useData();
  const { currentUser } = useAuth();

  const myChallenges = useMemo(
    () => (S.challenges || [])
      .filter(c => c.submittedBy === currentUser?.name)
      .sort((a, b) => String(b.proposedAt).localeCompare(String(a.proposedAt))),
    [S.challenges, currentUser]
  );

  const pending  = myChallenges.filter(c => c.status === 'pending');
  const approved = myChallenges.filter(c => c.status === 'approved');
  const rejected = myChallenges.filter(c => c.status === 'rejected');

  function fmtTs(ts) {
    if (!ts) return '—';
    const d = new Date(ts);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) + ' ' +
           d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  }

  function ChallengeCard({ c }) {
    const isApproved = c.status === 'approved';
    const isRejected = c.status === 'rejected';
    const statusColor = isApproved ? { bg: '#d1fae5', color: '#065f46', border: '#6ee7b7' }
      : isRejected ? { bg: '#fee2e2', color: '#7f1d1d', border: '#fca5a5' }
      : { bg: '#fef3c7', color: '#92400e', border: '#fcd34d' };
    return (
      <div className="card" style={{ marginBottom: '.75rem', borderLeft: `3px solid ${statusColor.border}` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
          <span style={{ fontWeight: 700, fontSize: 14, color: 'var(--text1)' }}>{c.dealId || '—'}</span>
          {c.analyst && <span style={{ fontSize: 12, color: 'var(--text4)' }}>· {c.analyst}</span>}
          {c.client  && <span style={{ fontSize: 12, color: 'var(--text4)' }}>· {c.client}</span>}
          <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 999, fontWeight: 600, background: statusColor.bg, color: statusColor.color }}>
            {isApproved ? 'Approved' : isRejected ? 'Rejected' : 'Pending review'}
          </span>
        </div>
        <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 8 }}>
          <span style={{ fontWeight: 600 }}>Your reason:</span> <span style={{ fontStyle: 'italic' }}>"{c.reason}"</span>
        </div>
        {c.resolutionNote ? (
          <div style={{ fontSize: 13, padding: '.6rem .75rem', borderRadius: 8,
            background: isApproved ? '#d1fae5' : '#fee2e2',
            color: isApproved ? '#065f46' : '#7f1d1d', marginBottom: 8 }}>
            <div style={{ fontWeight: 600, marginBottom: 4 }}>
              {isApproved ? 'Approved — change to be made:' : 'Rejected — reason given:'}
            </div>
            {c.resolutionNote}
          </div>
        ) : c.status !== 'pending' ? null : (
          <div style={{ fontSize: 12, color: '#92400e', background: '#fef3c7', padding: '.4rem .6rem', borderRadius: 6, marginBottom: 8 }}>
            Awaiting review from an approver.
          </div>
        )}
        <div style={{ fontSize: 11, color: 'var(--text4)', display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <span>Submitted {fmtTs(c.proposedAt)}</span>
          {c.resolvedBy && <span>{isApproved ? 'Approved' : 'Rejected'} by {c.resolvedBy} · {fmtTs(c.resolvedAt)}</span>}
        </div>
      </div>
    );
  }

  if (myChallenges.length === 0) {
    return (
      <div className="card">
        <div className="empty">You haven't submitted any challenges yet. Use the "Challenge" button on any deal in the dashboards.</div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ fontSize: 12, color: 'var(--text4)', fontStyle: 'italic', marginBottom: '1rem' }}>
        If a decision was recently updated, refresh the page to see the latest status.
      </div>
      {pending.length > 0 && (
        <>
          <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text1)', marginBottom: '.75rem' }}>
            Pending
            <span style={{ marginLeft: 8, fontSize: 11, background: '#fef3c7', color: '#92400e',
              padding: '2px 8px', borderRadius: 999, fontWeight: 600 }}>{pending.length}</span>
          </div>
          {pending.map(c => <ChallengeCard key={c.id} c={c} />)}
        </>
      )}
      {approved.length > 0 && (
        <>
          <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text1)', margin: `${pending.length > 0 ? '1.25rem' : '0'} 0 .75rem` }}>
            Approved
          </div>
          {approved.map(c => <ChallengeCard key={c.id} c={c} />)}
        </>
      )}
      {rejected.length > 0 && (
        <>
          <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text1)', margin: '1.25rem 0 .75rem' }}>
            Rejected
          </div>
          {rejected.map(c => <ChallengeCard key={c.id} c={c} />)}
        </>
      )}
    </div>
  );
}

// ── Main component ────────────────────────────────────
export default function ActivityLog() {
  const { isAdmin, isViewer, canChallenge, canApproveExceptions } = useAuth();
  const { S } = useData();
  const [tab, setTab] = useState(() => (isViewer && isViewer()) || (canChallenge && canChallenge() && !isAdmin()) ? 'challenges' : 'log');

  const pendingExceptions = useMemo(
    () => S.exceptions.filter(e => e.status === 'pending').length,
    [S.exceptions]
  );
  const pendingChallenges = useMemo(
    () => (S.challenges || []).filter(c => c.status === 'pending').length,
    [S.challenges]
  );

  if (!isAdmin() && !canChallenge()) {
    return <div className="empty">Access restricted.</div>;
  }

  if (!isAdmin() && canChallenge()) {
    return (
      <div>
        <div className="sh"><div className="stitle">My Challenges</div></div>
        <MyChallengesTab />
      </div>
    );
  }

  return (
    <div>
      <div className="sh"><div className="stitle">Activity &amp; Stats</div></div>

      <div className="tabs">
        <button className={`tab${tab === 'log'  ? ' active' : ''}`} onClick={() => setTab('log')}>
          Activity log
        </button>
        <button className={`tab${tab === 'data' ? ' active' : ''}`} onClick={() => setTab('data')}>
          User data
        </button>
        {canApproveExceptions() && (
          <button className={`tab${tab === 'exceptions' ? ' active' : ''}`} onClick={() => setTab('exceptions')}
            style={{ position: 'relative' }}>
            Exception requests
            {pendingExceptions > 0 && (
              <span style={{ marginLeft: 6, fontSize: 10, background: '#713f12', color: '#fff',
                padding: '1px 6px', borderRadius: 999, fontWeight: 700 }}>
                {pendingExceptions}
              </span>
            )}
          </button>
        )}
        {canApproveExceptions() && (
          <button className={`tab${tab === 'challenge-requests' ? ' active' : ''}`} onClick={() => setTab('challenge-requests')}
            style={{ position: 'relative' }}>
            Challenge requests
            {pendingChallenges > 0 && (
              <span style={{ marginLeft: 6, fontSize: 10, background: '#92400e', color: '#fff',
                padding: '1px 6px', borderRadius: 999, fontWeight: 700 }}>
                {pendingChallenges}
              </span>
            )}
          </button>
        )}
      </div>

      {tab === 'log'                && <ActivityLogTab />}
      {tab === 'data'               && <UserDataTab />}
      {tab === 'exceptions'         && canApproveExceptions() && <ExceptionRequestsTab />}
      {tab === 'challenge-requests' && canApproveExceptions() && <ChallengeRequestsTab />}
    </div>
  );
}
