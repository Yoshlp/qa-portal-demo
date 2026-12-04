'use client';
import { useState, useMemo, useRef, useEffect } from 'react';
import { useData } from '../../hooks/useData';
import { api, renameInDeals } from '../../lib/api';
import { ini } from '../../lib/constants';
import Modal from '../ui/Modal';
import SearchableDropdown from '../ui/SearchableDropdown';
import CountUp from '../ui/CountUp';
import { toast } from '../ui/Toast';

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const tone = r => (r <= 10 ? 'ok' : r <= 20 ? 'warn' : 'bad');

// ── One roster (clients, team leaders or analysts) ───────
// cfg: kind, noun, nounPlural, items, tlOptions?, stats(item), sub(item), extra(item),
//      needsTl, save(editing, name, tl), warn(items), removeOne(item), placeholder
function Roster({ cfg }) {
  const { loadAll } = useData();
  const [search, setSearch]     = useState('');
  const [sort, setSort]         = useState('name');
  const [modal, setModal]       = useState(false);
  const [editing, setEditing]   = useState(null);
  const [name, setName]         = useState('');
  const [tl, setTl]             = useState('');
  const [saving, setSaving]     = useState(false);
  const [selected, setSelected] = useState(() => new Set());
  const [confirm, setConfirm]   = useState(null); // { items }
  const [busy, setBusy]         = useState(false);
  const nameRef = useRef(null);

  const rows = useMemo(() => {
    const t = search.trim().toLowerCase();
    const list = cfg.items
      .map(it => ({ it, st: cfg.stats(it) }))
      .filter(({ it }) => !t || (it.name || '').toLowerCase().includes(t) || (cfg.needsTl && (it.tl || '').toLowerCase().includes(t)));
    list.sort((a, b) => sort === 'reviews' ? b.st.total - a.st.total || a.it.name.localeCompare(b.it.name) : (a.it.name || '').localeCompare(b.it.name || ''));
    return list;
  }, [cfg, search, sort]);

  const maxReviews = Math.max(1, ...rows.map(r => r.st.total));
  const allSelected = rows.length > 0 && rows.every(r => selected.has(r.it.id));

  useEffect(() => { if (modal) setTimeout(() => nameRef.current?.focus(), 60); }, [modal]);

  function toggle(id) {
    setSelected(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }
  function openAdd()  { setEditing(null); setName(''); setTl(''); setModal(true); }
  function openEdit(it) { setEditing(it); setName(it.name || ''); setTl(it.tl || ''); setModal(true); }

  async function save() {
    if (!name.trim() || (cfg.needsTl && !tl)) { toast(cfg.needsTl ? 'Please fill in all fields.' : 'Please enter a name.', 'err'); return; }
    setSaving(true);
    await cfg.save(editing, name.trim(), tl);
    setSaving(false);
    setModal(false);
    toast(editing ? `${cfg.noun} updated.` : `${cfg.noun} added.`, 'ok');
    loadAll(false);
  }

  async function runRemove() {
    const items = confirm.items;
    setBusy(true);
    for (const it of items) await cfg.removeOne(it);
    setBusy(false);
    setConfirm(null);
    setSelected(new Set());
    toast(`${plural(items.length, cfg.noun.toLowerCase())} removed.`, 'ok');
    loadAll(false);
  }

  const warning = confirm ? cfg.warn(confirm.items) : '';
  const onEnter = e => { if (e.key === 'Enter') { e.preventDefault(); save(); } };

  return (
    <>
      <div className="tm-bar">
        <div className="ac-search" style={{ marginBottom: 0 }}>
          <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.8" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M10.6 10.6L14 14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
          <input type="text" placeholder={cfg.searchPh} aria-label={`Search ${cfg.nounPlural}`} value={search} onChange={e => setSearch(e.target.value)} />
          {search && <button type="button" aria-label="Clear search" onClick={() => setSearch('')}>×</button>}
        </div>
        <div className="seg" role="group" aria-label="Sort" style={{ marginBottom: 0 }}>
          <button className={sort === 'name' ? 'active' : ''} aria-pressed={sort === 'name'} onClick={() => setSort('name')}>A to Z</button>
          <button className={sort === 'reviews' ? 'active' : ''} aria-pressed={sort === 'reviews'} onClick={() => setSort('reviews')}>Most reviews</button>
        </div>
        <span className="tm-spacer" />
        {rows.length > 0 && <button className="btn btn-sm btn-ghost" onClick={() => setSelected(allSelected ? new Set() : new Set(rows.map(r => r.it.id)))}>{allSelected ? 'Clear selection' : 'Select all'}</button>}
        <button className="btn btn-primary" onClick={openAdd}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          Add {cfg.noun.toLowerCase()}
        </button>
      </div>

      {rows.length === 0 ? (
        <div className="card tm-empty">
          {cfg.items.length === 0
            ? <><b>No {cfg.nounPlural} yet</b><span>Add the first one to start using it in reviews and reports.</span><button className="btn btn-primary" onClick={openAdd}>Add {cfg.noun.toLowerCase()}</button></>
            : <><b>No {cfg.nounPlural} match “{search}”</b><button className="btn" onClick={() => setSearch('')}>Clear search</button></>}
        </div>
      ) : (
        <div className="tm-grid" key={`${sort}-${search ? 's' : ''}`}>
          {rows.map(({ it, st }, i) => {
            const on = selected.has(it.id);
            return (
              <div key={it.id} className={`tm-card${on ? ' on' : ''}${selected.size ? ' picking' : ''}`} style={{ '--d': `${Math.min(i, 12) * 28}ms` }}>
                <label className="tm-check" title="Select">
                  <input type="checkbox" checked={on} onChange={() => toggle(it.id)} aria-label={`Select ${it.name}`} />
                </label>
                <div className="tm-top">
                  <span className={`tm-av ${cfg.kind}`}>{ini(it.name)}</span>
                  <div className="tm-id">
                    <div className="tm-name">{it.name}</div>
                    <div className="tm-sub">{cfg.sub(it)}</div>
                  </div>
                </div>
                <div className="tm-stats">
                  <div><b>{st.total}</b><span>reviews</span></div>
                  <div><b>{st.total ? <span className={`rep-chip ${tone(st.rate)}`}>{st.rate}%</span> : '—'}</b><span>issue rate</span></div>
                </div>
                <div className="tm-meter" title={`${st.total} reviews`}><i style={{ width: `${(st.total / maxReviews) * 100}%` }} /></div>
                {cfg.extra(it)}
                <div className="tm-actions">
                  <button className="btn btn-sm" onClick={() => openEdit(it)}>Edit</button>
                  <button className="btn btn-sm btn-ghost tm-rm" onClick={() => setConfirm({ items: [it] })}>Remove</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selected.size > 0 && (
        <div className="action-bar tm-bulk" role="region" aria-label="Selection">
          <span><b>{selected.size}</b> selected</span>
          <button className="btn btn-ghost" onClick={() => setSelected(new Set())}>Clear</button>
          <button className="btn btn-danger" onClick={() => setConfirm({ items: cfg.items.filter(x => selected.has(x.id)) })}>Delete selected</button>
        </div>
      )}

      <Modal open={modal} onClose={() => setModal(false)} title={editing ? `Edit ${cfg.noun.toLowerCase()}` : `Add ${cfg.noun.toLowerCase()}`}
        footer={<><button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button><button className="btn" onClick={() => setModal(false)}>Cancel</button></>}>
        <label htmlFor="tm-name">{cfg.noun} name *</label>
        <input id="tm-name" ref={nameRef} value={name} onChange={e => setName(e.target.value)} onKeyDown={onEnter} placeholder={cfg.placeholder} />
        {cfg.needsTl && <>
          <label>Team leader *</label>
          <SearchableDropdown options={cfg.tlOptions} value={tl} onChange={setTl} placeholder="Select team leader" allowBlank={false} />
        </>}
        {editing && cfg.renameNote && <p className="tm-note">{cfg.renameNote}</p>}
      </Modal>

      <Modal open={!!confirm} onClose={() => !busy && setConfirm(null)} title={confirm ? `Remove ${confirm.items.length === 1 ? `“${confirm.items[0].name}”` : plural(confirm.items.length, cfg.noun.toLowerCase())}?` : ''}
        footer={<><button className="btn btn-danger" onClick={runRemove} disabled={busy}>{busy ? 'Removing…' : 'Remove'}</button><button className="btn" onClick={() => setConfirm(null)} disabled={busy}>Cancel</button></>}>
        {warning
          ? <p className="tm-warn">{warning}</p>
          : <p style={{ fontSize: 14, color: 'var(--text2)', lineHeight: 1.6 }}>This {cfg.noun.toLowerCase()} has no reviews, so nothing else is affected.</p>}
      </Modal>
    </>
  );
}

// ── Main Team Component ──────────────────────────────
export default function TeamManagement() {
  const { S, loadAll } = useData();
  const [tab, setTab] = useState('clients');

  // Reviews and issues per client, team leader and analyst, counted once
  const agg = useMemo(() => {
    const m = { client: {}, tl: {}, analyst: {} };
    for (const d of S.deals) {
      for (const [k, key] of [['client', d.client], ['tl', d.tl], ['analyst', d.analyst]]) {
        if (!key) continue;
        const o = (m[k][key] ||= { total: 0, issues: 0 });
        o.total++; if (d.accStatus === 'Issue Found') o.issues++;
      }
    }
    return m;
  }, [S.deals]);
  const statsOf = (k, name) => {
    const o = agg[k][name] || { total: 0, issues: 0 };
    return { total: o.total, issues: o.issues, rate: o.total ? Math.round(o.issues / o.total * 100) : 0 };
  };

  const cfgs = {
    clients: {
      kind: 'client', noun: 'Client', nounPlural: 'clients', placeholder: 'e.g. Nitro', searchPh: 'Search clients or leaders',
      items: S.clients, needsTl: true, tlOptions: S.teamLeaders.map(t => t.name).sort(),
      renameNote: 'Renaming also updates this client’s past reviews.',
      stats: c => statsOf('client', c.name),
      sub: c => c.tl ? <>Led by <b>{c.tl}</b></> : <span className="tm-flag">No team leader</span>,
      extra: () => null,
      async save(editing, newName, tl) {
        const isNew = !editing;
        await api({ action: isNew ? 'saveClient' : 'updateClient', data: JSON.stringify(isNew ? { name: newName, tl } : { id: editing.id, name: newName, tl }) });
        if (!isNew) {
          if (editing.name && editing.name !== newName) await renameInDeals('client', editing.name, { client: newName, tl });
          if (editing.tl && editing.tl !== tl) await renameInDeals('client', newName, { tl });
        }
      },
      warn(items) {
        const n = items.reduce((s, c) => s + S.deals.filter(d => d.client === c.name).length, 0);
        return n ? `This also permanently deletes ${plural(n, 'review')} for ${items.length === 1 ? 'this client' : 'these clients'}. This cannot be undone.` : '';
      },
      async removeOne(c) {
        await Promise.all(S.deals.filter(d => d.client === c.name).map(d => api({ action: 'deleteDeal', id: d.id })));
        await api({ action: 'deleteClient', id: c.id });
      },
    },
    tl: {
      kind: 'tl', noun: 'Team leader', nounPlural: 'team leaders', placeholder: 'e.g. Javier Barrios', searchPh: 'Search team leaders',
      items: S.teamLeaders,
      renameNote: 'Renaming also updates their clients and past reviews.',
      stats: t => statsOf('tl', t.name),
      sub: t => plural(S.clients.filter(c => c.tl === t.name).length, 'client'),
      extra: t => {
        const cl = S.clients.filter(c => c.tl === t.name);
        return cl.length ? (
          <div className="tm-chips">
            {cl.slice(0, 3).map(c => <span key={c.id} className="ac-chip">{c.name}</span>)}
            {cl.length > 3 && <span className="ac-chip" title={cl.slice(3).map(c => c.name).join(', ')}>+{cl.length - 3} more</span>}
          </div>
        ) : <div className="tm-chips"><span className="tm-flag">No clients assigned</span></div>;
      },
      async save(editing, newName) {
        const isNew = !editing, oldName = editing?.name;
        await api({ action: isNew ? 'saveTeamLeader' : 'updateTeamLeader', data: JSON.stringify(isNew ? { name: newName } : { id: editing.id, name: newName }) });
        if (!isNew && oldName && oldName !== newName) {
          await Promise.all(S.clients.filter(c => c.tl === oldName).map(c => api({ action: 'updateClient', data: JSON.stringify({ id: c.id, name: c.name, tl: newName }) })));
          await renameInDeals('tl', oldName, { tl: newName });
          // Same person is often listed as both TL and Analyst — keep the two in sync
          const linked = S.analysts.find(a => a.name === oldName);
          if (linked) {
            await api({ action: 'updateAnalyst', data: JSON.stringify({ id: linked.id, name: newName }) });
            await renameInDeals('analyst', oldName, { analyst: newName });
          }
        }
      },
      warn(items) {
        const n = items.reduce((s, t) => s + S.clients.filter(c => c.tl === t.name).length, 0);
        return n ? `${plural(n, 'client')} will lose their team leader assignment.` : '';
      },
      async removeOne(t) { await api({ action: 'deleteTeamLeader', id: t.id }); },
    },
    analysts: {
      kind: 'analyst', noun: 'Analyst', nounPlural: 'analysts', placeholder: 'e.g. Jane Doe', searchPh: 'Search analysts',
      items: S.analysts,
      renameNote: 'Renaming also updates this analyst’s past reviews.',
      stats: a => statsOf('analyst', a.name),
      sub: a => statsOf('analyst', a.name).total ? `${plural(statsOf('analyst', a.name).issues, 'issue')} found` : 'No reviews yet',
      extra: () => null,
      async save(editing, newName) {
        const isNew = !editing, oldName = editing?.name;
        await api({ action: isNew ? 'saveAnalyst' : 'updateAnalyst', data: JSON.stringify(isNew ? { name: newName } : { id: editing.id, name: newName }) });
        if (!isNew && oldName && oldName !== newName) {
          await renameInDeals('analyst', oldName, { analyst: newName });
          const linked = S.teamLeaders.find(t => t.name === oldName);
          if (linked) {
            await api({ action: 'updateTeamLeader', data: JSON.stringify({ id: linked.id, name: newName }) });
            await Promise.all(S.clients.filter(c => c.tl === oldName).map(c => api({ action: 'updateClient', data: JSON.stringify({ id: c.id, name: c.name, tl: newName }) })));
            await renameInDeals('tl', oldName, { tl: newName });
          }
        }
      },
      warn(items) {
        const n = items.reduce((s, a) => s + S.deals.filter(d => d.analyst === a.name).length, 0);
        return n ? `This also permanently deletes ${plural(n, 'review')} for ${items.length === 1 ? 'this analyst' : 'these analysts'}. This cannot be undone.` : '';
      },
      async removeOne(a) {
        await Promise.all(S.deals.filter(d => d.analyst === a.name).map(d => api({ action: 'deleteDeal', id: d.id })));
        await api({ action: 'deleteAnalyst', id: a.id });
      },
    },
  };

  const tabs = [
    { id: 'clients',  label: 'Clients',      count: S.clients.length,     hint: 'Accounts and who leads them' },
    { id: 'tl',       label: 'Team leaders', count: S.teamLeaders.length, hint: 'Who leads which clients' },
    { id: 'analysts', label: 'Analysts',     count: S.analysts.length,    hint: 'The people being reviewed' },
  ];

  return (
    <>
      <div className="tm-tabs" role="tablist" aria-label="Team lists">
        {tabs.map(t => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={`tm-tab${tab === t.id ? ' on' : ''}`} onClick={() => setTab(t.id)}>
            <span className="tm-tab-n"><CountUp value={t.count} /></span>
            <span className="tm-tab-t">{t.label}</span>
            <span className="tm-tab-h">{t.hint}</span>
          </button>
        ))}
      </div>
      <div key={tab} className="ac-pane">
        <Roster cfg={cfgs[tab]} />
      </div>
    </>
  );
}
