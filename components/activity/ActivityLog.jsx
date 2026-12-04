'use client';
import { useState, useMemo } from 'react';
import { useData } from '../../hooks/useData';
import { useAuth } from '../../hooks/useAuth';
import { api } from '../../lib/api';
import { verifyMasterPassword } from '../../lib/demoStore';
import { ini, fmtD } from '../../lib/constants';
import { getActivityLog, clearLog } from '../../lib/activity';
import { Tile } from '../ui/KpiTile';
import SearchableDropdown from '../ui/SearchableDropdown';
import { toast } from '../ui/Toast';
import DatePicker from '../ui/DatePicker';
import Modal from '../ui/Modal';

// ── Shared helpers ────────────────────────────────────
const fmtTs = ts => {
  if (!ts) return '—';
  const d = new Date(ts);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ' ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
};
const timeOf = ts => new Date(ts).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
function dayLabel(ts) {
  const d = new Date(ts), t = new Date();
  const k = x => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
  const y = new Date(); y.setDate(t.getDate() - 1);
  if (k(d) === k(t)) return 'Today';
  if (k(d) === k(y)) return 'Yesterday';
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
}
const ago = ts => {
  const m = Math.round((Date.now() - new Date(ts)) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? '' : 's'} ago`;
};

const ICON = {
  add:   <path d="M12 5v14M5 12h14" />,
  edit:  <path d="M4 20h4L19 9l-4-4L4 16v4zM13 7l4 4" />,
  del:   <path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />,
  login: <path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10" />,
  info:  <path d="M12 8h.01M11 12h1v5h1M12 3a9 9 0 100 18 9 9 0 000-18z" />,
};
const FILTERS = [
  { id: 'all', label: 'Everything', test: () => true },
  { id: 'reviews', label: 'Reviews', test: e => ['add', 'edit', 'del'].includes(e.type) },
  { id: 'requests', label: 'Requests and downloads', test: e => e.type === 'info' },
  { id: 'login', label: 'Sign-ins', test: e => e.type === 'login' },
];

function Pill({ status, label }) {
  return <span className={`ac-pill ${status}`}>{label || status.charAt(0).toUpperCase() + status.slice(1)}</span>;
}

// One request card, used for exceptions and disputes
function ReqCard({ status, title, chips, reason, reasonLabel, note, noteLabel, meta, actions, i = 0 }) {
  return (
    <div className={`ac-req ${status}`} style={{ '--d': `${Math.min(i, 8) * 40}ms` }}>
      <div className="ac-req-main">
        <div className="ac-req-head">
          <span className="ac-req-title">{title}</span>
          {chips}
          <Pill status={status} />
        </div>
        {reason && <p className="ac-quote">{reasonLabel && <b>{reasonLabel} </b>}“{reason}”</p>}
        {note && <div className={`ac-note ${status}`}><b>{noteLabel}</b> {note}</div>}
        <div className="ac-meta">{meta}</div>
      </div>
      {actions && <div className="ac-actions">{actions}</div>}
    </div>
  );
}

function Section({ title, count, children, tone = 'warn' }) {
  return (
    <div className="ac-sec">
      <div className="ac-sec-head">{title}{count > 0 && <span className={`ac-count ${tone}`}>{count}</span>}</div>
      {children}
    </div>
  );
}

const CaughtUp = ({ text }) => (
  <div className="ac-clear">
    <span className="ac-clear-ico"><svg width="22" height="22" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
    <div><b>All caught up</b><span>{text}</span></div>
  </div>
);

// ── Activity Log Tab ──────────────────────────────────
function ActivityLogTab() {
  const { S } = useData();
  const [cleared, setCleared] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(40);
  // Re-read the log whenever data refreshes (every save triggers a refresh)
  const entries = useMemo(() => getActivityLog(), [S, cleared]); // eslint-disable-line react-hooks/exhaustive-deps

  const list = useMemo(() => {
    const f = FILTERS.find(x => x.id === filter);
    const t = q.trim().toLowerCase();
    return entries.filter(e => f.test(e) && (!t || `${e.msg} ${e.user}`.toLowerCase().includes(t)));
  }, [entries, filter, q]);

  const groups = useMemo(() => {
    const out = [];
    list.slice(0, limit).forEach(e => {
      const l = dayLabel(e.time);
      const last = out[out.length - 1];
      if (last && last.label === l) last.items.push(e); else out.push({ label: l, items: [e] });
    });
    return out;
  }, [list, limit]);

  return (
    <div>
      <div className="ac-bar">
        <div className="seg" role="group" aria-label="Filter activity">
          {FILTERS.map(f => <button key={f.id} className={filter === f.id ? 'active' : ''} aria-pressed={filter === f.id} onClick={() => { setFilter(f.id); setLimit(40); }}>{f.label}</button>)}
        </div>
        <div className="ac-search">
          <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.8" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M10.6 10.6L14 14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
          <input type="text" placeholder="Search by case or person" aria-label="Search activity" value={q} onChange={e => { setQ(e.target.value); setLimit(40); }} />
          {q && <button type="button" aria-label="Clear search" onClick={() => setQ('')}>×</button>}
        </div>
      </div>

      <div className="card ac-timeline">
        {entries.length === 0 ? (
          <div className="empty">No activity yet. Log a review and it shows up here.</div>
        ) : list.length === 0 ? (
          <div className="empty">Nothing matches. Try another filter or search.</div>
        ) : groups.map(g => (
          <div key={g.label} className="ac-day">
            <div className="ac-day-label">{g.label}</div>
            {g.items.map((e, i) => (
              <div key={e.time + i} className="ac-ev" style={{ '--d': `${Math.min(i, 10) * 25}ms` }}>
                <span className={`ac-ico ${e.type}`}><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICON[e.type] || ICON.info}</svg></span>
                <div className="ac-ev-msg">{e.msg}</div>
                {e.user && <span className="ac-who"><span className="av">{ini(e.user)}</span>{e.user}</span>}
                <time className="ac-time" title={fmtTs(e.time)}>{timeOf(e.time)}</time>
              </div>
            ))}
          </div>
        ))}
      </div>

      <div className="ac-foot">
        <span>{list.length ? `Showing ${Math.min(limit, list.length)} of ${list.length}` : ''}</span>
        <div style={{ display: 'flex', gap: 8 }}>
          {list.length > limit && <button className="btn btn-sm" onClick={() => setLimit(l => l + 40)}>Show more</button>}
          {entries.length > 0 && <button className="btn btn-sm btn-ghost" onClick={() => setConfirmOpen(true)}>Clear activity log</button>}
        </div>
      </div>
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
        <div><label htmlFor="ud-from" style={{ marginTop: 0 }}>From</label><DatePicker id="ud-from" ariaLabel="From" clearable placeholder="Any date" value={from} max={to || undefined} onChange={setFrom} /></div>
        <div><label htmlFor="ud-to" style={{ marginTop: 0 }}>To</label><DatePicker id="ud-to" ariaLabel="To" clearable placeholder="Any date" value={to} min={from || undefined} onChange={setTo} /></div>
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
                  <td className="num" style={{ fontWeight: 600 }}><span className="ac-bar-cell"><i style={{ width: `${(r.total / (rows[0]?.total || 1)) * 100}%` }} />{r.total}</span></td>
                  {r.byType.map((n, i) => <td key={i} className="num">{n}</td>)}
                  <td className="num">{r.analysts}</td>
                  <td className="num">{r.issues}</td>
                  <td className="num"><span className={`rep-chip ${r.rate <= 10 ? 'ok' : r.rate <= 20 ? 'warn' : 'bad'}`}>{r.rate}%</span></td>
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

  const card = (e, i, showActions) => (
    <ReqCard key={e.id} i={i} status={e.status}
      title={<>{e.reviewerName} <span className="ac-arrow">→</span> {e.analystName}</>}
      reason={e.reason}
      meta={<><span>Week of {e.weekStart}</span><span>Requested by {e.proposedBy} · {fmtTs(e.proposedAt)}</span>{e.resolvedBy && <span>{e.status === 'approved' ? 'Approved' : 'Rejected'} by {e.resolvedBy} · {fmtTs(e.resolvedAt)}</span>}</>}
      actions={showActions && <>
        <button className="btn btn-sm ac-ok" onClick={() => resolve(e.id, 'approved')} disabled={resolving === e.id}>{resolving === e.id ? '…' : 'Approve'}</button>
        <button className="btn btn-sm btn-danger" onClick={() => resolve(e.id, 'rejected')} disabled={resolving === e.id}>Reject</button>
      </>} />
  );

  return (
    <div>
      <Section title="Pending requests" count={pending.length}>
        {pending.length === 0
          ? <CaughtUp text="No exception requests are waiting for a decision." />
          : pending.map((e, i) => card(e, i, true))}
      </Section>
      {resolved.length > 0 && (
        <Section title="Recently resolved">{resolved.map((e, i) => card(e, i, false))}</Section>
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

  const caseChips = c => <>{c.analyst && <span className="ac-chip">{c.analyst}</span>}{c.client && <span className="ac-chip">{c.client}</span>}</>;
  const card = (c, i, showActions, showEdit) => {
    const ok = c.status === 'approved';
    return (
      <ReqCard key={c.id} i={i} status={c.status} title={c.dealId || '—'} chips={caseChips(c)}
        reason={c.reason} reasonLabel="Reason:"
        note={c.resolutionNote} noteLabel={ok ? 'Approved. Change to be made:' : 'Rejected. Reason:'}
        meta={<><span>Submitted by {c.submittedBy} · {fmtTs(c.proposedAt)}</span>{c.resolvedBy && <span>{ok ? 'Approved' : 'Rejected'} by {c.resolvedBy} · {fmtTs(c.resolvedAt)}</span>}</>}
        actions={<>
          {showActions && <>
            <button className="btn btn-sm ac-ok" disabled={resolving === c.id} onClick={() => openResolve(c, 'approved')}>Approve</button>
            <button className="btn btn-sm btn-danger" disabled={resolving === c.id} onClick={() => openResolve(c, 'rejected')}>Reject</button>
          </>}
          {showEdit && <button className="btn btn-sm" onClick={() => openResolve(c, c.status, true, c.resolutionNote || '')}>Edit decision</button>}
          <button className="btn btn-sm btn-ghost" onClick={() => deleteChallenge(c.id)}>Remove</button>
        </>} />
    );
  };

  return (
    <div>
      <Section title="Pending disputes" count={pending.length}>
        {pending.length === 0
          ? <CaughtUp text="No disputes are waiting for a decision." />
          : pending.map((c, i) => card(c, i, true, false))}
      </Section>
      {resolved.length > 0 && (
        <Section title="Recently resolved">{resolved.map((c, i) => card(c, i, false, true))}</Section>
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

  const card = (c, i) => {
    const ok = c.status === 'approved';
    return (
      <ReqCard key={c.id} i={i} status={c.status} title={c.dealId || '—'}
        chips={<>{c.analyst && <span className="ac-chip">{c.analyst}</span>}{c.client && <span className="ac-chip">{c.client}</span>}</>}
        reason={c.reason} reasonLabel="Your reason:"
        note={c.resolutionNote || (c.status === 'pending' ? 'Waiting for an approver to look at it.' : '')}
        noteLabel={c.resolutionNote ? (ok ? 'Approved. Change to be made:' : 'Rejected. Reason given:') : ''}
        meta={<><span>Submitted {fmtTs(c.proposedAt)}</span>{c.resolvedBy && <span>{ok ? 'Approved' : 'Rejected'} by {c.resolvedBy} · {fmtTs(c.resolvedAt)}</span>}</>} />
    );
  };

  if (myChallenges.length === 0) {
    return (
      <div className="card">
        <div className="empty">You have not disputed any reviews yet. Open a case with an issue on the Dashboard and choose “Dispute this review”.</div>
      </div>
    );
  }

  return (
    <div>
      <div className="ac-tiles">
        <Tile label="Waiting" value={pending.length} tone={pending.length ? 'warn' : undefined} />
        <Tile label="Approved" value={approved.length} tone={approved.length ? 'ok' : undefined} />
        <Tile label="Rejected" value={rejected.length} tone={rejected.length ? 'bad' : undefined} />
      </div>
      {pending.length > 0 && <Section title="Waiting for a decision" count={pending.length}>{pending.map(card)}</Section>}
      {approved.length > 0 && <Section title="Approved" count={0}>{approved.map(card)}</Section>}
      {rejected.length > 0 && <Section title="Rejected" count={0}>{rejected.map(card)}</Section>}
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

  const exceptionsDone = S.exceptions.length - pendingExceptions;
  const disputesDone = (S.challenges || []).length - pendingChallenges;
  const pendingAll = pendingExceptions + pendingChallenges;
  const badge = n => n > 0 && <span className="ac-badge">{n}</span>;
  const goTo = id => setTab(id);

  return (
    <div>
      <div className="ac-tiles">
        <button type="button" className={`ac-tile-btn${pendingAll ? ' hot' : ''}`} onClick={() => goTo(pendingExceptions >= pendingChallenges && pendingExceptions ? 'exceptions' : pendingChallenges ? 'challenge-requests' : 'log')}>
          <Tile label="Needs your decision" value={pendingAll} tone={pendingAll ? 'warn' : 'ok'} sub={pendingAll ? `${pendingExceptions} exception${pendingExceptions === 1 ? '' : 's'} · ${pendingChallenges} dispute${pendingChallenges === 1 ? '' : 's'}` : 'Nothing waiting'} />
        </button>
        <Tile label="Exceptions decided" value={exceptionsDone} sub="Approved or rejected" />
        <Tile label="Disputes decided" value={disputesDone} sub="Approved or rejected" />
        <Tile label="Actions logged" value={getActivityLog().length} sub="In the activity log" />
      </div>

      <div className="tabs">
        <button className={`tab${tab === 'log'  ? ' active' : ''}`} onClick={() => setTab('log')}>Activity log</button>
        <button className={`tab${tab === 'data' ? ' active' : ''}`} onClick={() => setTab('data')}>Reviewer output</button>
        {canApproveExceptions() && <button className={`tab${tab === 'exceptions' ? ' active' : ''}`} onClick={() => setTab('exceptions')}>Exception requests{badge(pendingExceptions)}</button>}
        {canApproveExceptions() && <button className={`tab${tab === 'challenge-requests' ? ' active' : ''}`} onClick={() => setTab('challenge-requests')}>Disputed reviews{badge(pendingChallenges)}</button>}
      </div>

      <div key={tab} className="ac-pane">
        {tab === 'log'                && <ActivityLogTab />}
        {tab === 'data'               && <UserDataTab />}
        {tab === 'exceptions'         && canApproveExceptions() && <ExceptionRequestsTab />}
        {tab === 'challenge-requests' && canApproveExceptions() && <ChallengeRequestsTab />}
      </div>
    </div>
  );
}
