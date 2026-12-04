'use client';
import { useState, useMemo, useRef, useEffect } from 'react';
import SearchableDropdown from '../ui/SearchableDropdown';
import CountUp from '../ui/CountUp';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { verifyMasterPassword } from '../../lib/demoStore';
import { api, renameInDeals } from '../../lib/api';
import { ini } from '../../lib/constants';
import Modal from '../ui/Modal';
import { toast } from '../ui/Toast';

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

const ROLES = {
  admin:  { label: 'Admin',  about: 'Full access: manages users, team and issue types, and decides on requests.' },
  user:   { label: 'User',   about: 'A reviewer. Logs reviews, and edits or deletes their own.' },
  viewer: { label: 'Viewer', about: 'A team leader. Sees results, logs reviews and can dispute a review.' },
};
const IMPACTS = { High: 'bad', Medium: 'warn', Low: 'ok' };

function Search({ value, onChange, placeholder }) {
  return (
    <div className="ac-search" style={{ marginBottom: 0 }}>
      <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.8" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M10.6 10.6L14 14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
      <input type="text" placeholder={placeholder} aria-label={placeholder} value={value} onChange={e => onChange(e.target.value)} />
      {value && <button type="button" aria-label="Clear search" onClick={() => onChange('')}>×</button>}
    </div>
  );
}

function Seg({ value, onChange, options, label }) {
  return (
    <div className="seg" role="group" aria-label={label} style={{ marginBottom: 0 }}>
      {options.map(([id, text]) => <button key={id} className={value === id ? 'active' : ''} aria-pressed={value === id} onClick={() => onChange(id)}>{text}</button>)}
    </div>
  );
}

function ConfirmRemove({ open, title, children, busy, onConfirm, onClose }) {
  return (
    <Modal open={open} onClose={() => !busy && onClose()} title={title}
      footer={<><button className="btn btn-danger" onClick={onConfirm} disabled={busy}>{busy ? 'Removing…' : 'Remove'}</button><button className="btn" onClick={onClose} disabled={busy}>Cancel</button></>}>
      {children}
    </Modal>
  );
}

