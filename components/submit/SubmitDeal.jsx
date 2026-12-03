'use client';
import { useState, useEffect, useMemo } from 'react';
import { useData } from '../../hooks/useData';
import { useAuth } from '../../hooks/useAuth';
import { api } from '../../lib/api';
import { logActivity } from '../../lib/activity';
import { localDateStr, QA_ELIGIBLE_LOGIN_ANALYSTS } from '../../lib/constants';
import Modal from '../ui/Modal';
import SearchableDropdown from '../ui/SearchableDropdown';
import { toast } from '../ui/Toast';

const IMPACTS           = ['Low', 'Medium', 'High', 'N/A'];
const QUALITY_DISABLED  = false;
const EMPTY_FORM = {
  date: '', dealId: '', dealUrl: '', client: '', tl: '', analyst: '',
  accStatus: '', accImpact: '', accIssueType: '', accDesc: '',
  qualStatus: '', qualImpact: '', qualIssueType: '', qualDesc: '',
  submissionType: '',
};

// ── Status pill selector ──────────────────────────────
function StatusPills({ value, onChange, disabled, onDisabledClick }) {
  const noIssue  = value === 'No Issues';
  const hasIssue = value === 'Issue Found';

  function handleClick(val) {
    if (disabled) { if (onDisabledClick) onDisabledClick(); return; }
    onChange(val);
  }

  return (
    <div style={{ display: 'flex', gap: 8, marginTop: 4, opacity: disabled ? 0.45 : 1 }}>
      <button
        type="button"
        onClick={() => handleClick('No Issues')}
        style={{
          flex: 1, padding: '9px 0', borderRadius: 8,
          border: `2px solid ${noIssue ? '#2e7d32' : 'var(--border2)'}`,
          background: noIssue ? 'rgba(46,125,50,0.08)' : 'var(--bg2)',
          color: noIssue ? '#2e7d32' : 'var(--text3)',
          fontFamily: 'inherit', fontSize: 13, fontWeight: 600,
          cursor: disabled ? 'not-allowed' : 'pointer',
          transition: 'all .15s', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
        }}
      >
        <span style={{ fontSize: 15 }}>✓</span> No Issues
      </button>
      <button
        type="button"
        onClick={() => handleClick('Issue Found')}
        style={{
          flex: 1, padding: '9px 0', borderRadius: 8,
          border: `2px solid ${hasIssue ? '#c0392b' : 'var(--border2)'}`,
          background: hasIssue ? 'rgba(192,57,43,0.07)' : 'var(--bg2)',
          color: hasIssue ? '#c0392b' : 'var(--text3)',
          fontFamily: 'inherit', fontSize: 13, fontWeight: 600,
          cursor: disabled ? 'not-allowed' : 'pointer',
          transition: 'all .15s', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
        }}
      >
        <span style={{ fontSize: 15 }}>⚠</span> Issue Found
      </button>
    </div>
  );
}

// ── Section card with colored left border ─────────────
function ReviewCard({ color, label, children }) {
  return (
    <div style={{
      background: 'var(--bg2)',
      border: '1px solid var(--border)',
      borderLeft: `3px solid ${color}`,
      borderRadius: 10,
      marginBottom: '1rem',
      padding: '1.25rem',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: '1rem' }}>
        <div style={{ width: 7, height: 7, borderRadius: '50%', background: color, flexShrink: 0 }} />
        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text1)' }}>{label}</span>
      </div>
      {children}
    </div>
  );
}

// ── Issue Guide Modal ─────────────────────────────────
const IMPACT_GROUPS = [
  { key: 'High',   label: 'High impact',   color: '#c0392b' },
  { key: 'Medium', label: 'Medium impact', color: '#e65100' },
  { key: 'Low',    label: 'Low impact',    color: '#2e7d32' },
  { key: 'N/A',    label: 'N/A',           color: '#888'    },
  { key: '',       label: 'No suggestion', color: '#aaa'    },
];

