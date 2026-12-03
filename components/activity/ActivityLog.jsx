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
  const { S } = useData();
  const [cleared, setCleared] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  // Re-read the log whenever data refreshes (every save triggers a refresh)
  const entries = useMemo(() => getActivityLog(), [S, cleared]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div>
      <div className="card" style={{ padding: '6px 20px' }}>
        {entries.length === 0 ? (
          <div className="empty">No activity yet. Log a review and it shows up here.</div>
        ) : entries.slice(0, 80).map((e, i) => {
          const t  = new Date(e.time);
          const ts = t.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ', ' + t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
          return (
            <div key={i} className="act-item">
              <div className={`act-dot ${e.type}`} />
              <div style={{ flex: 1 }}>{e.msg}</div>
              <div style={{ fontSize: 13, color: 'var(--muted)', whiteSpace: 'nowrap' }}>{e.user || ''}</div>
              <div style={{ fontSize: 13, color: 'var(--text4)', whiteSpace: 'nowrap', width: 120, textAlign: 'right' }}>{ts}</div>
            </div>
          );
        })}
      </div>
      {entries.length > 0 && (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button className="btn btn-sm btn-ghost" onClick={() => setConfirmOpen(true)}>Clear activity log</button>
        </div>
      )}
      <Modal open={confirmOpen} onClose={() => setConfirmOpen(false)} title="Clear the activity log?"
        footer={<><button className="btn" onClick={() => setConfirmOpen(false)}>Cancel</button><button className="btn btn-danger" onClick={() => { clearLog(); setCleared(c => c + 1); setConfirmOpen(false); }}>Clear log</button></>}>
        <p style={{ fontSize: 14, color: 'var(--text2)', lineHeight: 1.6 }}>Reviews are not affected. Only the list of past actions is removed.</p>
      </Modal>
    </div>
  );
}

// ── Reviewer output tab ───────────────────────────────
const TYPES = ['Standard Review', 'Spot Check', 'Escalation'];

