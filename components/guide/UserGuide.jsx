'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { GUIDES, guideFor } from './guides';
import { BASICS, docFor } from './guideDocs';
import { NAV_GROUPS, Icon } from '../layout/Sidebar';

const allowed = (who, role) => who === 'all' || (who === 'reviewers' && role !== 'viewer') || (who === 'admin' && role === 'admin') || (who === 'admin+viewer' && (role === 'admin' || role === 'viewer'));
const WHO = { all: 'Everyone', reviewers: 'Admins and reviewers', admin: 'Admins only', 'admin+viewer': 'Admins and team leaders' };

// Full guide: what every tool does and what it is for, for the pages the signed-in role can open.
export default function UserGuide({ open, page, user, onClose, onGo }) {
  const [sel, setSel] = useState('basics');
  const [q, setQ] = useState('');
  const bodyRef = useRef(null);
  const panelRef = useRef(null);

  const pages = useMemo(() => NAV_GROUPS.flatMap(g => g.items).filter(i => allowed(i.who, user?.role)), [user]);

  useEffect(() => { if (open) { setSel(page && pages.some(p => p.id === page) ? page : 'basics'); setQ(''); setTimeout(() => panelRef.current?.focus(), 30); } }, [open, page, pages]);
  useEffect(() => { bodyRef.current?.scrollTo({ top: 0 }); }, [sel, q]);

  // Search every tool the role can see
  const hits = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    const out = [];
    pages.forEach(p => {
      const d = docFor(p.id, user);
      (d?.tools || []).forEach(([name, what, use]) => {
        if (`${name} ${what} ${use}`.toLowerCase().includes(t)) out.push({ page: p, name, what, use });
      });
    });
    BASICS.around.forEach(([name, what, use]) => { if (`${name} ${what} ${use}`.toLowerCase().includes(t)) out.push({ page: { id: 'basics', label: 'Start here' }, name, what, use }); });
    BASICS.terms.forEach(([name, what]) => { if (`${name} ${what}`.toLowerCase().includes(t)) out.push({ page: { id: 'basics', label: 'Start here' }, name, what, use: '' }); });
    return out;
  }, [q, pages, user]);

  if (!open || typeof document === 'undefined') return null;

  const cur = pages.find(p => p.id === sel);
  const doc = cur ? docFor(cur.id, user) : null;
  const title = cur ? (sel === 'activity' && user?.role !== 'admin' ? 'My disputes' : GUIDES[sel]?.title) : 'Start here';

  function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }

  const ToolList = ({ items }) => (
    <div className="ug-tools">
      {items.map(([name, what, use], i) => (
        <div key={name} className="ug-tool" style={{ '--d': `${Math.min(i, 10) * 30}ms` }}>
          <div className="ug-tool-name">{name}</div>
          <p>{what}</p>
          {use && <p className="ug-use"><b>Use it to:</b> {use}</p>}
        </div>
      ))}
    </div>
  );

  return createPortal(
    <div className="ug-overlay" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="ug-panel" role="dialog" aria-modal="true" aria-label="User guide" tabIndex={-1} ref={panelRef} onKeyDown={onKey}>
        <header className="ug-head">
          <div>
            <div className="ug-title">User guide</div>
            <div className="ug-sub">What every tool does, and what to use it for</div>
          </div>
          <div className="ug-search">
            <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.8" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M10.6 10.6L14 14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
            <input type="text" placeholder="Search, e.g. export or dispute" aria-label="Search the guide" value={q} onChange={e => setQ(e.target.value)} />
            {q && <button type="button" aria-label="Clear search" onClick={() => setQ('')}>×</button>}
          </div>
          <button className="ug-close" onClick={onClose} aria-label="Close guide">×</button>
        </header>

        <div className="ug-main">
          <nav className="ug-nav" aria-label="Guide sections">
            <button className={`ug-nav-i${sel === 'basics' && !q ? ' on' : ''}`} onClick={() => { setQ(''); setSel('basics'); }}>
              <span className="ug-nav-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 8h.01M11 12h1v5h1" /></svg></span>Start here
            </button>
            {pages.map(p => (
              <button key={p.id} className={`ug-nav-i${sel === p.id && !q ? ' on' : ''}`} onClick={() => { setQ(''); setSel(p.id); }}>
                <span className="ug-nav-ico"><Icon name={p.id} /></span>{p.id === 'activity' && user?.role !== 'admin' ? 'My disputes' : p.label}
              </button>
            ))}
          </nav>

          <div className="ug-body" ref={bodyRef}>
            {q ? (
              <>
                <h2>{hits.length ? `${hits.length} result${hits.length === 1 ? '' : 's'} for “${q}”` : `Nothing found for “${q}”`}</h2>
                {!hits.length && <p className="ug-lead">Try a shorter word, such as “date”, “export”, “filter” or “approve”.</p>}
                {hits.map((h, i) => (
                  <button key={i} className="ug-hit" onClick={() => { setQ(''); setSel(h.page.id); }}>
                    <span className="ug-hit-page">{h.page.label}</span>
                    <b>{h.name}</b>
                    <span>{h.what}</span>
                  </button>
                ))}
              </>
            ) : sel === 'basics' ? (
              <>
                <h2>{BASICS.title}</h2>
                <p className="ug-lead">{BASICS.intro}</p>
                <h3>How the work flows</h3>
                <ol className="ug-flow">
                  {BASICS.flow.map(([t, d], i) => <li key={t}><span className="ug-num">{i + 1}</span><div><b>{t}</b><p>{d}</p></div></li>)}
                </ol>
                <h3>Key terms</h3>
                <dl className="ug-terms">{BASICS.terms.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
                <h3>Roles</h3>
                <dl className="ug-terms">{BASICS.roles.map(([t, d]) => <div key={t} className={user && t.toLowerCase().startsWith(user.role === 'viewer' ? 'team' : user.role === 'user' ? 'qa' : 'admin') ? 'you' : ''}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
                <h3>Around the portal</h3>
                <ToolList items={BASICS.around} />
              </>
            ) : doc ? (
              <>
                <div className="ug-pagehead">
                  <h2>{title}</h2>
                  <button className="btn btn-sm btn-primary" onClick={() => { onGo?.(sel); onClose(); }}>Open this page</button>
                </div>
                <div className="ug-who">Who can use it: {user?.role !== 'admin' && sel === 'activity' ? 'You (team leaders)' : WHO[cur.who]}</div>
                <p className="ug-lead">{doc.purpose}</p>
                <h3>The quickest way to try it</h3>
                <ol className="ug-steps">{(guideFor(sel, user)?.steps || []).map((s, i) => <li key={i}>{s}</li>)}</ol>
                <h3>Every tool on this page</h3>
                <ToolList items={doc.tools} />
                {doc.tips?.length > 0 && <><h3>Good to know</h3><ul className="ug-tips">{doc.tips.map(t => <li key={t}>{t}</li>)}</ul></>}
              </>
            ) : null}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
