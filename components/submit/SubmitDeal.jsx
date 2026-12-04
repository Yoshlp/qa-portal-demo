'use client';
import { useEffect, useMemo, useState } from 'react';

const FIELD_ORDER = ['dealId', 'date', 'client', 'analyst', 'accStatus', 'accIssueType', 'accImpact', 'accDesc'];
const FIELD_ID = { dealId: 'f-ref', date: 'f-date', client: 'f-client', analyst: 'f-analyst', accStatus: 'f-result', accIssueType: 'f-issue', accImpact: 'f-impact', accDesc: 'f-notes' };
import { useData } from '../../hooks/useData';
import { useAuth } from '../../hooks/useAuth';
import { api } from '../../lib/api';
import { logActivity } from '../../lib/activity';
import { localDateStr, IMPACT_MAP, SUBMISSION_TYPES } from '../../lib/constants';
import SearchableDropdown from '../ui/SearchableDropdown';
import DatePicker from '../ui/DatePicker';
import CountUp from '../ui/CountUp';
import { toast } from '../ui/Toast';

function prevBusinessDay() {
  const d = new Date();
  d.setDate(d.getDate() - (d.getDay() === 1 ? 3 : d.getDay() === 0 ? 2 : 1));
  return localDateStr(d);
}

function emptyForm() {
  return {
    date: prevBusinessDay(), dealId: '', client: '', tl: '', analyst: '',
    submissionType: 'Standard Review',
    accStatus: '', accIssueType: '', accImpact: '', accDesc: '',
  };
}