function UserDataTab() {
  const { S } = useData();
  const [from, setFrom] = useState('');
  const [to, setTo]     = useState('');

  const rows = useMemo(() => {
    const deals = S.deals.filter(d => {
      const day = String(d.createdAt).slice(0, 10);
      return (!from || day >= from) && (!to || day <= to);
    });
    return S.users.map(u => {
      const mine = deals.filter(d => d.submittedBy === u.name);
      if (!mine.length) return null;
      const issues = mine.filter(d => d.accStatus === 'Issue Found').length;
      const last = mine.reduce((m, d) => (d.createdAt > m ? d.createdAt : m), '');
      return {
        name: u.name, role: u.role, total: mine.length,
        byType: TYPES.map(t => mine.filter(d => (d.submissionType || 'Standard Review') === t).length),
        analysts: new Set(mine.map(d => d.analyst)).size,
        issues, rate: Math.round(issues / mine.length * 100), last,
      };
    }).filter(Boolean).sort((a, b) => b.total - a.total);
  }, [S.deals, S.users, from, to]);

  return (
    <div>
      <div className="card" style={{ padding: 14, display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div><label htmlFor="ud-from" style={{ marginTop: 0 }}>From</label><input id="ud-from" type="date" value={from} onChange={e => setFrom(e.target.value)} style={{ width: 170 }} /></div>
        <div><label htmlFor="ud-to" style={{ marginTop: 0 }}>To</label><input id="ud-to" type="date" value={to} onChange={e => setTo(e.target.value)} style={{ width: 170 }} /></div>
        {(from || to) && <button className="btn btn-ghost btn-sm" onClick={() => { setFrom(''); setTo(''); }}>Clear dates</button>}
      </div>
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-wrap">
          <table>
            <thead><tr>
              <th>Reviewer</th><th className="num">Reviews</th>
              {TYPES.map(t => <th key={t} className="num">{t}</th>)}
              <th className="num">Analysts covered</th><th className="num">Issues found</th><th className="num">Find rate</th><th>Last review</th>
            </tr></thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.name}>
                  <td><span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><span className="av">{ini(r.name)}</span><span style={{ fontWeight: 500 }}>{r.name}</span></span></td>
                  <td className="num" style={{ fontWeight: 600 }}>{r.total}</td>
                  {r.byType.map((n, i) => <td key={i} className="num">{n}</td>)}
                  <td className="num">{r.analysts}</td>
                  <td className="num">{r.issues}</td>
                  <td className="num">{r.rate}%</td>
                  <td style={{ color: 'var(--muted)' }}>{fmtD(r.last)}</td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={9} className="empty">No reviews in these dates.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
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
    const statusColor = e.status === 'approved' ? { bg: 'var(--ok-soft)', color: 'var(--ok)' }
      : e.status === 'rejected' ? { bg: 'var(--bad-soft)', color: 'var(--bad)' }
      : { bg: 'var(--warn-soft)', color: 'var(--warn)' };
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
                style={{ background: 'var(--ok)', borderColor: 'var(--ok)' }}>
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
          <span style={{ marginLeft: 8, fontSize: 11, background: 'var(--warn-soft)', color: 'var(--warn)',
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
    toast(resolveModal.isEdit ? 'Decision updated.' : resolveModal.action === 'approved' ? 'Dispute approved.' : 'Dispute rejected.', 'ok');
    loadAll(false);
  }

  async function deleteChallenge(id) {
    await api({ action: 'deleteChallenge', id });
    toast('Dispute removed.', 'ok');
    loadAll(false);
  }

  function ChallengeCard({ c, showActions, showEdit }) {
    const isApproved = c.status === 'approved';
    const isRejected = c.status === 'rejected';
    const statusColor = isApproved ? { bg: 'var(--ok-soft)', color: 'var(--ok)' }
      : isRejected ? { bg: 'var(--bad-soft)', color: 'var(--bad)' }
      : { bg: 'var(--warn-soft)', color: 'var(--warn)' };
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
              <div style={{ fontSize: 12, color: isApproved ? 'var(--ok)' : 'var(--bad)', background: isApproved ? 'var(--ok-soft)' : 'var(--bad-soft)',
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
                  style={{ background: 'var(--ok)', borderColor: 'var(--ok)', color: 'var(--surface)' }}>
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
                Edit decision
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
        Pending disputes
        {pending.length > 0 && (
          <span style={{ marginLeft: 8, fontSize: 11, background: 'var(--warn-soft)', color: 'var(--warn)',
            padding: '2px 8px', borderRadius: 999, fontWeight: 600 }}>
            {pending.length}
          </span>
        )}
      </div>
      {pending.length === 0
        ? <div className="card"><div className="empty">No disputes waiting for a decision.</div></div>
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
          title={resolveModal.isEdit ? 'Edit decision' : resolveModal.action === 'approved' ? 'Approve dispute' : 'Reject dispute'}
          footer={
            <>
              <button className="btn btn-primary" onClick={confirmResolve} disabled={saving}
                style={resolveModal.action === 'approved'
                  ? { background: 'var(--ok)', borderColor: 'var(--ok)' }
                  : { background: 'var(--bad)', borderColor: 'var(--bad)' }}>
                {saving ? 'Saving...' : resolveModal.isEdit ? 'Update decision' : resolveModal.action === 'approved' ? 'Confirm approval' : 'Confirm rejection'}
              </button>
              <button className="btn" onClick={() => setResolveModal(null)}>Cancel</button>
            </>
          }>
          <div style={{ fontSize: 13, color: 'var(--text3)', marginBottom: '1rem', padding: '.75rem', background: 'var(--bg2)', borderRadius: 8 }}>
            <div><strong>Case:</strong> {resolveModal.challenge.dealId}</div>
            <div style={{ marginTop: 4 }}><strong>Disputed by:</strong> {resolveModal.challenge.submittedBy}</div>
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
                    background: resolveModal.action === 'approved' ? 'var(--ok)' : 'var(--bg3)',
                    color: resolveModal.action === 'approved' ? 'var(--surface)' : 'var(--text2)',
                    border: resolveModal.action === 'approved' ? '2px solid var(--ok)' : '2px solid var(--border)',
                  }}>
                  Approve
                </button>
                <button
                  onClick={() => setResolveModal(m => ({ ...m, action: 'rejected' }))}
                  style={{
                    padding: '6px 18px', borderRadius: 6, fontWeight: 600, fontSize: 13, cursor: 'pointer',
                    background: resolveModal.action === 'rejected' ? 'var(--bad)' : 'var(--bg3)',
                    color: resolveModal.action === 'rejected' ? 'var(--surface)' : 'var(--text2)',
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
              : 'Explain why the dispute is rejected'}
          </label>
          <textarea
            value={resolutionNote}
            onChange={e => setResolutionNote(e.target.value)}
            placeholder={resolveModal.action === 'approved'
              ? 'Describe the change you will make to this review.'
              : 'For example: the guideline update did not apply to this case.'}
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
    const statusColor = isApproved ? { bg: 'var(--ok-soft)', color: 'var(--ok)', border: 'var(--ok)' }
      : isRejected ? { bg: 'var(--bad-soft)', color: 'var(--bad)', border: '#fca5a5' }
      : { bg: 'var(--warn-soft)', color: 'var(--warn)', border: 'var(--warn)' };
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
            background: isApproved ? 'var(--ok-soft)' : 'var(--bad-soft)',
            color: isApproved ? 'var(--ok)' : 'var(--bad)', marginBottom: 8 }}>
            <div style={{ fontWeight: 600, marginBottom: 4 }}>
              {isApproved ? 'Approved — change to be made:' : 'Rejected — reason given:'}
            </div>
            {c.resolutionNote}
          </div>
        ) : c.status !== 'pending' ? null : (
          <div style={{ fontSize: 12, color: 'var(--warn)', background: 'var(--warn-soft)', padding: '.4rem .6rem', borderRadius: 6, marginBottom: 8 }}>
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
        <div className="empty">You have not disputed any reviews yet. Open a case with an issue on the Dashboard and choose “Dispute this review”.</div>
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
            <span style={{ marginLeft: 8, fontSize: 11, background: 'var(--warn-soft)', color: 'var(--warn)',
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
        
        <MyChallengesTab />
      </div>
    );
  }

  return (
    <div>

      <div className="tabs">
        <button className={`tab${tab === 'log'  ? ' active' : ''}`} onClick={() => setTab('log')}>
          Activity log
        </button>
        <button className={`tab${tab === 'data' ? ' active' : ''}`} onClick={() => setTab('data')}>
          Reviewer output
        </button>
        {canApproveExceptions() && (
          <button className={`tab${tab === 'exceptions' ? ' active' : ''}`} onClick={() => setTab('exceptions')}
            style={{ position: 'relative' }}>
            Exception requests
            {pendingExceptions > 0 && (
              <span style={{ marginLeft: 6, fontSize: 10, background: 'var(--warn)', color: 'var(--surface)',
                padding: '1px 6px', borderRadius: 999, fontWeight: 700 }}>
                {pendingExceptions}
              </span>
            )}
          </button>
        )}
        {canApproveExceptions() && (
          <button className={`tab${tab === 'challenge-requests' ? ' active' : ''}`} onClick={() => setTab('challenge-requests')}
            style={{ position: 'relative' }}>
            Disputed reviews
            {pendingChallenges > 0 && (
              <span style={{ marginLeft: 6, fontSize: 10, background: 'var(--warn)', color: 'var(--surface)',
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
