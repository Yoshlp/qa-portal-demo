'use client';
import { useState, useMemo } from 'react';
import { useData } from '../../hooks/useData';
import { api, renameInDeals } from '../../lib/api';
import { ini } from '../../lib/constants';
import Modal from '../ui/Modal';
import SearchableDropdown from '../ui/SearchableDropdown';
import { toast } from '../ui/Toast';

// ── Clients Tab ──────────────────────────────────────
function ClientsTab() {
  const { S, loadAll } = useData();
  const [search, setSearch]     = useState('');
  const [modal, setModal]       = useState(false);
  const [editing, setEditing]   = useState(null);
  const [name, setName]         = useState('');
  const [tl, setTl]             = useState('');
  const [saving, setSaving]     = useState(false);
  const [selected, setSelected] = useState(new Set());
  const [deleting, setDeleting] = useState(false);

  const tlOptions = S.teamLeaders.map(t => t.name).sort();

  const filtered = useMemo(() =>
    S.clients.filter(c =>
      !search ||
      (c.name || '').toLowerCase().includes(search.toLowerCase()) ||
      (c.tl   || '').toLowerCase().includes(search.toLowerCase())
    ), [S.clients, search]);

  const allSelected = filtered.length > 0 && filtered.every(c => selected.has(c.id));

  function toggleAll() {
    if (allSelected) {
      setSelected(new Set());
    } else {
      setSelected(new Set(filtered.map(c => c.id)));
    }
  }

  function toggleOne(id) {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function openAdd() {
    setEditing(null); setName(''); setTl(''); setModal(true);
  }
  function openEdit(c) {
    setEditing(c); setName(c.name || ''); setTl(c.tl || ''); setModal(true);
  }

  async function save() {
    if (!name.trim() || !tl) { toast('Please fill in all fields.', 'err'); return; }
    setSaving(true);
    const isNew   = !editing;
    const newName = name.trim();
    const oldName = editing?.name;
    const oldTl   = editing?.tl;

    await api({
      action: isNew ? 'saveClient' : 'updateClient',
      data: JSON.stringify(isNew ? { name: newName, tl } : { id: editing.id, name: newName, tl }),
    });

    if (!isNew) {
      if (oldName && oldName !== newName) {
        await renameInDeals('client', oldName, { client: newName, tl });
      }
      if (oldTl && oldTl !== tl) {
        await renameInDeals('client', newName, { tl });
      }
    }

    setSaving(false);
    setModal(false);
    toast(isNew ? 'Client added.' : 'Client updated.', 'ok');
    loadAll(false);
  }

  async function remove(c) {
    const dealCount = S.deals.filter(d => d.client === c.name).length;
    let msg = `Remove client "${c.name}"?`;
    if (dealCount > 0)
      msg += `\n\nWARNING: This will also permanently delete ${dealCount} deal${dealCount !== 1 ? 's' : ''} associated with this client. This cannot be undone.`;
    if (!confirm(msg)) return;

    const deleteOps = S.deals
      .filter(d => d.client === c.name)
      .map(d => api({ action: 'deleteDeal', id: d.id }));
    await Promise.all(deleteOps);
    await api({ action: 'deleteClient', id: c.id });
    toast(`Client and ${dealCount} deal${dealCount !== 1 ? 's' : ''} removed.`, 'ok');
    loadAll(false);
  }

  async function deleteSelected() {
    const toDelete = S.clients.filter(c => selected.has(c.id));
    const totalDeals = toDelete.reduce((sum, c) =>
      sum + S.deals.filter(d => d.client === c.name).length, 0);
    let msg = `Remove ${toDelete.length} client${toDelete.length !== 1 ? 's' : ''}?`;
    if (totalDeals > 0)
      msg += `\n\nWARNING: This will also permanently delete ${totalDeals} deal${totalDeals !== 1 ? 's' : ''} associated with these clients. This cannot be undone.`;
    if (!confirm(msg)) return;

    setDeleting(true);
    for (const c of toDelete) {
      const dealOps = S.deals
        .filter(d => d.client === c.name)
        .map(d => api({ action: 'deleteDeal', id: d.id }));
      await Promise.all(dealOps);
      await api({ action: 'deleteClient', id: c.id });
    }
    setDeleting(false);
    setSelected(new Set());
    toast(`${toDelete.length} client${toDelete.length !== 1 ? 's' : ''} and ${totalDeals} deal${totalDeals !== 1 ? 's' : ''} removed.`, 'ok');
    loadAll(false);
  }

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '.75rem', gap: '.75rem', flexWrap: 'wrap' }}>
        <div className="search-bar" style={{ flex: 1, minWidth: 180, maxWidth: 320 }}>
          <span>🔍</span>
          <input type="text" placeholder="Search clients or leaders..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <button className="btn btn-sm btn-primary" onClick={openAdd}>+ Add client</button>
      </div>

      {selected.size > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: '.75rem', background: 'var(--bg3)', borderRadius: 8, padding: '8px 12px' }}>
          <span style={{ fontSize: 13, color: 'var(--text2)', flex: 1 }}>{selected.size} selected</span>
          <button className="btn btn-sm btn-danger" onClick={deleteSelected} disabled={deleting}>
            {deleting ? 'Deleting...' : 'Delete selected'}
          </button>
          <button className="btn btn-sm" onClick={() => setSelected(new Set())} style={{ color: 'var(--text4)' }}>
            Clear
          </button>
        </div>
      )}

      <div className="card" style={{ padding: 0 }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th style={{ width: 36 }}>
                  <input type="checkbox" checked={allSelected} onChange={toggleAll} />
                </th>
                <th>Client</th><th>Team leader</th><th>Deals</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={5} className="empty">No clients match.</td></tr>
              ) : filtered.map(c => {
                const dealCount = S.deals.filter(d => d.client === c.name).length;
                return (
                  <tr key={c.id}>
                    <td>
                      <input type="checkbox" checked={selected.has(c.id)} onChange={() => toggleOne(c.id)} />
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div className="av">{ini(c.name)}</div>{c.name}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div className="av" style={{ background: '#e8f5e9', color: '#2e7d32' }}>{ini(c.tl)}</div>
                        {c.tl || '—'}
                      </div>
                    </td>
                    <td style={{ color: 'var(--text3)', fontSize: 13 }}>{dealCount}</td>
                    <td>
                      <div className="ra">
                        <button className="btn btn-sm" onClick={() => openEdit(c)}>Edit</button>
                        <button className="btn btn-sm btn-danger" onClick={() => remove(c)}>Remove</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={modal}
        onClose={() => setModal(false)}
        title={editing ? 'Edit client' : 'Add client'}
        footer={
          <>
            <button className="btn btn-primary" onClick={save} disabled={saving}>
              {saving ? 'Saving...' : 'Save'}
            </button>
            <button className="btn" onClick={() => setModal(false)}>Cancel</button>
          </>
        }
      >
        <label>Client name *</label>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Nitro" />
        <label>Team leader *</label>
        <SearchableDropdown
          options={tlOptions}
          value={tl}
          onChange={setTl}
          placeholder="Select team leader"
          allowBlank={false}
        />
      </Modal>
    </>
  );
}

// ── Team Leaders Tab ─────────────────────────────────
function TeamLeadersTab() {
  const { S, loadAll } = useData();
  const [search, setSearch]     = useState('');
  const [modal, setModal]       = useState(false);
  const [editing, setEditing]   = useState(null);
  const [name, setName]         = useState('');
  const [saving, setSaving]     = useState(false);
  const [selected, setSelected] = useState(new Set());
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() =>
    S.teamLeaders.filter(t =>
      !search || (t.name || '').toLowerCase().includes(search.toLowerCase())
    ), [S.teamLeaders, search]);

  const allSelected = filtered.length > 0 && filtered.every(t => selected.has(t.id));

  function toggleAll() {
    if (allSelected) {
      setSelected(new Set());
    } else {
      setSelected(new Set(filtered.map(t => t.id)));
    }
  }

  function toggleOne(id) {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function openAdd() { setEditing(null); setName(''); setModal(true); }
  function openEdit(t) { setEditing(t); setName(t.name || ''); setModal(true); }

  async function save() {
    if (!name.trim()) { toast('Please enter a name.', 'err'); return; }
    setSaving(true);
    const isNew   = !editing;
    const newName = name.trim();
    const oldName = editing?.name;

    await api({
      action: isNew ? 'saveTeamLeader' : 'updateTeamLeader',
      data: JSON.stringify(isNew ? { name: newName } : { id: editing.id, name: newName }),
    });

    if (!isNew && oldName && oldName !== newName) {
      const clientsToUpdate = S.clients.filter(c => c.tl === oldName);
      await Promise.all(
        clientsToUpdate.map(c =>
          api({ action: 'updateClient', data: JSON.stringify({ id: c.id, name: c.name, tl: newName }) })
        )
      );
      await renameInDeals('tl', oldName, { tl: newName });

      // Same person is often listed as both TL and Analyst — keep the two in sync
      const linkedAnalyst = S.analysts.find(a => a.name === oldName);
      if (linkedAnalyst) {
        await api({ action: 'updateAnalyst', data: JSON.stringify({ id: linkedAnalyst.id, name: newName, isLoginTeam: linkedAnalyst.isLoginTeam || false }) });
        await renameInDeals('analyst', oldName, { analyst: newName });
      }
    }

    setSaving(false);
    setModal(false);
    toast('Saved.', 'ok');
    loadAll(false);
  }

  async function remove(t) {
    const clientCount = S.clients.filter(c => c.tl === t.name).length;
    let msg = `Remove team leader "${t.name}"?`;
    if (clientCount > 0)
      msg += `\n\n${clientCount} client(s) will lose their team leader assignment.`;
    if (!confirm(msg)) return;
    await api({ action: 'deleteTeamLeader', id: t.id });
    toast('Team leader removed.', 'ok');
    loadAll(false);
  }

  async function deleteSelected() {
    const toDelete = S.teamLeaders.filter(t => selected.has(t.id));
    const totalClients = toDelete.reduce((sum, t) =>
      sum + S.clients.filter(c => c.tl === t.name).length, 0);
    let msg = `Remove ${toDelete.length} team leader${toDelete.length !== 1 ? 's' : ''}?`;
    if (totalClients > 0)
      msg += `\n\n${totalClients} client(s) will lose their team leader assignment.`;
    if (!confirm(msg)) return;

    setDeleting(true);
    await Promise.all(toDelete.map(t => api({ action: 'deleteTeamLeader', id: t.id })));
    setDeleting(false);
    setSelected(new Set());
    toast(`${toDelete.length} team leader${toDelete.length !== 1 ? 's' : ''} removed.`, 'ok');
    loadAll(false);
  }

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '.75rem', gap: '.75rem', flexWrap: 'wrap' }}>
        <div className="search-bar" style={{ flex: 1, minWidth: 180, maxWidth: 320 }}>
          <span>🔍</span>
          <input type="text" placeholder="Search team leaders..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <button className="btn btn-sm btn-primary" onClick={openAdd}>+ Add team leader</button>
      </div>

      {selected.size > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: '.75rem', background: 'var(--bg3)', borderRadius: 8, padding: '8px 12px' }}>
          <span style={{ fontSize: 13, color: 'var(--text2)', flex: 1 }}>{selected.size} selected</span>
          <button className="btn btn-sm btn-danger" onClick={deleteSelected} disabled={deleting}>
            {deleting ? 'Deleting...' : 'Delete selected'}
          </button>
          <button className="btn btn-sm" onClick={() => setSelected(new Set())} style={{ color: 'var(--text4)' }}>
            Clear
          </button>
        </div>
      )}

      <div className="card" style={{ padding: 0 }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th style={{ width: 36 }}>
                  <input type="checkbox" checked={allSelected} onChange={toggleAll} />
                </th>
                <th>Name</th><th>Clients assigned</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={4} className="empty">No team leaders match.</td></tr>
              ) : filtered.map(t => {
                const clientCount = S.clients.filter(c => c.tl === t.name).length;
                return (
                  <tr key={t.id}>
                    <td>
                      <input type="checkbox" checked={selected.has(t.id)} onChange={() => toggleOne(t.id)} />
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div className="av" style={{ background: '#e8f5e9', color: '#2e7d32' }}>{ini(t.name)}</div>
                        {t.name}
                      </div>
                    </td>
                    <td style={{ color: 'var(--text3)', fontSize: 13 }}>
                      {clientCount} client{clientCount !== 1 ? 's' : ''}
                    </td>
                    <td>
                      <div className="ra">
                        <button className="btn btn-sm" onClick={() => openEdit(t)}>Edit</button>
                        <button className="btn btn-sm btn-danger" onClick={() => remove(t)}>Remove</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={modal}
        onClose={() => setModal(false)}
        title={editing ? 'Edit team leader' : 'Add team leader'}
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
        <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Javier Barrios" />
      </Modal>
    </>
  );
}

// ── Analysts Tab ─────────────────────────────────────
function AnalystsTab() {
  const { S, loadAll } = useData();
  const [search, setSearch]     = useState('');
  const [modal, setModal]       = useState(false);
  const [editing, setEditing]   = useState(null);
  const [name, setName]               = useState('');
  const [isLoginTeam, setIsLoginTeam] = useState(false);
  const [saving, setSaving]           = useState(false);
  const [selected, setSelected]       = useState(new Set());
  const [deleting, setDeleting]       = useState(false);

  const filtered = useMemo(() =>
    S.analysts.filter(a =>
      !search || (a.name || '').toLowerCase().includes(search.toLowerCase())
    ), [S.analysts, search]);

  const allSelected = filtered.length > 0 && filtered.every(a => selected.has(a.id));

  function toggleAll() {
    if (allSelected) {
      setSelected(new Set());
    } else {
      setSelected(new Set(filtered.map(a => a.id)));
    }
  }

  function toggleOne(id) {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function openAdd() { setEditing(null); setName(''); setIsLoginTeam(false); setModal(true); }
  function openEdit(a) { setEditing(a); setName(a.name || ''); setIsLoginTeam(a.isLoginTeam || false); setModal(true); }

  async function save() {
    if (!name.trim()) { toast('Please enter a name.', 'err'); return; }
    setSaving(true);
    const isNew   = !editing;
    const newName = name.trim();
    const oldName = editing?.name;

    await api({
      action: isNew ? 'saveAnalyst' : 'updateAnalyst',
      data: JSON.stringify(isNew ? { name: newName, isLoginTeam } : { id: editing.id, name: newName, isLoginTeam }),
    });

    if (!isNew && oldName && oldName !== newName) {
      await renameInDeals('analyst', oldName, { analyst: newName });

      // Same person is often listed as both Analyst and TL — keep the two in sync
      const linkedTL = S.teamLeaders.find(t => t.name === oldName);
      if (linkedTL) {
        await api({ action: 'updateTeamLeader', data: JSON.stringify({ id: linkedTL.id, name: newName }) });
        const clientsToUpdate = S.clients.filter(c => c.tl === oldName);
        await Promise.all(
          clientsToUpdate.map(c =>
            api({ action: 'updateClient', data: JSON.stringify({ id: c.id, name: c.name, tl: newName }) })
          )
        );
        await renameInDeals('tl', oldName, { tl: newName });
      }
    }

    setSaving(false);
    setModal(false);
    toast('Saved.', 'ok');
    loadAll(false);
  }

  async function remove(a) {
    const dealCount = S.deals.filter(d => d.analyst === a.name).length;
    let msg = `Remove analyst "${a.name}"?`;
    if (dealCount > 0)
      msg += `\n\nWARNING: This will also permanently delete ${dealCount} deal${dealCount !== 1 ? 's' : ''} associated with this analyst. This cannot be undone.`;
    if (!confirm(msg)) return;

    const deleteOps = S.deals
      .filter(d => d.analyst === a.name)
      .map(d => api({ action: 'deleteDeal', id: d.id }));
    await Promise.all(deleteOps);
    await api({ action: 'deleteAnalyst', id: a.id });
    toast(`Analyst and ${dealCount} deal${dealCount !== 1 ? 's' : ''} removed.`, 'ok');
    loadAll(false);
  }

  async function deleteSelected() {
    const toDelete = S.analysts.filter(a => selected.has(a.id));
    const totalDeals = toDelete.reduce((sum, a) =>
      sum + S.deals.filter(d => d.analyst === a.name).length, 0);
    let msg = `Remove ${toDelete.length} analyst${toDelete.length !== 1 ? 's' : ''}?`;
    if (totalDeals > 0)
      msg += `\n\nWARNING: This will also permanently delete ${totalDeals} deal${totalDeals !== 1 ? 's' : ''} associated with these analysts. This cannot be undone.`;
    if (!confirm(msg)) return;

    setDeleting(true);
    for (const a of toDelete) {
      const dealOps = S.deals
        .filter(d => d.analyst === a.name)
        .map(d => api({ action: 'deleteDeal', id: d.id }));
      await Promise.all(dealOps);
      await api({ action: 'deleteAnalyst', id: a.id });
    }
    setDeleting(false);
    setSelected(new Set());
    toast(`${toDelete.length} analyst${toDelete.length !== 1 ? 's' : ''} and ${totalDeals} deal${totalDeals !== 1 ? 's' : ''} removed.`, 'ok');
    loadAll(false);
  }

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '.75rem', gap: '.75rem', flexWrap: 'wrap' }}>
        <div className="search-bar" style={{ flex: 1, minWidth: 180, maxWidth: 320 }}>
          <span>🔍</span>
          <input type="text" placeholder="Search analysts..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <button className="btn btn-sm btn-primary" onClick={openAdd}>+ Add analyst</button>
      </div>

      {selected.size > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: '.75rem', background: 'var(--bg3)', borderRadius: 8, padding: '8px 12px' }}>
          <span style={{ fontSize: 13, color: 'var(--text2)', flex: 1 }}>{selected.size} selected</span>
          <button className="btn btn-sm btn-danger" onClick={deleteSelected} disabled={deleting}>
            {deleting ? 'Deleting...' : 'Delete selected'}
          </button>
          <button className="btn btn-sm" onClick={() => setSelected(new Set())} style={{ color: 'var(--text4)' }}>
            Clear
          </button>
        </div>
      )}

      <div className="card" style={{ padding: 0 }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th style={{ width: 36 }}>
                  <input type="checkbox" checked={allSelected} onChange={toggleAll} />
                </th>
                <th>Name</th><th>Team</th><th>Reviews</th><th>Issues found</th><th>Issue rate</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={7} className="empty">No analysts match.</td></tr>
              ) : filtered.map(a => {
                const aDeals   = S.deals.filter(d => d.analyst === a.name);
                const aIssues  = aDeals.filter(d => d.accStatus === 'Issue Found' || d.qualStatus === 'Quality Issue').length;
                const rate     = aDeals.length ? Math.round(aIssues / aDeals.length * 100) : 0;
                const barColor = rate < 20 ? '#2e7d32' : rate < 50 ? '#e65100' : '#c0392b';
                return (
                  <tr key={a.id}>
                    <td>
                      <input type="checkbox" checked={selected.has(a.id)} onChange={() => toggleOne(a.id)} />
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div className="av">{ini(a.name)}</div>{a.name}
                      </div>
                    </td>
                    <td>
                      {a.isLoginTeam && (
                        <span style={{
                          fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 10,
                          background: 'rgba(0,137,123,0.1)', color: '#00897b', border: '1px solid rgba(0,137,123,0.25)',
                        }}>Login team</span>
                      )}
                    </td>
                    <td>{aDeals.length}</td>
                    <td>{aIssues}</td>
                    <td style={{ minWidth: 100 }}>
                      {aDeals.length ? `${rate}%` : '—'}
                      {aDeals.length > 0 && (
                        <div className="pbar">
                          <div className="pfill" style={{ width: `${rate}%`, background: barColor }} />
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="ra">
                        <button className="btn btn-sm" onClick={() => openEdit(a)}>Edit</button>
                        <button className="btn btn-sm btn-danger" onClick={() => remove(a)}>Remove</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={modal}
        onClose={() => setModal(false)}
        title={editing ? 'Edit analyst' : 'Add analyst'}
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
        <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Jane Doe" />
        <div style={{ marginTop: '1rem', display: 'flex', alignItems: 'center', gap: 10 }}>
          <input
            type="checkbox"
            id="isLoginTeam"
            checked={isLoginTeam}
            onChange={e => setIsLoginTeam(e.target.checked)}
            style={{ width: 16, height: 16, cursor: 'pointer', accentColor: '#00897b' }}
          />
          <label htmlFor="isLoginTeam" style={{ margin: 0, cursor: 'pointer', fontSize: 13, color: 'var(--text2)', userSelect: 'none' }}>
            Login team analyst
          </label>
        </div>
        <div style={{ marginTop: 6, fontSize: 12, color: 'var(--text4)', lineHeight: 1.5 }}>
          Mark this if the analyst belongs to the Logins QA team. They will appear in the analyst dropdown when submitting a Login QA review.
        </div>
      </Modal>
    </>
  );
}

// ── Main Team Component ──────────────────────────────
export default function TeamManagement() {
  const { S } = useData();
  const [tab, setTab] = useState('clients');

  const tabs = [
    { id: 'clients',   label: 'Clients & leaders' },
    { id: 'tl',        label: 'Team leaders' },
    { id: 'analysts',  label: 'Analysts' },
  ];

  const counts = [
    { label: 'Clients',      value: S.clients.length },
    { label: 'Team leaders', value: S.teamLeaders.length },
    { label: 'Analysts',     value: S.analysts.length },
  ];

  return (
    <>
      <div className="sh" style={{ flexWrap: 'wrap', gap: '.75rem' }}>
        <div className="stitle">Team management</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {counts.map(c => (
            <span key={c.label} style={{ fontSize: 12, color: 'var(--text4)', background: 'var(--bg5)', borderRadius: 20, padding: '3px 10px' }}>
              {c.value} {c.label}
            </span>
          ))}
        </div>
      </div>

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

      {tab === 'clients'  && <ClientsTab />}
      {tab === 'tl'       && <TeamLeadersTab />}
      {tab === 'analysts' && <AnalystsTab />}
    </>
  );
}