function IssueGuideModal({ open, onClose, issueTypes, qualityIssueTypes }) {
  function IssueCard({ t, accentColor }) {
    const imp = t.suggestedImpact || '';
    const impColor = imp === 'High' ? '#c0392b' : imp === 'Medium' ? '#e65100' : imp === 'Low' ? '#2e7d32' : '#888';
    return (
      <div style={{
        padding: '.6rem .85rem', background: 'var(--bg3)',
        borderRadius: 7, marginBottom: '.35rem',
        borderLeft: `3px solid ${imp ? impColor : accentColor}`,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: t.desc ? 3 : 0 }}>
          <span style={{ fontWeight: 600, fontSize: 13, color: 'var(--text1)' }}>{t.name}</span>
          {imp && (
            <span style={{
              fontSize: 11, fontWeight: 600, color: impColor,
              background: `${impColor}18`, padding: '2px 7px', borderRadius: 10,
            }}>
              {imp}
            </span>
          )}
        </div>
        {t.desc && (
          <div style={{ fontSize: 12, color: 'var(--text3)', lineHeight: 1.55 }}>{t.desc}</div>
        )}
        {!t.desc && (
          <div style={{ fontSize: 12, color: 'var(--text5)', fontStyle: 'italic' }}>
            No description — edit in Settings → Issue types.
          </div>
        )}
      </div>
    );
  }

  function Section({ types, label, color }) {
    if (!types || types.length === 0) return null;
    return (
      <div style={{ marginBottom: '1.5rem' }}>
        {/* Section header */}
        <div style={{
          fontSize: 11, fontWeight: 700, color,
          textTransform: 'uppercase', letterSpacing: '.6px',
          paddingBottom: '.5rem', marginBottom: '.75rem',
          borderBottom: `2px solid ${color}`,
        }}>
          {label}
        </div>

        {/* Grouped by impact level */}
        {IMPACT_GROUPS.map(g => {
          const items = types.filter(t => (t.suggestedImpact || '') === g.key);
          if (!items.length) return null;
          return (
            <div key={g.key} style={{ marginBottom: '.75rem' }}>
              <div style={{
                fontSize: 11, fontWeight: 600, color: g.color,
                textTransform: 'uppercase', letterSpacing: '.4px',
                marginBottom: '.4rem',
                display: 'flex', alignItems: 'center', gap: 6,
              }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: g.color, display: 'inline-block' }} />
                {g.label}
              </div>
              {items.map(t => <IssueCard key={t.id} t={t} accentColor={color} />)}
            </div>
          );
        })}
      </div>
    );
  }

  const hasContent = (issueTypes?.length || 0) + (qualityIssueTypes?.length || 0) > 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Issue type guide"
      wide
      footer={<button className="btn" onClick={onClose}>Close</button>}
    >
      <p style={{ fontSize: 13, color: 'var(--text3)', marginBottom: '1.25rem', lineHeight: 1.5 }}>
        Reference for issue types and suggested impact levels. Changes in{' '}
        <strong>Settings → Issue types</strong> are reflected here automatically.
      </p>
      {hasContent ? (
        <>
          <Section types={issueTypes}        label="Accuracy issue types" color="#1a56db" />
          <Section types={qualityIssueTypes} label="Quality issue types"  color="#e65100" />
        </>
      ) : (
        <div className="empty">No issue types defined yet. Add them in Settings.</div>
      )}
    </Modal>
  );
}

