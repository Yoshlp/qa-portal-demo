'use client';
import { useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { useData } from '../../hooks/useData';
import { verifyMasterPassword } from '../../lib/demoStore';
import { api, renameInDeals } from '../../lib/api';
import { ini } from '../../lib/constants';
import Modal from '../ui/Modal';
import { toast } from '../ui/Toast';

// ── Issue Types Tab ──────────────────────────────────
function IssueTypeList({ section }) {
  const { S, loadAll } = useData();
  const arr = section === 'quality' ? S.qualityIssueTypes : S.issueTypes;

  const [modal, setModal]               = useState(false);
  const [editing, setEditing]           = useState(null);
  const [name, setName]                 = useState('');
  const [desc, setDesc]                 = useState('');
  const [suggestedImpact, setSuggested]   = useState('');
  const [isLoginIssue, setIsLoginIssue]   = useState(false);
  const [saving, setSaving]               = useState(false);

  function openAdd() {
    setEditing(null); setName(''); setDesc(''); setSuggested(''); setIsLoginIssue(false); setModal(true);
  }
  function openEdit(t) {
    setEditing(t); setName(t.name || ''); setDesc(t.desc || ''); setSuggested(t.suggestedImpact || ''); setIsLoginIssue(!!t.isLoginIssue); setModal(true);
  }

  async function save() {
    if (!name.trim()) { toast('Please enter a name.', 'err'); return; }
    setSaving(true);
    const isNew    = !editing;
    const newName  = name.trim();
    const oldName  = editing?.name;
    const nameChanged = !isNew && oldName && oldName !== newName;

    const action  = section === 'quality'
      ? (isNew ? 'saveQualityIssueType'   : 'updateQualityIssueType')
      : (isNew ? 'saveIssueType'          : 'updateIssueType');
    const payload = isNew
      ? { name: newName, desc: desc.trim(), suggestedImpact, isLoginIssue }
      : { id: editing.id, name: newName, desc: desc.trim(), suggestedImpact, isLoginIssue };

    await api({ action, data: JSON.stringify(payload) });

    // Cascade rename to all deals that used the old issue type name
    if (nameChanged) {
      const dealColumn = section === 'quality' ? 'qualIssueType' : 'accIssueType';
      await renameInDeals(dealColumn, oldName, { [dealColumn]: newName });
    }

    setSaving(false);
    setModal(false);
    toast(nameChanged ? 'Saved and updated all deals.' : 'Saved.', 'ok');
    loadAll(false);
  }

  async function remove(t) {
    if (!confirm(`Remove "${t.name}"?`)) return;
    const action = section === 'quality' ? 'deleteQualityIssueType' : 'deleteIssueType';
    await api({ action, id: t.id });
    toast('Removed.', 'ok');
    loadAll(false);
  }

  const label = section === 'quality' ? 'Quality' : 'Accuracy';

  return (
    <>
      <div className="card">
        <div className="sh" style={{ marginBottom: '.75rem' }}>
          <div style={{ fontSize: 14, fontWeight: 500 }}>{label} issue types</div>
          <button className="btn btn-sm btn-primary" onClick={openAdd}>+ Add type</button>
        </div>

        {arr.length === 0 ? (
          <div className="empty">No issue types defined.</div>
        ) : arr.map(t => (
          <div key={t.id} style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid var(--border4)', gap: '1rem' }}>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                <span style={{ fontWeight: 600, fontSize: 14, color: 'var(--text1)' }}>{t.name}</span>
                {t.suggestedImpact && (
                  <span className={`badge ${t.suggestedImpact === 'High' ? 'b-red' : t.suggestedImpact === 'Medium' ? 'b-amber' : t.suggestedImpact === 'Low' ? 'b-green' : 'b-gray'}`}>
                    {t.suggestedImpact}
                  </span>
                )}
                {t.isLoginIssue && (
                  <span className="badge b-teal">Login Issue</span>
                )}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text4)' }}>{t.desc || 'No description.'}</div>
            </div>
            <div className="ra" style={{ flexShrink: 0 }}>
              <button className="btn btn-sm" onClick={() => openEdit(t)}>Edit</button>
              <button className="btn btn-sm btn-danger" onClick={() => remove(t)}>Remove</button>
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={modal}
        onClose={() => setModal(false)}
        title={`${editing ? 'Edit' : 'Add'} ${label.toLowerCase()} issue type`}
        footer={
          <>
            <button className="btn btn-primary" onClick={save} disabled={saving}>
              {saving ? 'Saving...' : 'Save'}
            </button>
            <button className="btn" onClick={() => setModal(false)}>Cancel</button>
          </>
        }
      >
        <label>Name *</label>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="Issue type name" />
        <label>Suggested impact level</label>
        <select value={suggestedImpact} onChange={e => setSuggested(e.target.value)}>
          <option value="">— No suggestion —</option>
          <option value="Low">Low</option>
          <option value="Medium">Medium</option>
          <option value="High">High</option>
          <option value="N/A">N/A</option>
        </select>
        <label>Description / guidance</label>
        <textarea value={desc} onChange={e => setDesc(e.target.value)} placeholder="Explain when to use this type and what to look for…" rows={3} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8 }}>
          <input
            type="checkbox"
            id="isLoginIssue"
            checked={isLoginIssue}
            onChange={e => setIsLoginIssue(e.target.checked)}
            style={{ width: 16, height: 16, cursor: 'pointer' }}
          />
          <label htmlFor="isLoginIssue" style={{ margin: 0, cursor: 'pointer', fontSize: 13, color: 'var(--text2)' }}>
            Login Issue — only visible when submission type is <strong>Login QA</strong>
          </label>
        </div>
      </Modal>
    </>
  );
}

// ── Users Tab ────────────────────────────────────────
function UsersList() {
  const { S, loadAll }  = useData();
  const { currentUser } = useAuth();

  const [modal, setModal]             = useState(false);
  const [editing, setEditing]         = useState(null);
  const [name, setName]               = useState('');
  const [username, setUsername]       = useState('');
  const [password, setPassword]       = useState('');
  const [role, setRole]               = useState('user');
  const [department, setDept]         = useState('QA');
  const [canApprove, setCanApprove]   = useState(false);
  const [saving, setSaving]           = useState(false);

  // Password verification modal for enabling canApproveExceptions
  const [pwModal, setPwModal]         = useState(false);
  const [verifyPw, setVerifyPw]       = useState('');
  const [verifying, setVerifying]     = useState(false);

  function openAdd() {
    setEditing(null); setName(''); setUsername(''); setPassword(''); setRole('user'); setDept('QA'); setCanApprove(false); setModal(true);
  }
  function openEdit(u) {
    setEditing(u); setName(u.name || ''); setUsername(u.username || ''); setPassword(''); setRole(u.role || 'user'); setDept(u.department || 'QA'); setCanApprove(u.canApproveExceptions || false); setModal(true);
  }

  function handleCanApproveToggle() {
    if (!canApprove) {
      // Trying to enable — require password verification
      setVerifyPw('');
      setPwModal(true);
    } else {
      setCanApprove(false);
    }
  }

  async function confirmEnableApprove() {
    if (!verifyPw.trim()) { toast('Enter your password.', 'err'); return; }
    setVerifying(true);
    const res = await verifyMasterPassword(verifyPw);
    setVerifying(false);
    if (res.valid) {
      setCanApprove(true);
      setPwModal(false);
      toast('Permission enabled.', 'ok');
    } else {
      toast('Incorrect password.', 'err');
    }
  }

  async function save() {
    if (!name.trim() || !username.trim()) { toast('Please fill in name and username.', 'err'); return; }
    if (!editing && !password) { toast('Please set a password.', 'err'); return; }
    setSaving(true);
    const isNew   = !editing;
    const payload = isNew
      ? { name: name.trim(), username: username.trim(), password, role, department, canApproveExceptions: canApprove }
      : { id: editing.id, name: name.trim(), username: username.trim(), password, role, department, canApproveExceptions: canApprove };
    const res = await api({ action: isNew ? 'saveUser' : 'updateUser', data: JSON.stringify(payload) });
    setSaving(false);
    if (res.success !== false) {
      setModal(false);
      toast('User saved.', 'ok');
      loadAll(false);
    } else {
      toast('Error: ' + (res.error || 'Could not save.'), 'err');
    }
  }

  async function remove(u) {
    if (currentUser && String(u.id) === String(currentUser.id)) {
      toast("You can't remove your own account.", 'err');
      return;
    }
    if (!confirm('Remove this user?')) return;
    await api({ action: 'deleteUser', id: u.id });
    toast('User removed.', 'ok');
    loadAll(false);
  }

  return (
    <>
      <div className="sh" style={{ marginBottom: '.5rem' }}>
        <div style={{ fontSize: 14, fontWeight: 500 }}>Portal users</div>
        <button className="btn btn-sm btn-primary" onClick={openAdd}>+ Add user</button>
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th><th>Username</th><th>Role</th><th>Department</th><th>Permissions</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {S.users.length === 0 ? (
                <tr><td colSpan={4} className="empty">No users yet.</td></tr>
              ) : S.users.map(u => (
                <tr key={u.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div className="av">{ini(u.name || u.username)}</div>
                      {u.name}
                    </div>
                  </td>
                  <td><code style={{ fontSize: 13 }}>{u.username}</code></td>
                  <td>
                    {u.role === 'admin'
                      ? <span className="badge b-blue">Admin</span>
                      : u.role === 'viewer'
                      ? <span className="badge b-teal">Viewer</span>
                      : <span className="badge b-gray">User</span>}
                  </td>
                  <td>
                    {u.department === 'Logins QA'
                      ? <span className="badge b-teal">Logins QA</span>
                      : (u.department || 'QA') === 'Logins'
                      ? <span className="badge b-amber">Logins</span>
                      : u.department === 'Management'
                      ? <span className="badge b-purple">Management</span>
                      : u.department === 'Hybrid'
                      ? <span className="badge b-green">Hybrid</span>
                      : <span className="badge b-gray">QA</span>}
                  </td>
                  <td>
                    {u.canApproveExceptions
                      ? <span className="badge" style={{ background: '#ede9fe', color: '#5b21b6', border: '1px solid #c4b5fd' }}>Exception approver</span>
                      : <span style={{ fontSize: 12, color: 'var(--text4)' }}>—</span>}
                  </td>
                  <td>
                    <div className="ra">
                      <button className="btn btn-sm" onClick={() => openEdit(u)}>Edit</button>
                      <button className="btn btn-sm btn-danger" onClick={() => remove(u)}>Remove</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="hint" style={{ marginTop: '.5rem' }}>
        Admins have full access. Regular users can submit, edit and delete their own deals.
      </div>

      <Modal
        open={modal}
        onClose={() => setModal(false)}
        title={editing ? 'Edit user' : 'Add user'}
        footer={
          <>
            <button className="btn btn-primary" onClick={save} disabled={saving}>
              {saving ? 'Saving...' : 'Save'}
            </button>
            <button className="btn" onClick={() => setModal(false)}>Cancel</button>
          </>
        }
      >
        <label>Full name *</label>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. John Smith" />
        <label>Username *</label>
        <input value={username} onChange={e => setUsername(e.target.value)} placeholder="e.g. jsmith" />
        <label>{editing ? 'New password (leave blank to keep current)' : 'Password *'}</label>
        <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Password" />
        <label>Role</label>
        <select value={role} onChange={e => setRole(e.target.value)}>
          <option value="user">User</option>
          <option value="admin">Admin</option>
          <option value="viewer">Viewer</option>
        </select>
        {role !== 'viewer' && (<>
        <label>Department</label>
        <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
          {['QA', 'Logins', 'Hybrid', 'Management', 'Logins QA'].map(d => (
            <button
              key={d}
              type="button"
              onClick={() => setDept(d)}
              style={{
                flex: 1, padding: '8px 0', borderRadius: 8, fontFamily: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer', transition: 'all .15s',
                border: `2px solid ${department === d ? '#1a56db' : 'var(--border2)'}`,
                background: department === d ? 'rgba(26,86,219,0.08)' : 'var(--bg2)',
                color: department === d ? '#1a56db' : 'var(--text3)',
              }}
            >
              {d}
            </button>
          ))}
        </div>
        </>)}
        <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--border3)' }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text4)', textTransform: 'uppercase', letterSpacing: '.3px', marginBottom: '.5rem' }}>
            Permissions
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '.5rem .75rem', background: 'var(--bg2)', borderRadius: 8 }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text1)' }}>Can approve KPI exceptions</div>
              <div style={{ fontSize: 11, color: 'var(--text4)', marginTop: 2 }}>Receives exception requests and can approve or reject them</div>
            </div>
            <button
              type="button"
              onClick={handleCanApproveToggle}
              style={{
                width: 44, height: 24, borderRadius: 999, border: 'none', cursor: 'pointer', transition: 'background .2s', flexShrink: 0,
                background: canApprove ? '#5b21b6' : 'var(--border2)',
                position: 'relative',
              }}
            >
              <span style={{
                position: 'absolute', top: 3, left: canApprove ? 22 : 3, width: 18, height: 18,
                borderRadius: '50%', background: '#fff', transition: 'left .2s',
              }} />
            </button>
          </div>
        </div>
      </Modal>

      {/* Password verification modal */}
      <Modal
        open={pwModal}
        onClose={() => setPwModal(false)}
        title="Confirm your identity"
        footer={
          <>
            <button className="btn btn-primary" onClick={confirmEnableApprove} disabled={verifying}>
              {verifying ? 'Verifying...' : 'Confirm'}
            </button>
            <button className="btn" onClick={() => setPwModal(false)}>Cancel</button>
          </>
        }
      >
        <div style={{ fontSize: 13, color: 'var(--text3)', marginBottom: '1rem' }}>
          Enter your admin password to enable exception approval for this user.
        </div>
        <label>Master password</label>
        <input
          type="password"
          value={verifyPw}
          onChange={e => setVerifyPw(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && confirmEnableApprove()}
          placeholder="Master password (demo: demo123)"
          autoFocus
        />
      </Modal>
    </>
  );
}

// ── Main Settings Component ──────────────────────────
export default function Settings() {
  const [tab, setTab] = useState('acc-it');

  const tabs = [
    { id: 'acc-it', label: 'Accuracy issue types' },
    { id: 'q-it',   label: 'Quality issue types' },
    { id: 'users',  label: 'Users' },
  ];

  return (
    <>
      <div className="sh"><div className="stitle">Settings</div></div>

      <div className="tabs">
        {tabs.map(t => (
          <button
            key={t.id}
            className={`tab${tab === t.id ? ' active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'acc-it' && <IssueTypeList section="accuracy" />}
      {tab === 'q-it'   && <IssueTypeList section="quality" />}
      {tab === 'users'  && <UsersList />}
    </>
  );
}