const norm = v => String(v || '').trim().replace(/^#/, '').toLowerCase();

const TYPE_ICON = {
  'Standard Review': <path d="M5 4h14v16H5zM9 9h6M9 13h6M9 17h3" />,
  'Spot Check': <><circle cx="11" cy="11" r="6" /><path d="M20 20l-4.2-4.2" /></>,
  'Escalation': <path d="M12 3l9 16H3zM12 10v4M12 17v.5" />,
};
const Icon = ({ name }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{TYPE_ICON[name] || TYPE_ICON['Standard Review']}</svg>
);
const Step = ({ n, done, title, sub }) => (
  <div className="step-head">
    <span className={`step-num${done ? ' done' : ''}`}>
      {done
        ? <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        : n}
    </span>
    <div><div className="step-title">{title}</div>{sub && <div className="step-sub">{sub}</div>}</div>
  </div>
);

export default function SubmitDeal({ editDeal, onDone, onNavigate }) {
  const { S, loadAll } = useData();
  const { currentUser } = useAuth();
  const isEdit = !!editDeal;

  const [f, setF]           = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [saved, setSaved]   = useState(null);

  useEffect(() => {
    if (editDeal) {
      setF({
        date: editDeal.date || '', dealId: editDeal.dealId || '', client: editDeal.client || '', tl: editDeal.tl || '',
        analyst: editDeal.analyst || '', submissionType: editDeal.submissionType || 'Standard Review',
        accStatus: editDeal.accStatus || '', accIssueType: editDeal.accIssueType || '',
        accImpact: editDeal.accImpact || '', accDesc: editDeal.accDesc || '',
      });
      setSaved(null); setErrors({});
    }
  }, [editDeal]);

  const set = (k, v) => { setF(p => ({ ...p, [k]: v })); setErrors(e => ({ ...e, [k]: undefined })); };

  function pickClient(name) {
    const c = S.clients.find(x => x.name === name);
    setF(p => ({ ...p, client: name, tl: c?.tl || '' }));
    setErrors(e => ({ ...e, client: undefined }));
  }

  function pickIssueType(name) {
    const t = S.issueTypes.find(x => x.name === name);
    setF(p => ({ ...p, accIssueType: name, accImpact: p.accImpact || t?.suggestedImpact || '' }));
    setErrors(e => ({ ...e, accIssueType: undefined }));
  }

  const duplicate = useMemo(() => {
    if (!f.dealId.trim()) return null;
    return S.deals.find(d => norm(d.dealId) === norm(f.dealId) && (!isEdit || d.id !== editDeal.id)) || null;
  }, [f.dealId, S.deals, isEdit, editDeal]);

  const suggestion = f.accIssueType ? (IMPACT_MAP[f.accIssueType] || null) : null;
  const issueTypeInfo = S.issueTypes.find(t => t.name === f.accIssueType);

  // Reviews this user logged this week
  const weekCount = useMemo(() => {
    const now = new Date();
    const monday = new Date(now);
    monday.setDate(now.getDate() + (now.getDay() === 0 ? -6 : 1 - now.getDay()));
    monday.setHours(0, 0, 0, 0);
    return S.deals.filter(d => d.submittedBy === currentUser?.name && new Date(d.createdAt) >= monday).length;
  }, [S.deals, currentUser]);

  const isIssue = f.accStatus === 'Issue Found';
  const checklist = [
    ['Case reference', !!f.dealId.trim() && !duplicate],
    ['Work date', !!f.date],
    ['Client', !!f.client],
    ['Analyst', !!f.analyst],
    ['Result', !!f.accStatus],
    ...(isIssue ? [['Issue type', !!f.accIssueType], ['Impact', !!f.accImpact], ['Notes', !!f.accDesc.trim()]] : []),
  ];
  const doneCount = checklist.filter(c => c[1]).length;
  const progress = Math.round((doneCount / checklist.length) * 100);
  const caseDone = checklist.slice(0, 4).every(c => c[1]);
  const resultDone = checklist.slice(4).every(c => c[1]);

  function validate() {
    const e = {};
    if (!f.date) e.date = 'Choose the date the analyst worked the case.';
    if (!f.dealId.trim()) e.dealId = 'Enter the case reference.';
    else if (duplicate) e.dealId = `${duplicate.dealId} was already reviewed by ${duplicate.submittedBy}.`;
    if (!f.client) e.client = 'Choose a client.';
    if (!f.analyst) e.analyst = 'Choose the analyst who worked the case.';
    if (!f.accStatus) e.accStatus = 'Choose a result.';
    if (f.accStatus === 'Issue Found') {
      if (!f.accIssueType) e.accIssueType = 'Choose the type of issue.';
      if (!f.accImpact) e.accImpact = 'Choose the impact.';
      if (!f.accDesc.trim()) e.accDesc = 'Describe what was wrong so the analyst can fix it.';
    }
    setErrors(e);
    const first = FIELD_ORDER.find(k => e[k]);
    if (first) setTimeout(() => {
      const el = document.getElementById(FIELD_ID[first]);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.focus({ preventScroll: true });
    }, 30);
    return !first;
  }

  async function save() {
    if (!validate()) { toast('Some fields need attention.', 'err'); return; }
    setSaving(true);
    const clean = f.accStatus === 'Issue Found' ? f : { ...f, accIssueType: '', accImpact: '', accDesc: '' };
    const payload = {
      ...clean,
      dealId: f.dealId.trim().toUpperCase(),
      submittedBy: isEdit ? editDeal.submittedBy : currentUser?.name,
      ...(isEdit ? { id: editDeal.id, editedBy: currentUser?.name, editedAt: new Date().toISOString() } : {}),
    };
    const res = await api({ action: isEdit ? 'updateDeal' : 'saveDeal', data: JSON.stringify(payload) });
    setSaving(false);
    if (!res.success) { toast(res.error || 'Could not save the review.', 'err'); return; }
    logActivity(isEdit ? 'edit' : 'add', `${isEdit ? 'Edited' : 'Logged'} review of case ${payload.dealId}`, currentUser?.name);
    toast(isEdit ? 'Review updated.' : 'Review saved.', 'ok');
    await loadAll(false);
    setSaved({ ref: payload.dealId, edited: isEdit, issue: f.accStatus === 'Issue Found' });
    document.querySelector('.content')?.scrollTo({ top: 0, behavior: 'smooth' });
    setF(emptyForm());
    if (onDone) onDone();
  }

  function cancelEdit() {
    setF(emptyForm()); setErrors({});
    if (onDone) onDone();
    if (onNavigate) onNavigate('overview');
  }

  useEffect(() => {
    const onKey = e => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !saving) { e.preventDefault(); save(); } };
    const el = document.getElementById('f-form');
    el?.addEventListener('keydown', onKey);
    return () => el?.removeEventListener('keydown', onKey);
  });

  const Err = ({ k }) => errors[k] ? <div className="field-hint" style={{ color: 'var(--bad)' }} role="alert">{errors[k]}</div> : null;
  const invalid = k => errors[k] ? { borderColor: 'var(--bad)' } : undefined;

  return (
    <div id="f-form" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 300px', gap: 20, alignItems: 'start' }} className="submit-grid">
      <div>
        {saved && (
          <div className="card saved-banner" style={{ borderColor: 'var(--ok)', background: 'var(--ok-soft)', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 220 }}>
              <div style={{ fontWeight: 600, color: 'var(--ok)' }}>Review of {saved.ref} {saved.edited ? 'updated' : 'saved'}</div>
              <div style={{ fontSize: 13.5, color: 'var(--text2)', marginTop: 2 }}>It already counts in the Dashboard, KPIs and reports.</div>
            </div>
            <button className="btn btn-sm" onClick={() => onNavigate && onNavigate('overview')}>Open Dashboard</button>
            <button className="btn btn-sm btn-ghost" onClick={() => setSaved(null)}>Log another</button>
          </div>
        )}

        {/* 1. The case */}
        <div className="card">
          <Step n="1" done={caseDone} title="The case" sub="Which case you checked and who worked it." />
          <div className="grid2" style={{ gap: '16px 16px' }}>
            <div>
              <label htmlFor="f-ref">Case reference</label>
              <input id="f-ref" value={f.dealId} onChange={e => set('dealId', e.target.value)} placeholder="For example CR-99001" style={invalid('dealId')} autoComplete="off" />
              {!errors.dealId && duplicate && <div className="field-hint" style={{ color: 'var(--warn)' }}>{duplicate.dealId} was already reviewed by {duplicate.submittedBy}.</div>}
              <Err k="dealId" />
            </div>
            <div>
              <label htmlFor="f-date">Work date</label>
              <DatePicker block id="f-date" ariaLabel="Work date" value={f.date} max={localDateStr(new Date())} onChange={v => set('date', v)} style={invalid('date')} />
              {!errors.date && <div className="field-hint">The day the analyst completed the case.</div>}
              <Err k="date" />
            </div>
            <div>
              <label htmlFor="f-client">Client</label>
              <SearchableDropdown id="f-client" options={S.clients.map(c => c.name)} value={f.client} onChange={pickClient} placeholder="Choose a client" allowBlank={false} />
              {!errors.client && <div className="field-hint">{f.tl ? `Team leader: ${f.tl}` : 'The team leader fills in on its own.'}</div>}
              <Err k="client" />
            </div>
            <div>
              <label htmlFor="f-analyst">Analyst</label>
              <SearchableDropdown id="f-analyst" options={S.analysts.map(a => a.name)} value={f.analyst} onChange={v => set('analyst', v)} placeholder="Choose an analyst" allowBlank={false} />
              <Err k="analyst" />
            </div>
          </div>

          <label>Review type</label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 8 }} role="radiogroup" aria-label="Review type">
            {SUBMISSION_TYPES.map(t => {
              const on = f.submissionType === t.name;
              return (
                <button key={t.name} type="button" role="radio" aria-checked={on} className={`opt-card${on ? ' on' : ''}`} onClick={() => set('submissionType', t.name)}>
                  <span className="opt-ico"><Icon name={t.name} /></span>
                  <div className="opt-title">{t.name}</div>
                  <div className="opt-desc">{t.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. The result */}
        <div className="card">
          <Step n="2" done={resultDone} title="What you found" sub="The result of your review." />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }} role="radiogroup" aria-label="Result">
            {[['No Issues', 'No issues', 'The case was handled correctly.', 'var(--ok)', 'var(--ok-soft)'],
              ['Issue Found', 'Issue found', 'Something needs to be corrected.', 'var(--bad)', 'var(--bad-soft)']].map(([v, l, sub, c, bg]) => {
              const on = f.accStatus === v;
              return (
                <button key={v} id={v === 'No Issues' ? FIELD_ID.accStatus : undefined} type="button" role="radio" aria-checked={on} className={`opt-card result${on ? ' on' : ''}`}
                  style={{ '--c': c, '--cbg': bg }} onClick={() => set('accStatus', v)}>
                  <span className="opt-dot" />
                  <span>
                    <span className="opt-title" style={{ display: 'block' }}>{l}</span>
                    <span className="opt-desc" style={{ display: 'block' }}>{sub}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <Err k="accStatus" />

          {f.accStatus === 'Issue Found' && (
            <div className="reveal" style={{ marginTop: 18 }}>
              <div className="grid2" style={{ gap: '16px 16px' }}>
                <div>
                  <label htmlFor="f-issue">Issue type</label>
                  <SearchableDropdown id="f-issue" options={S.issueTypes.map(t => t.name)} value={f.accIssueType} onChange={pickIssueType} placeholder="Choose the type of issue" allowBlank={false} />
                  {!errors.accIssueType && issueTypeInfo?.desc && <div className="field-hint">{issueTypeInfo.desc}</div>}
                  <Err k="accIssueType" />
                </div>
                <div>
                  <label>Impact</label>
                  <div className="seg" role="radiogroup" aria-label="Impact" style={{ width: '100%', display: 'flex' }}>
                    {['Low', 'Medium', 'High'].map(v => (
                      <button key={v} id={v === 'Low' ? FIELD_ID.accImpact : undefined} type="button" role="radio" aria-checked={f.accImpact === v} className={f.accImpact === v ? 'active' : ''} style={{ flex: 1 }} onClick={() => set('accImpact', v)}>{v}</button>
                    ))}
                  </div>
                  {!errors.accImpact && suggestion && (
                    <div className="field-hint">Suggested: <strong>{suggestion.level}</strong>. {suggestion.reason}
                      {suggestion.level.split(/\s+or\s+/).filter(l => ['Low', 'Medium', 'High'].includes(l) && l !== f.accImpact).map(l => (
                        <button key={l} type="button" className="apply-chip" onClick={() => set('accImpact', l)}>Use {l}</button>
                      ))}
                    </div>
                  )}
                  <Err k="accImpact" />
                </div>
              </div>
              <label htmlFor="f-notes">Notes for the analyst</label>
              <textarea id="f-notes" value={f.accDesc} onChange={e => set('accDesc', e.target.value)} style={invalid('accDesc')}
                placeholder="What was wrong and what the correct value or action should have been." />
              <div className="field-hint" style={{ textAlign: 'right' }}>{f.accDesc.length} characters</div>
              <Err k="accDesc" />
            </div>
          )}
        </div>

        <div className="action-bar">
          <span className="action-hint">{progress === 100 ? 'Ready to save' : `${checklist.length - doneCount} ${checklist.length - doneCount === 1 ? 'field' : 'fields'} left`}<kbd>⌘</kbd><kbd>↵</kbd></span>
          {isEdit
            ? <button className="btn" onClick={cancelEdit}>Cancel</button>
            : <button className="btn btn-ghost" onClick={() => { setF(emptyForm()); setErrors({}); }}>Clear form</button>}
          <button className="btn btn-primary btn-lg" onClick={save} disabled={saving}>
            {saving ? <><span className="spin" />Saving…</> : isEdit ? 'Save changes' : 'Save review'}
          </button>
        </div>
      </div>

      {/* Side panel */}
      <aside className="submit-aside">
        <div className="card sum-card" style={{ marginBottom: 0 }}>
          <div className="sum-top">
            <div className="ring" style={{ '--p': progress }}><span>{progress}%</span></div>
            <div>
              <div className="card-title" style={{ marginBottom: 2 }}>{isEdit ? 'Editing review' : 'New review'}</div>
              <div className="step-sub">{progress === 100 ? 'All set. You can save.' : 'Fill in the steps to save.'}</div>
            </div>
          </div>
          <ul className="checklist">
            {checklist.map(([l, ok]) => (
              <li key={l} className={ok ? 'ok' : ''}>
                <span className="ck">{ok && <svg width="10" height="10" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>}</span>
                {l}
              </li>
            ))}
          </ul>
          {(f.dealId || f.analyst || f.client) && (
            <div className="sum-live">
              <div className="sum-ref">{f.dealId.trim().toUpperCase() || '—'}</div>
              <div>{[f.analyst, f.client].filter(Boolean).join(' · ') || 'No analyst or client yet'}</div>
              {isIssue && f.accImpact && <span className={`badge ${f.accImpact === 'High' ? 'b-red' : f.accImpact === 'Medium' ? 'b-amber' : 'b-gray'}`} style={{ marginTop: 6 }}>{f.accImpact} impact</span>}
              {f.accStatus === 'No Issues' && <span className="badge b-green" style={{ marginTop: 6 }}>No issues</span>}
            </div>
          )}
        </div>
        <div className="card" style={{ marginBottom: 0 }}>
          <div className="metric-label">Your reviews this week</div>
          <div className="metric-val"><CountUp value={weekCount} /></div>
          <div className="metric-sub">Target: 3 per assigned analyst each day</div>
        </div>
        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-title" style={{ fontSize: 14 }}>Choosing the impact</div>
          <dl style={{ fontSize: 13.5, lineHeight: 1.5, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div><dt><span className="badge b-red">High</span></dt><dd style={{ color: 'var(--text2)', marginTop: 4 }}>Changes the outcome: wrong decision, amount or terms.</dd></div>
            <div><dt><span className="badge b-amber">Medium</span></dt><dd style={{ color: 'var(--text2)', marginTop: 4 }}>Could cause rework or a client complaint.</dd></div>
            <div><dt><span className="badge b-gray">Low</span></dt><dd style={{ color: 'var(--text2)', marginTop: 4 }}>Minor: formatting, notes or a typo with no effect.</dd></div>
          </dl>
        </div>
      </aside>
      <style>{`@media (max-width: 1000px){ .submit-grid{ grid-template-columns: 1fr !important; } }`}</style>
    </div>
  );
}