// ── Issue types ──────────────────────────────────────
function IssueTypeList({ section }) {
  const { S, loadAll } = useData();
  const arr = section === 'quality' ? S.qualityIssueTypes : S.issueTypes;
  const col = section === 'quality' ? 'qualIssueType' : 'accIssueType';

  const [q, setQ]                       = useState('');
  const [impact, setImpact]             = useState('all');
  const [modal, setModal]               = useState(false);
  const [editing, setEditing]           = useState(null);
  const [name, setName]                 = useState('');
  const [desc, setDesc]                 = useState('');
  const [suggestedImpact, setSuggested] = useState('');
  const [isLoginIssue, setIsLoginIssue] = useState(false);
  const [saving, setSaving]             = useState(false);
  const [removing, setRemoving]         = useState(null);
  const [busy, setBusy]                 = useState(false);
  const nameRef = useRef(null);

  useEffect(() => { if (modal) setTimeout(() => nameRef.current?.focus(), 60); }, [modal]);

  const usage = useMemo(() => {
    const m = {};
    S.deals.forEach(d => { if (d[col]) m[d[col]] = (m[d[col]] || 0) + 1; });
    return m;
  }, [S.deals, col]);
  const maxUse = Math.max(1, ...Object.values(usage));

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return arr
      .filter(x => (impact === 'all' || (impact === 'none' ? !x.suggestedImpact : x.suggestedImpact === impact)) && (!t || `${x.name} ${x.desc || ''}`.toLowerCase().includes(t)))
      .sort((a, b) => (usage[b.name] || 0) - (usage[a.name] || 0) || a.name.localeCompare(b.name));
  }, [arr, q, impact, usage]);

  function openAdd() { setEditing(null); setName(''); setDesc(''); setSuggested(''); setIsLoginIssue(false); setModal(true); }
  function openEdit(t) { setEditing(t); setName(t.name || ''); setDesc(t.desc || ''); setSuggested(t.suggestedImpact || ''); setIsLoginIssue(!!t.isLoginIssue); setModal(true); }

  async function save() {
    if (!name.trim()) { toast('Please enter a name.', 'err'); return; }
    setSaving(true);
    const isNew = !editing, newName = name.trim(), oldName = editing?.name;
    const nameChanged = !isNew && oldName && oldName !== newName;
    const action = section === 'quality' ? (isNew ? 'saveQualityIssueType' : 'updateQualityIssueType') : (isNew ? 'saveIssueType' : 'updateIssueType');
    const payload = isNew
      ? { name: newName, desc: desc.trim(), suggestedImpact, isLoginIssue }
      : { id: editing.id, name: newName, desc: desc.trim(), suggestedImpact, isLoginIssue };
    await api({ action, data: JSON.stringify(payload) });
    // Cascade rename to all deals that used the old issue type name
    if (nameChanged) await renameInDeals(col, oldName, { [col]: newName });
    setSaving(false);
    setModal(false);
    toast(nameChanged ? 'Saved. Past reviews were updated too.' : 'Saved.', 'ok');
    loadAll(false);
  }

  async function remove() {
    setBusy(true);
    await api({ action: section === 'quality' ? 'deleteQualityIssueType' : 'deleteIssueType', id: removing.id });
    setBusy(false);
    setRemoving(null);
    toast('Issue type removed.', 'ok');
    loadAll(false);
  }

  const counts = { all: arr.length, High: 0, Medium: 0, Low: 0, none: 0 };
  arr.forEach(x => { counts[x.suggestedImpact || 'none']++; });

  return (
    <>
      <div className="tm-bar">
        <Search value={q} onChange={setQ} placeholder="Search issue types" />
        <Seg label="Impact" value={impact} onChange={setImpact} options={[['all', 'All'], ['High', 'High'], ['Medium', 'Medium'], ['Low', 'Low'], ['none', 'No suggestion']]} />
        <span className="tm-spacer" />
        <button className="btn btn-primary" onClick={openAdd}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          Add issue type
        </button>
      </div>

      {rows.length === 0 ? (
        <div className="card tm-empty">
          {arr.length === 0
            ? <><b>No issue types yet</b><span>Reviewers choose from this list when they find an issue.</span><button className="btn btn-primary" onClick={openAdd}>Add issue type</button></>
            : <><b>Nothing matches</b><button className="btn" onClick={() => { setQ(''); setImpact('all'); }}>Clear filters</button></>}
        </div>
      ) : (
        <div className="st-list" key={impact + (q ? 'q' : '')}>
          {rows.map((t, i) => {
            const n = usage[t.name] || 0;
            return (
              <div key={t.id} className={`st-it ${IMPACTS[t.suggestedImpact] || 'none'}`} style={{ '--d': `${Math.min(i, 12) * 28}ms` }}>
                <div className="st-it-main">
                  <div className="st-it-head">
                    <span className="st-it-name">{t.name}</span>
                    {t.suggestedImpact
                      ? <span className={`rep-chip ${IMPACTS[t.suggestedImpact]}`}>{t.suggestedImpact} impact</span>
                      : <span className="ac-chip">No suggested impact</span>}
                  </div>
                  <p className="st-it-desc">{t.desc || 'No description yet. Add guidance so reviewers know when to use it.'}</p>
                </div>
                <div className="st-it-use" title={`${n} reviews use this type`}>
                  <b>{n}</b><span>{n === 1 ? 'review' : 'reviews'}</span>
                  <div className="tm-meter"><i style={{ width: `${(n / maxUse) * 100}%` }} /></div>
                </div>
                <div className="tm-actions st-it-act">
                  <button className="btn btn-sm" onClick={() => openEdit(t)}>Edit</button>
                  <button className="btn btn-sm btn-ghost tm-rm" onClick={() => setRemoving(t)}>Remove</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={modal} onClose={() => setModal(false)} title={editing ? 'Edit issue type' : 'Add issue type'}
        footer={<><button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button><button className="btn" onClick={() => setModal(false)}>Cancel</button></>}>
        <label htmlFor="it-name">Name *</label>
        <input id="it-name" ref={nameRef} value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), save())} placeholder="e.g. Incorrect decision" />
        <label>Suggested impact level</label>
        <div className="st-impacts" role="group" aria-label="Suggested impact">
          {[['', 'None', ''], ['Low', 'Low', 'ok'], ['Medium', 'Medium', 'warn'], ['High', 'High', 'bad']].map(([v, l, c]) => (
            <button key={l} type="button" className={`${c}${suggestedImpact === v ? ' on' : ''}`} aria-pressed={suggestedImpact === v} onClick={() => setSuggested(v)}>{l}</button>
          ))}
        </div>
        <p className="tm-note" style={{ marginTop: 6 }}>The review form suggests this level when a reviewer picks the type.</p>
        <label htmlFor="it-desc">Description / guidance</label>
        <textarea id="it-desc" value={desc} onChange={e => setDesc(e.target.value)} placeholder="Explain when to use this type and what to look for…" rows={3} />
        {editing && usage[editing.name] > 0 && <p className="tm-note">Renaming also updates the {plural(usage[editing.name], 'review')} that use it.</p>}
      </Modal>

      <ConfirmRemove open={!!removing} title={removing ? `Remove “${removing.name}”?` : ''} busy={busy} onConfirm={remove} onClose={() => setRemoving(null)}>
        {removing && (usage[removing.name]
          ? <p className="tm-warn">{plural(usage[removing.name], 'past review')} already use this type. They keep it, but reviewers can no longer choose it.</p>
          : <p style={{ fontSize: 14, color: 'var(--text2)', lineHeight: 1.6 }}>No reviews use this type, so nothing else is affected.</p>)}
      </ConfirmRemove>
    </>
  );
}

// ── Users ────────────────────────────────────────────
function UsersList() {
  const { S, loadAll }  = useData();
  const { currentUser } = useAuth();

  const [q, setQ]                   = useState('');
  const [roleF, setRoleF]           = useState('all');
  const [modal, setModal]           = useState(false);
  const [editing, setEditing]       = useState(null);
  const [name, setName]             = useState('');
  const [username, setUsername]     = useState('');
  const [password, setPassword]     = useState('');
  const [showPw, setShowPw]         = useState(false);
  const [role, setRole]             = useState('user');
  const [department, setDept]       = useState('QA');
  const [canApprove, setCanApprove] = useState(false);
  const [saving, setSaving]         = useState(false);
  const [pwModal, setPwModal]       = useState(false);
  const [verifyPw, setVerifyPw]     = useState('');
  const [verifying, setVerifying]   = useState(false);
  const [removing, setRemoving]     = useState(null);
  const [busy, setBusy]             = useState(false);
  const nameRef = useRef(null);

  useEffect(() => { if (modal) setTimeout(() => nameRef.current?.focus(), 60); }, [modal]);

  const counts = useMemo(() => {
    const c = { all: S.users.length, admin: 0, user: 0, viewer: 0 };
    S.users.forEach(u => { c[u.role in ROLES ? u.role : 'user']++; });
    return c;
  }, [S.users]);

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    const order = { admin: 0, user: 1, viewer: 2 };
    return S.users
      .filter(u => (roleF === 'all' || (u.role in ROLES ? u.role : 'user') === roleF) && (!t || `${u.name} ${u.username}`.toLowerCase().includes(t)))
      .sort((a, b) => (order[a.role] ?? 1) - (order[b.role] ?? 1) || (a.name || '').localeCompare(b.name || ''));
  }, [S.users, q, roleF]);

  const reviewsBy = useMemo(() => {
    const m = {};
    S.deals.forEach(d => { if (d.submittedBy) m[d.submittedBy] = (m[d.submittedBy] || 0) + 1; });
    return m;
  }, [S.deals]);

  const isMe = u => currentUser && String(u.id) === String(currentUser.id);

  function openAdd() { setEditing(null); setName(''); setUsername(''); setPassword(''); setShowPw(false); setRole('user'); setDept('QA'); setCanApprove(false); setModal(true); }
  function openEdit(u) { setEditing(u); setName(u.name || ''); setUsername(u.username || ''); setPassword(''); setShowPw(false); setRole(u.role || 'user'); setDept(u.department || 'QA'); setCanApprove(u.canApproveExceptions || false); setModal(true); }

  function toggleApprove() {
    if (!canApprove) { setVerifyPw(''); setPwModal(true); } else setCanApprove(false);
  }
  async function confirmEnableApprove() {
    if (!verifyPw.trim()) { toast('Enter your password.', 'err'); return; }
    setVerifying(true);
    const res = await verifyMasterPassword(verifyPw);
    setVerifying(false);
    if (res.valid) { setCanApprove(true); setPwModal(false); toast('Permission enabled.', 'ok'); }
    else toast('Incorrect password.', 'err');
  }

  async function save() {
    if (!name.trim() || !username.trim()) { toast('Please fill in name and username.', 'err'); return; }
    if (!editing && !password) { toast('Please set a password.', 'err'); return; }
    setSaving(true);
    const isNew = !editing;
    const payload = isNew
      ? { name: name.trim(), username: username.trim(), password, role, department, canApproveExceptions: canApprove && role === 'admin' }
      : { id: editing.id, name: name.trim(), username: username.trim(), password, role, department, canApproveExceptions: canApprove && role === 'admin' };
    const res = await api({ action: isNew ? 'saveUser' : 'updateUser', data: JSON.stringify(payload) });
    setSaving(false);
    if (res.success !== false) { setModal(false); toast('User saved.', 'ok'); loadAll(false); }
    else toast('Error: ' + (res.error || 'Could not save.'), 'err');
  }

  function askRemove(u) {
    if (isMe(u)) { toast("You can't remove your own account.", 'err'); return; }
    setRemoving(u);
  }
  async function remove() {
    setBusy(true);
    await api({ action: 'deleteUser', id: removing.id });
    setBusy(false);
    setRemoving(null);
    toast('User removed.', 'ok');
    loadAll(false);
  }

  return (
    <>
      <div className="st-roles">
        {Object.entries(ROLES).map(([id, r]) => (
          <div key={id} className={`st-role-info ${id}`}><b>{r.label}</b><span>{r.about}</span></div>
        ))}
      </div>

      <div className="tm-bar">
        <Search value={q} onChange={setQ} placeholder="Search by name or username" />
        <Seg label="Role" value={roleF} onChange={setRoleF} options={[['all', `All ${counts.all}`], ['admin', `Admins ${counts.admin}`], ['user', `Users ${counts.user}`], ['viewer', `Viewers ${counts.viewer}`]]} />
        <span className="tm-spacer" />
        <button className="btn btn-primary" onClick={openAdd}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          Add user
        </button>
      </div>

      {rows.length === 0 ? (
        <div className="card tm-empty"><b>{S.users.length ? 'No users match' : 'No users yet'}</b>{S.users.length > 0 && <button className="btn" onClick={() => { setQ(''); setRoleF('all'); }}>Clear filters</button>}</div>
      ) : (
        <div className="tm-grid" key={roleF + (q ? 'q' : '')}>
          {rows.map((u, i) => {
            const r = u.role in ROLES ? u.role : 'user';
            return (
              <div key={u.id} className="tm-card" style={{ '--d': `${Math.min(i, 12) * 28}ms` }}>
                <div className="tm-top">
                  <span className={`tm-av ${r === 'admin' ? 'tl' : ''}`}>{ini(u.name || u.username)}</span>
                  <div className="tm-id">
                    <div className="tm-name">{u.name}{isMe(u) && <span className="st-you">You</span>}</div>
                    <div className="tm-sub">@{u.username}</div>
                  </div>
                </div>
                <div className="tm-chips">
                  <span className={`st-role ${r}`}>{ROLES[r].label}</span>
                  {r !== 'viewer' && <span className="ac-chip">{u.department === 'Management' ? 'Management' : 'QA'}</span>}
                  {u.canApproveExceptions && <span className="st-role approve">Can approve requests</span>}
                </div>
                <div className="tm-stats">
                  <div><b>{reviewsBy[u.name] || 0}</b><span>reviews logged</span></div>
                </div>
                <div className="tm-actions">
                  <button className="btn btn-sm" onClick={() => openEdit(u)}>Edit</button>
                  {!isMe(u) && <button className="btn btn-sm btn-ghost tm-rm" onClick={() => askRemove(u)}>Remove</button>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={modal} onClose={() => setModal(false)} title={editing ? 'Edit user' : 'Add user'}
        footer={<><button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button><button className="btn" onClick={() => setModal(false)}>Cancel</button></>}>
        <label htmlFor="u-name">Full name *</label>
        <input id="u-name" ref={nameRef} value={name} onChange={e => setName(e.target.value)} placeholder="e.g. John Smith" />
        <label htmlFor="u-user">Username *</label>
        <input id="u-user" value={username} onChange={e => setUsername(e.target.value)} placeholder="e.g. jsmith" autoComplete="off" />
        <label htmlFor="u-pw">{editing ? 'New password (leave blank to keep the current one)' : 'Password *'}</label>
        <div className="st-pw">
          <input id="u-pw" type={showPw ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), save())} placeholder="Password" autoComplete="new-password" />
          <button type="button" onClick={() => setShowPw(s => !s)} aria-label={showPw ? 'Hide password' : 'Show password'}>{showPw ? 'Hide' : 'Show'}</button>
        </div>

        <label>Role</label>
        <div className="st-rolepick" role="group" aria-label="Role">
          {Object.entries(ROLES).map(([id, r]) => (
            <button key={id} type="button" className={`opt-card${role === id ? ' on' : ''}`} aria-pressed={role === id} onClick={() => setRole(id)}>
              <span className="opt-title">{r.label}</span>
              <span className="st-rolepick-t">{r.about}</span>
            </button>
          ))}
        </div>

        {role !== 'viewer' && (<>
          <label>Department</label>
          <Seg label="Department" value={department} onChange={setDept} options={[['QA', 'QA'], ['Management', 'Management']]} />
        </>)}

        {role === 'admin' && <div className="st-perm">
          <div>
            <b>Can approve KPI exceptions</b>
            <span>Receives exception requests and can approve or reject them. Needs the master password to turn on.</span>
          </div>
          <button type="button" role="switch" aria-checked={canApprove} aria-label="Can approve KPI exceptions" className={`st-switch${canApprove ? ' on' : ''}`} onClick={toggleApprove}><i /></button>
        </div>}
      </Modal>

      <Modal open={pwModal} onClose={() => setPwModal(false)} title="Confirm your identity"
        footer={<><button className="btn btn-primary" onClick={confirmEnableApprove} disabled={verifying}>{verifying ? 'Verifying…' : 'Confirm'}</button><button className="btn" onClick={() => setPwModal(false)}>Cancel</button></>}>
        <div style={{ fontSize: 13, color: 'var(--text3)', marginBottom: '1rem' }}>Enter your admin password to enable exception approval for this user.</div>
        <label>Master password</label>
        <input type="password" value={verifyPw} onChange={e => setVerifyPw(e.target.value)} onKeyDown={e => e.key === 'Enter' && confirmEnableApprove()} placeholder="Master password (demo: demo123)" autoFocus />
      </Modal>

      <ConfirmRemove open={!!removing} title={removing ? `Remove ${removing.name}?` : ''} busy={busy} onConfirm={remove} onClose={() => setRemoving(null)}>
        <p style={{ fontSize: 14, color: 'var(--text2)', lineHeight: 1.6 }}>They will no longer be able to sign in. Reviews they logged stay in the portal.</p>
      </ConfirmRemove>
    </>
  );
}

// ── Main Settings Component ──────────────────────────
export default function Settings() {
  const { S } = useData();
  const [tab, setTab] = useState('users');

  const tabs = [
    { id: 'users',  label: 'Users',       count: S.users.length,      hint: 'Who can sign in and what they can do' },
    { id: 'acc-it', label: 'Issue types', count: S.issueTypes.length, hint: 'What reviewers can choose when they find a problem' },
  ];

  return (
    <>
      <div className="tm-tabs two" role="tablist" aria-label="Settings">
        {tabs.map(t => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={`tm-tab${tab === t.id ? ' on' : ''}`} onClick={() => setTab(t.id)}>
            <span className="tm-tab-n"><CountUp value={t.count} /></span>
            <span className="tm-tab-t">{t.label}</span>
            <span className="tm-tab-h">{t.hint}</span>
          </button>
        ))}
      </div>
      <div key={tab} className="ac-pane">
        {tab === 'acc-it' && <IssueTypeList section="accuracy" />}
        {tab === 'users'  && <UsersList />}
      </div>
    </>
  );
}