// ── Main component ────────────────────────────────────
export default function SubmitDeal({ editDeal, onDone }) {
  const { S, setS }                  = useData();
  const { currentUser, canEditDeal, canOverrideType } = useAuth();

  const [f,         setF]         = useState(EMPTY_FORM);
  const [saving,    setSaving]    = useState(false);
  const [dupWarn,   setDupWarn]   = useState('');
  const [showGuide, setShowGuide] = useState(false);

  const isEdit = !!editDeal;

  const clientOpts  = useMemo(() => S.clients.map(c => c.name).sort(), [S.clients]);
  const analystOpts = useMemo(() => {
    if (f.submissionType === 'Login QA') {
      return S.analysts.filter(a => a.isLoginTeam).map(a => a.name).sort();
    }
    return S.analysts.filter(a => !a.isLoginTeam || QA_ELIGIBLE_LOGIN_ANALYSTS.has(a.name)).map(a => a.name).sort();
  }, [S.analysts, f.submissionType]);
  const accITOpts  = useMemo(() => {
    const isLoginQA = f.submissionType === 'Login QA';
    return S.issueTypes.filter(t => isLoginQA ? true : !t.isLoginIssue).map(t => t.name);
  }, [S.issueTypes, f.submissionType]);
  const qualITOpts = useMemo(() => {
    const isLoginQA = f.submissionType === 'Login QA';
    return S.qualityIssueTypes.filter(t => isLoginQA ? true : !t.isLoginIssue).map(t => t.name);
  }, [S.qualityIssueTypes, f.submissionType]);

  // Map issue type name → { desc, suggestedImpact } (for inline hints)
  const accITMap  = useMemo(() => Object.fromEntries(S.issueTypes.map(t => [t.name, t])),  [S.issueTypes]);
  const qualITMap = useMemo(() => Object.fromEntries(S.qualityIssueTypes.map(t => [t.name, t])), [S.qualityIssueTypes]);

  // Today's count — deals submitted by me today, grouped by analyst
  const todayCounts = useMemo(() => {
    const today = localDateStr(new Date().toISOString());
    const counts = {};
    (S.deals || []).forEach(d => {
      if (d.submittedBy !== currentUser?.name) return;
      if (localDateStr(d.createdAt) !== today) return;
      counts[d.analyst] = (counts[d.analyst] || 0) + 1;
    });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [S.deals, currentUser]);

  useEffect(() => {
    if (editDeal) {
      setF({
        date:           editDeal.date           || '',
        dealId:         editDeal.dealId         || '',
        dealUrl:        editDeal.dealUrl        || '',
        client:         editDeal.client         || '',
        tl:             editDeal.tl             || '',
        analyst:        editDeal.analyst        || '',
        accStatus:      editDeal.accStatus      || '',
        accImpact:      editDeal.accImpact      || '',
        accIssueType:   editDeal.accIssueType   || '',
        accDesc:        editDeal.accDesc        || '',
        qualStatus:     editDeal.qualStatus     || '',
        qualImpact:     editDeal.qualImpact     || '',
        qualIssueType:  editDeal.qualIssueType  || '',
        qualDesc:       editDeal.qualDesc       || '',
        submissionType: editDeal.submissionType || '',
      });
      setDupWarn('');
    } else {
      setF(EMPTY_FORM);
      setDupWarn('');
    }
  }, [editDeal]);

  // Auto-set submissionType based on department
  useEffect(() => {
    if (isEdit) return;
    const dept = currentUser?.department;
    const isWildcard = !!currentUser?.coReviewer;
    if (dept === 'Logins' && !isWildcard) setF(p => ({ ...p, submissionType: 'Login' }));
    else if (dept === 'Logins QA') setF(p => ({ ...p, submissionType: 'Login QA' }));
    else if (dept !== 'Hybrid' && !isWildcard && !canOverrideType()) setF(p => ({ ...p, submissionType: 'QA Review' }));
  }, [currentUser, isEdit]);

  // Default the date to the previous business day (the production day being reviewed)
  useEffect(() => {
    if (isEdit || f.date) return;
    const d = new Date();
    d.setDate(d.getDate() - (d.getDay() === 1 ? 3 : d.getDay() === 0 ? 2 : 1));
    setF(p => ({ ...p, date: localDateStr(d) }));
  }, [isEdit, f.date]);

  // Auto-fill TL when client changes
  useEffect(() => {
    if (!f.client) { setF(p => ({ ...p, tl: '' })); return; }
    const c = S.clients.find(c => c.name === f.client);
    if (c) setF(p => ({ ...p, tl: c.tl || '' }));
  }, [f.client, S.clients]);

  function upd(key, val) {
    setF(p => {
      const next = { ...p, [key]: val };
      if (key === 'submissionType' && !isEdit)            { next.analyst = ''; }
      if (key === 'submissionType' && val === 'Login')    { next.qualStatus = ''; next.qualImpact = ''; next.qualIssueType = ''; next.qualDesc = ''; }
      if (key === 'accStatus'  && val !== 'Issue Found') { next.accImpact  = ''; next.accIssueType  = ''; next.accDesc  = ''; }
      if (key === 'qualStatus' && val !== 'Issue Found') { next.qualImpact = ''; next.qualIssueType = ''; next.qualDesc = ''; }
      return next;
    });
  }

  function checkDup(val) {
    const id = (val || '').trim().toLowerCase().replace(/^#/, '');
    if (!id) { setDupWarn(''); return; }
    // Login QA is a separate workflow — the same Deal ID there doesn't collide
    // with a Login / QA Review submission, so only compare against those two.
    const matches = S.deals.filter(d =>
      String(d.dealId || '').toLowerCase().replace(/^#/, '') === id &&
      (d.submissionType === 'Login' || d.submissionType === 'QA Review') &&
      (!isEdit || String(d.id) !== String(editDeal?.id))
    );
    if (!matches.length) { setDupWarn(''); return; }
    const lines = matches.slice(0, 3).map(d =>
      `${d.date || '—'} · ${d.client || '—'} · ${d.submittedBy || '—'}`
    ).join('\n');
    const more = matches.length > 3 ? `\n+${matches.length - 3} more…` : '';
    setDupWarn(`This Deal ID already exists ${matches.length} time${matches.length !== 1 ? 's' : ''}:\n${lines}${more}\nThis deal cannot be submitted again.`);
  }

  // Dynamic hint: reads desc + suggestedImpact from S
  function IssueHint({ issueType, map }) {
    const t = map[issueType];
    if (!issueType || !t || (!t.desc && !t.suggestedImpact)) return null;
    const impactColor = t.suggestedImpact === 'High' ? '#c0392b' : t.suggestedImpact === 'Medium' ? '#e65100' : t.suggestedImpact === 'Low' ? '#2e7d32' : '#555';
    return (
      <div style={{
        marginTop: 8, padding: '8px 12px',
        background: 'rgba(26,86,219,0.05)',
        border: '1px solid rgba(26,86,219,0.18)',
        borderRadius: 7, fontSize: 12, lineHeight: 1.5,
      }}>
        {t.suggestedImpact && (
          <div style={{ marginBottom: t.desc ? 4 : 0 }}>
            Suggested impact:{' '}
            <strong style={{ color: impactColor }}>{t.suggestedImpact}</strong>
          </div>
        )}
        {t.desc && <div style={{ color: '#1565c0' }}>{t.desc}</div>}
      </div>
    );
  }

  function clear() {
    setF(EMPTY_FORM);
    setDupWarn('');
    if (onDone) onDone();
  }

  async function submit() {
    if (!isEdit && dupWarn) {
      toast('This Deal ID already exists. Find a different deal to review.', 'err');
      return;
    }
    if (!f.date || !f.client || !f.dealId.trim() || !f.analyst || !f.accStatus) {
      toast('Please fill in all required fields (*).', 'err');
      return;
    }
    if (f.accStatus === 'Issue Found' && (!f.accImpact || !f.accIssueType)) {
      toast('Accuracy review: please select an Impact level and Issue type.', 'err');
      return;
    }
    if (!qualDisabled && f.qualStatus === 'Issue Found' && (!f.qualImpact || !f.qualIssueType)) {
      toast('Quality review: please select an Impact level and Issue type.', 'err');
      return;
    }
    if (!f.submissionType) {
      toast('Please select a submission type (Login or QA Review).', 'err');
      return;
    }
    if (isEdit && !canEditDeal(editDeal)) {
      toast('You can only edit deals you submitted.', 'err');
      return;
    }
    setSaving(true);
    const TRACKED = ['date','dealId','dealUrl','client','analyst','accStatus','accImpact','accIssueType','accDesc','qualStatus','qualImpact','qualIssueType','qualDesc','submissionType'];
    const changed = isEdit && TRACKED.some(k => (f[k] || '') !== (editDeal[k] || ''));
    const deal = {
      ...f,
      dealId: f.dealId.trim(), dealUrl: f.dealUrl.trim(),
      submittedBy: isEdit ? (editDeal.submittedBy || '') : (currentUser?.name || ''),
      ...(isEdit ? { editedBy: changed ? (currentUser?.name || '') : '', editedAt: changed ? new Date().toISOString() : null } : { editedBy: '', editedAt: null }),
      ...(qualDisabled ? { qualStatus: '', qualImpact: '', qualIssueType: '', qualDesc: '' } : {}),
    };
    try {
      const res = await api({
        action: isEdit ? 'updateDeal' : 'saveDeal',
        data:   JSON.stringify(isEdit ? { ...deal, id: editDeal.id } : deal),
      });
      if (res.success !== false) {
        if (isEdit) {
          const updated = { ...editDeal, ...deal, id: editDeal.id };
          setS(prev => ({ ...prev, deals: prev.deals.map(d => String(d.id) === String(editDeal.id) ? updated : d) }));
          logActivity('edit', `Updated deal ${deal.dealId}`, currentUser?.name);
          toast('Updated successfully.', 'ok');
        } else {
          const newDeal = { ...deal, id: res.id, createdAt: new Date().toISOString() };
          setS(prev => ({ ...prev, deals: [newDeal, ...prev.deals] }));
          logActivity('add', `Submitted deal ${deal.dealId}`, currentUser?.name);
          toast('Submitted successfully.', 'ok');
          setF(EMPTY_FORM);
          setDupWarn('');
        }
        if (onDone) onDone();
      } else {
        toast(res.error || 'Error saving deal. Try again.', 'err');
      }
    } catch {
      toast('Connection error. Try again.', 'err');
    } finally {
      setSaving(false);
    }
  }

  // Quality is judged on QA Reviews and Login QA audits; Logins are accuracy-only.
  const qualDisabled = !f.submissionType || f.submissionType === 'Login';
  const accIssue  = f.accStatus  === 'Issue Found';
  const qualIssue = f.qualStatus === 'Issue Found';

  return (
    <div>
      {/* ── Page header ───────────────────────────────── */}
      <div className="sh">
        <div>
          <div className="stitle">
            {isEdit ? 'Edit Review' : 'Submit Deal Review'}
          </div>
          {isEdit && (
            <div style={{ fontSize: 12, color: 'var(--text4)', marginTop: 2 }}>
              Editing <strong style={{ color: 'var(--text2)' }}>{editDeal.dealId}</strong>
              {editDeal.client ? ` · ${editDeal.client}` : ''}
            </div>
          )}
        </div>
        <button
          className="btn btn-sm btn-info"
          onClick={() => setShowGuide(true)}
        >
          Show guide
        </button>
      </div>

      {/* ── Today's count ────────────────────────────── */}
      {!isEdit && todayCounts.length > 0 && (
        <div style={{ marginBottom: '1rem', padding: '10px 14px', borderRadius: 8, background: 'var(--bg2)', border: '1px solid var(--border)', fontSize: 12 }}>
          <div style={{ fontWeight: 700, color: 'var(--text2)', marginBottom: 8 }}>Today&apos;s submissions</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 14px' }}>
            {todayCounts.map(([analyst, count]) => (
              <div
                key={analyst}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6,
                  padding: '3px 10px', borderRadius: 999,
                  background: f.analyst === analyst ? 'rgba(26,86,219,0.1)' : 'var(--bg3)',
                  border: `1.5px solid ${f.analyst === analyst ? '#1a56db' : 'var(--border)'}`,
                  color: f.analyst === analyst ? '#1a56db' : 'var(--text3)',
                  fontWeight: f.analyst === analyst ? 700 : 500,
                  transition: 'all .15s',
                }}
              >
                <span>{analyst}</span>
                <span style={{
                  background: f.analyst === analyst ? '#1a56db' : 'var(--text4)',
                  color: '#fff', borderRadius: 999, fontSize: 10,
                  fontWeight: 700, padding: '1px 6px', minWidth: 18, textAlign: 'center',
                }}>{count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Submission Type ───────────────────────────── */}
      <div className="card" style={{ marginBottom: '1rem' }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text2)', marginBottom: '.75rem' }}>
          Submission type *
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {['Login', 'QA Review', 'Login QA'].map(t => {
            const dept = currentUser?.department;
            const isHybrid    = dept === 'Hybrid';
            const isLogins    = dept === 'Logins';
            const isLoginsQA  = dept === 'Logins QA';
            const isWildcard  = !!currentUser?.coReviewer;
            const canOverride     = canOverrideType();
            // Each dept can only select their valid type(s)
            const disabled = canOverride ? false
              : isWildcard ? t === 'Login QA'
              : isLogins   ? t !== 'Login'
              : isHybrid   ? t === 'Login QA'
              : isLoginsQA ? false
              : t !== 'QA Review'; // QA / Management
            return (
              <button
                key={t}
                type="button"
                disabled={disabled}
                onClick={() => !disabled && upd('submissionType', t)}
                style={{
                  flex: 1, padding: '10px 0', borderRadius: 8, fontFamily: 'inherit', fontSize: 13, fontWeight: 600, transition: 'all .15s',
                  cursor: disabled ? 'not-allowed' : 'pointer',
                  opacity: disabled ? 0.35 : 1,
                  border: `2px solid ${f.submissionType === t ? '#1a56db' : 'var(--border2)'}`,
                  background: f.submissionType === t ? 'rgba(26,86,219,0.08)' : 'var(--bg2)',
                  color: f.submissionType === t ? '#1a56db' : 'var(--text3)',
                }}
              >
                {t}
              </button>
            );
          })}
        </div>
        {canOverrideType() && (
          <div style={{ fontSize: 12, color: '#1a56db', marginTop: '.5rem' }}>
            Select <strong>QA Review</strong>, <strong>Login</strong>, or <strong>Login QA</strong> depending on the type of submission.
          </div>
        )}
        {!canOverrideType() && currentUser?.department === 'Hybrid' && (
          <div style={{ fontSize: 12, color: 'var(--text4)', marginTop: '.5rem' }}>
            Select <strong>Login</strong> or <strong>QA Review</strong> depending on the type of submission.
          </div>
        )}
        {!canOverrideType() && currentUser?.department === 'Logins' && !currentUser?.coReviewer && (
          <div style={{ fontSize: 12, color: 'var(--text4)', marginTop: '.5rem' }}>
            Logins department submissions are set as <strong>Login</strong>.
          </div>
        )}
        {!canOverrideType() && !!currentUser?.coReviewer && (
          <div style={{ fontSize: 12, color: 'var(--text4)', marginTop: '.5rem' }}>
            Select <strong>Login</strong> or <strong>QA Review</strong> depending on the type of submission.
          </div>
        )}
        {!canOverrideType() && currentUser?.department === 'Logins QA' && (
          <div style={{ fontSize: 12, color: 'var(--text4)', marginTop: '.5rem' }}>
            Select <strong>Login QA</strong> to audit your team&apos;s logins, <strong>Login</strong> for your own UW floor logins, or <strong>QA Review</strong> for Hybrid team support.
          </div>
        )}
        {!canOverrideType() && currentUser?.department !== 'Logins' && currentUser?.department !== 'Hybrid' && currentUser?.department !== 'Logins QA' && (
          <div style={{ fontSize: 12, color: 'var(--text4)', marginTop: '.5rem' }}>
            Auto-selected as <strong>QA Review</strong>. Login option is only available for the Logins and Hybrid departments.
          </div>
        )}
      </div>

      {/* ── Deal Info ─────────────────────────────────── */}
      <div className="card" style={{ marginBottom: '1rem' }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text2)', marginBottom: '1rem' }}>
          Deal Information
        </div>

        <div className="grid2">
          <div>
            <label>Review date *</label>
            <input type="date" value={f.date} onChange={e => upd('date', e.target.value)} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 2 }}>
              <label style={{ margin: 0 }}>Deal ID *</label>
              <span style={{ fontSize: 11, color: 'var(--text4)' }}>e.g. #234001</span>
            </div>
            <input
              type="text" value={f.dealId} placeholder="#234001"
              onChange={e => {
                const clean = e.target.value.replace(/[^#0-9]/g, '');
                upd('dealId', clean);
                checkDup(clean);
              }}
              autoComplete="off"
            />
            {dupWarn && (
              <div style={{
                marginTop: 6, padding: '8px 10px',
                background: 'rgba(192,57,43,0.07)', border: '1px solid rgba(192,57,43,0.4)',
                borderRadius: 7, fontSize: 12, color: '#c0392b',
                whiteSpace: 'pre-line', lineHeight: 1.5, fontWeight: 500,
              }}>
                🚫 {dupWarn}
              </div>
            )}
          </div>
          <div style={{ gridColumn: '1/-1' }}>
            <label>Deal URL <span style={{ color: 'var(--text5)', fontWeight: 400 }}>(optional)</span></label>
            <input type="url" value={f.dealUrl} placeholder="https://..." onChange={e => upd('dealUrl', e.target.value)} />
          </div>
          <div>
            <label>Client *</label>
            <SearchableDropdown options={clientOpts} value={f.client} onChange={v => upd('client', v)} placeholder="Select client" />
          </div>
          <div>
            <label>Team leader</label>
            <input type="text" value={f.tl} disabled style={{ color: 'var(--text4)' }} placeholder="Auto-filled from client" />
          </div>
        </div>

        <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--border3)' }}>
          <label style={{ marginTop: 0 }}>Analyst being reviewed *</label>
          <div style={{ maxWidth: 320 }}>
            <SearchableDropdown options={analystOpts} value={f.analyst} onChange={v => upd('analyst', v)} placeholder="Select analyst" />
          </div>
        </div>
      </div>

      {/* ── Accuracy Review ──────────────────────────── */}
      <ReviewCard color="#1a56db" label="Accuracy Review">
        <label style={{ marginTop: 0 }}>Status *</label>
        <StatusPills value={f.accStatus} onChange={v => upd('accStatus', v)} />

        {accIssue && (
          <div style={{ marginTop: '1rem' }}>
            <div className="grid2">
              <div>
                <label style={{ marginTop: 0 }}>Impact level</label>
                <select value={f.accImpact} onChange={e => upd('accImpact', e.target.value)}>
                  <option value="">Select impact</option>
                  {IMPACTS.map(i => <option key={i}>{i}</option>)}
                </select>
              </div>
              <div>
                <label style={{ marginTop: 0 }}>Issue type</label>
                <SearchableDropdown
                  options={accITOpts} value={f.accIssueType}
                  onChange={v => upd('accIssueType', v)}
                  placeholder="Select type" allowBlank blankLabel="— none —"
                />
                <IssueHint issueType={f.accIssueType} map={accITMap} />
              </div>
            </div>
            <label>Description of issue</label>
            <textarea
              value={f.accDesc} rows={3}
              onChange={e => upd('accDesc', e.target.value)}
              placeholder="Describe the accuracy issue found…"
            />
          </div>
        )}
        {f.accStatus === 'No Issues' && (
          <div style={{ marginTop: '1rem' }}>
            <label>Additional notes</label>
            <textarea
              value={f.accDesc} rows={3}
              onChange={e => upd('accDesc', e.target.value)}
              placeholder="Optional notes…"
            />
          </div>
        )}
      </ReviewCard>

      {/* ── Quality Review ───────────────────────────── */}
      <ReviewCard color={qualDisabled ? '#aaa' : '#e65100'} label="Quality Review">
        {qualDisabled && (
          <div style={{
            marginBottom: '1rem', padding: '8px 12px',
            background: '#fffbeb', border: '1px solid #fcd34d',
            borderRadius: 7, fontSize: 12, color: '#92400e',
          }}>
            {f.submissionType ? <>Quality reviews do not apply to <strong>Login</strong> submissions.</> : <>Choose a submission type first.</>}
          </div>
        )}
        <label style={{ marginTop: 0 }}>Status</label>
        <StatusPills
          value={f.qualStatus}
          onChange={v => upd('qualStatus', v)}
          disabled={qualDisabled}
          onDisabledClick={() => toast('Quality reviews are only available for Login QA submissions.', 'warn')}
        />

        {qualIssue && (
          <div style={{ marginTop: '1rem' }}>
            <div className="grid2">
              <div>
                <label style={{ marginTop: 0 }}>Impact level</label>
                <select value={f.qualImpact} onChange={e => upd('qualImpact', e.target.value)}>
                  <option value="">Select impact</option>
                  {IMPACTS.map(i => <option key={i}>{i}</option>)}
                </select>
              </div>
              <div>
                <label style={{ marginTop: 0 }}>Issue type</label>
                <SearchableDropdown
                  options={qualITOpts} value={f.qualIssueType}
                  onChange={v => upd('qualIssueType', v)}
                  placeholder="Select type" allowBlank blankLabel="— none —"
                />
                <IssueHint issueType={f.qualIssueType} map={qualITMap} />
              </div>
            </div>
            <label>Description of issue</label>
            <textarea
              value={f.qualDesc} rows={3}
              onChange={e => upd('qualDesc', e.target.value)}
              placeholder="Describe the quality issue found…"
            />
          </div>
        )}
        {f.qualStatus === 'No Issues' && (
          <div style={{ marginTop: '1rem' }}>
            <label>Additional notes</label>
            <textarea
              value={f.qualDesc} rows={3}
              onChange={e => upd('qualDesc', e.target.value)}
              placeholder="Optional notes…"
            />
          </div>
        )}
      </ReviewCard>

      {/* ── Actions ──────────────────────────────────── */}
      <div style={{ marginBottom: '0.75rem', padding: '10px 14px', borderRadius: 8, background: 'rgba(230,81,0,0.07)', border: '1.5px solid rgba(230,81,0,0.35)', fontSize: 13, color: '#7a3500', lineHeight: 1.6 }}>
        <span style={{ fontWeight: 700, fontSize: 14 }}>⚠ Submission type reminder</span><br />
        Select <strong>Login</strong> if the deal was sent to the Logins dept for processing.<br />
        Select <strong>QA Review</strong> if the analyst was scheduled for an underwriting review.
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <button
          className="btn btn-primary"
          onClick={submit}
          disabled={saving}
          style={{ minWidth: 140, justifyContent: 'center' }}
        >
          {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Submit review'}
        </button>
        {isEdit && <button className="btn" onClick={clear}>Cancel</button>}
        <button className="btn" onClick={clear} style={{ color: 'var(--text4)', marginLeft: 'auto' }}>
          Clear form
        </button>
      </div>

      {/* ── Issue Guide Modal ─────────────────────────── */}
      <IssueGuideModal
        open={showGuide}
        onClose={() => setShowGuide(false)}
        issueTypes={S.issueTypes}
        qualityIssueTypes={S.qualityIssueTypes}
      />
    </div>
  );
}
