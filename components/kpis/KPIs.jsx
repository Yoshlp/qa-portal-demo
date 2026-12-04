'use client';
import { useState, useMemo } from 'react';
import { useData } from '../../hooks/useData';
import { useAuth } from '../../hooks/useAuth';
import { api } from '../../lib/api';
import { logActivity } from '../../lib/activity';
import SearchableDropdown from '../ui/SearchableDropdown';
import Modal from '../ui/Modal';
import { toast } from '../ui/Toast';
import { ini } from '../../lib/constants';
import Chart from '../ui/Chart';
import CountUp from '../ui/CountUp';

// Every analyst counts toward department coverage.
function isQaAnalyst() {
  return true;
}

// ── Reviewer KPI thresholds ───────────────────────────
// Each reviewer is auto-assigned whichever analysts they've reviewed at all
// this week; for each of those analysts they must review DAILY_TARGET deals
// per day — specifically deals dated the previous business day (yesterday's
// production), not just any deal from that analyst.
const DAILY_TARGET = 3;


// ── Day helpers (local calendar day, not UTC) ────────
function localDateStr(dateInput) {
  const d = new Date(dateInput);
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
// The workweek runs Mon–Fri, so "yesterday" for a Monday deal is the
// previous Friday, not Sunday (analysts don't submit on weekends).
function prevBusinessDayStr(dayStr) {
  const [y, m, d] = dayStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const back = dt.getDay() === 1 ? 3 : 1; // Monday → back to Friday, else → previous day
  dt.setDate(dt.getDate() - back);
  return localDateStr(dt);
}
function fmtDayLabel(dayStr) {
  const [y, m, d] = dayStr.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short', month: 'numeric', day: 'numeric' });
}
function fmtShortDate(dayStr) {
  const [y, m, d] = dayStr.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// ── Analyst KPI thresholds ───────────────────────────
const ISSUE_RATE_TARGET   = 20;
const HIGH_IMPACT_MAX     = 2;
const CRITICAL_MAX        = 3;

const CRITICAL_KEYWORDS     = ['financial accuracy', 'breakdown', 'deal structure'];
const COMPLETENESS_KEYWORDS = ['data completeness'];

function isCritical(t)    { return !!t && CRITICAL_KEYWORDS.some(k => t.toLowerCase().includes(k)); }
function isCompleteness(t){ return !!t && COMPLETENESS_KEYWORDS.some(k => t.toLowerCase().includes(k)); }

// ── Shared week helpers ──────────────────────────────
function getWeekBounds(offset = 0) {
  const now = new Date();
  const dow = now.getDay();
  const daysToMonday = dow === 0 ? -6 : 1 - dow;
  const monday = new Date(now);
  monday.setDate(now.getDate() + daysToMonday + offset * 7);
  monday.setHours(0, 0, 0, 0);
  const friday = new Date(monday);
  friday.setDate(monday.getDate() + 4);
  friday.setHours(23, 59, 59, 999);
  return { monday, friday };
}

function fmtWeek(date) {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// ── Trend storage (localStorage) ────────────────────
const TREND_KEY = 'qa_analyst_trends';
function loadTrends() {
  try { return JSON.parse(localStorage.getItem(TREND_KEY) || '{}'); }
  catch { return {}; }
}

// ── Shared UI pieces ────────────────────────────────
const Chev = ({ dir }) => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d={dir === 'l' ? 'M10 3L5 8l5 5' : 'M6 3l5 5-5 5'} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

function WeekNav({ weekOffset, setWeekOffset, monday, friday }) {
  const isCurrentWeek = weekOffset === 0;
  return (
    <div className="kp-week">
      <div className="kp-stepper">
        <button className="icon-btn" aria-label="Previous week" onClick={() => setWeekOffset(o => o - 1)}><Chev dir="l" /></button>
        <div className="kp-week-label" aria-live="polite">
          <b>{fmtWeek(monday)} – {fmtWeek(friday)}</b>
          <span>{friday.getFullYear()}</span>
          {isCurrentWeek && <span className="badge b-blue">In progress</span>}
        </div>
        <button className="icon-btn" aria-label="Next week" onClick={() => setWeekOffset(o => o + 1)} disabled={isCurrentWeek}><Chev dir="r" /></button>
      </div>
      {!isCurrentWeek && <button className="btn btn-sm kp-today" onClick={() => setWeekOffset(0)}>Back to this week</button>}
    </div>
  );
}

// Big number tile with an optional progress bar and a tone (ok / warn / bad)
function Tile({ label, value, unit, sub, pct, tone }) {
  return (
    <div className={`kp-tile${tone ? ' ' + tone : ''}`}>
      <div className="kp-tile-label">{label}</div>
      <div className="kp-tile-val">
        {typeof value === 'number' ? <CountUp value={value} /> : value}
        {unit && <span className="kp-tile-unit">{unit}</span>}
      </div>
      {pct != null && <div className="kp-meter sm"><div style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} /></div>}
      {sub && <div className="kp-tile-sub">{sub}</div>}
    </div>
  );
}

function ScoreChip({ score, total, minPass }) {
  const isOnTrack = score >= minPass;
  const isWatch   = score === minPass - 1;
  return (
    <span className="kp-score">
      <span className={`badge ${isOnTrack ? 'b-green' : isWatch ? 'b-amber' : 'b-red'}`}>{isOnTrack ? 'On track' : isWatch ? 'Watch' : 'Needs attention'}</span>
      <span className="kp-score-n">{score}/{total}</span>
    </span>
  );
}

// ═══════════════════════════════════════════════════════
// SUB-TAB — QA Reviewers
// ═══════════════════════════════════════════════════════
function ReviewerKPIs({ weekOffset, setWeekOffset }) {
  const { S, loadAll } = useData();
  const { currentUser, canApproveExceptions } = useAuth();
  const [selectedReviewer, setSelectedReviewer] = useState('');
  const [exModal,  setExModal]  = useState({ open: false, reviewer: '', analyst: '', day: null });
  const [exReason, setExReason] = useState('');
  const [exSaving, setExSaving] = useState(false);
  const [collapsed, setCollapsed] = useState(() => new Set());

  const { monday, friday } = useMemo(() => getWeekBounds(weekOffset), [weekOffset]);
  const isFuture  = weekOffset > 0;
  const mondayStr = useMemo(() => monday.toISOString().slice(0, 10), [monday]);

  const qaUserNames = useMemo(
    () => new Set(S.users.filter(u => {
      return (u.department || 'QA') === 'QA' || u.role === 'admin';
    }).map(u => u.name || u.username).filter(Boolean)),
    [S.users]
  );

  const hybridNames = useMemo(
    () => new Set(S.users.filter(u => u.department === 'Hybrid').map(u => u.name || u.username).filter(Boolean)),
    [S.users]
  );

  const wildcardNames = useMemo(
    () => new Set(S.users.filter(u => !!u.coReviewer).map(u => u.name || u.username).filter(Boolean)),
    [S.users]
  );

  const reviewerOpts = useMemo(() => {
    const individual = [...qaUserNames].filter(n => !hybridNames.has(n) && !wildcardNames.has(n)).sort();
    const opts = [...individual];
    if (hybridNames.size > 0)  opts.push('Hybrid Team');
    if (wildcardNames.size > 0) opts.push('Co-Reviews');
    return opts;
  }, [qaUserNames, hybridNames, wildcardNames]);

  const weekDeals = useMemo(() => S.deals.filter(d => {
    if (!d.createdAt) return false;
    // Only standard reviews count toward the daily target
    if ((d.submissionType || 'Standard Review') !== 'Standard Review') return false;
    const t = new Date(d.createdAt);
    return t >= monday && t <= friday;
  }), [S.deals, monday, friday]);

  // Only days that have already happened count toward the daily quota — no
  // penalizing reviewers for days that haven't occurred yet in the current week.
  const weekDays = useMemo(() => {
    const days = [];
    const today = new Date(); today.setHours(23, 59, 59, 999);
    for (let i = 0; i < 5; i++) {
      const day = new Date(monday);
      day.setDate(monday.getDate() + i);
      if (day <= today) days.push(localDateStr(day));
    }
    return days;
  }, [monday]);

  const coverageMetrics = useMemo(() => {
    const approvedExceptionNames = new Set(
      S.exceptions
        .filter(e => e.status === 'approved' && e.weekStart === mondayStr)
        .map(e => e.analystName)
    );
    const qaAnalysts = S.analysts.filter(a => isQaAnalyst(a) && !approvedExceptionNames.has(a.name));
    const total      = qaAnalysts.length;
    const analystDealCount = {};
    weekDeals.forEach(d => {
      if (d.analyst) analystDealCount[d.analyst] = (analystDealCount[d.analyst] || 0) + 1;
    });
    // "Covered" now just means someone has picked this analyst up at all this
    // week — the daily 3-per-day target is checked per-reviewer below, not here.
    const covered   = qaAnalysts.filter(a => (analystDealCount[a.name] || 0) > 0).length;
    const pct       = total ? Math.round(covered / total * 100) : 0;
    const uncovered = qaAnalysts.filter(a => (analystDealCount[a.name] || 0) === 0).map(a => a.name);
    return { total, covered, pct, uncovered };
  }, [S.analysts, S.exceptions, weekDeals, mondayStr]);

  const reviewers = useMemo(() => {
    const totalAnalysts = S.analysts.filter(isQaAnalyst).length;

    // Assignment is automatic: whichever analysts a reviewer has touched at
    // all this week become "theirs" for tracking purposes (any day, any count).
    const anyMap = {}; // anyMap[reviewer] = Set(analyst names touched this week)
    // Counts grouped by the deal's own `date` field — NOT by which day it was
    // submitted. Catching up Tuesday on Monday's backlog still satisfies
    // Monday's box, as long as the deal is dated correctly; what matters is
    // whether 3 deals for that date exist anywhere in this week's work, not
    // which specific day they were logged.
    const dateCounts = {}; // dateCounts[dateStr][reviewer][analyst] = count

    weekDeals.forEach(d => {
      const rev = d.submittedBy || '(unknown)';
      const an  = d.analyst     || '(unknown)';
      if (!anyMap[rev]) anyMap[rev] = new Set();
      anyMap[rev].add(an);

      const dt = String(d.date || '').slice(0, 10);
      if (!dt) return;
      if (!dateCounts[dt]) dateCounts[dt] = {};
      if (!dateCounts[dt][rev]) dateCounts[dt][rev] = {};
      dateCounts[dt][rev][an] = (dateCounts[dt][rev][an] || 0) + 1;
    });

    // Other QA/Hybrid/wildcard reviewers who also logged deals for this
    // analyst dated `dateStr` (excluding the given reviewer set) — this is
    // the co-review credit source.
    function othersFor(dateStr, analyst, excludeNames) {
      const bucket = dateCounts[dateStr] || {};
      const out = [];
      Object.entries(bucket).forEach(([reviewer, analystMap]) => {
        if (!qaUserNames.has(reviewer) || excludeNames.has(reviewer)) return;
        const c = analystMap[analyst];
        if (c) out.push({ name: reviewer, count: c });
      });
      return out;
    }

    function buildAnalystDays(analyst, selfNames, weekException, dayExceptionMap, groupHybrid) {
      const selfSet = new Set(selfNames);
      return weekDays.map(dayStr => {
        const dateStr = prevBusinessDayStr(dayStr);
        const dayException = dayExceptionMap[dateStr] || null;
        const bucket  = dateCounts[dateStr] || {};
        const count   = selfNames.reduce((s, name) => s + ((bucket[name] || {})[analyst] || 0), 0);
        let sharedWith = othersFor(dateStr, analyst, selfSet);
        if (groupHybrid) {
          const hybridTotal = sharedWith.filter(r => hybridNames.has(r.name)).reduce((s, r) => s + r.count, 0);
          const rest         = sharedWith.filter(r => !hybridNames.has(r.name));
          sharedWith = [...rest, ...(hybridTotal > 0 ? [{ name: 'Hybrid Team', count: hybridTotal }] : [])];
        }
        const isShared      = sharedWith.length > 0;
        const combinedCount = count + sharedWith.reduce((s, r) => s + r.count, 0);
        const exempt        = weekException?.status === 'approved' || dayException?.status === 'approved';
        const effective     = exempt ? DAILY_TARGET : (isShared ? combinedCount : count);
        // Today is still in progress: don't count it as missed until the day is over
        const inProgress    = dayStr === localDateStr(new Date()) && effective < DAILY_TARGET;
        const met           = effective >= DAILY_TARGET || inProgress;
        return { dayStr, dateStr, count, sharedWith, isShared, combinedCount, met, inProgress, exception: dayException };
      });
    }

    // Every deal actually submitted this week for this analyst, grouped by its
    // own `date` field — regardless of whether that date matches the strict
    // daily requirement. This is what makes backlog/catch-up work visible
    // (e.g. deals dated the 8th/9th worked through on Mon/Tue), and shows at a
    // glance which dates are still missing entirely.
    function buildAllDates(analyst, selfSet) {
      const counts = {};
      weekDeals.forEach(d => {
        if (!selfSet.has(d.submittedBy)) return;
        if (d.analyst !== analyst) return;
        const dt = String(d.date || '').slice(0, 10);
        if (!dt) return;
        counts[dt] = (counts[dt] || 0) + 1;
      });
      return Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)).map(([date, count]) => ({ date, count }));
    }

    function buildReviewerEntry(reviewerKey, selfNames, isHybrid, isCoReview, members, groupHybrid) {
      const analystSet = new Set();
      selfNames.forEach(name => (anyMap[name] || new Set()).forEach(an => analystSet.add(an)));
      if (analystSet.size === 0) return null;
      const selfSet = new Set(selfNames);

      const analysts = [...analystSet].sort().map(analyst => {
        const allExceptions = S.exceptions.filter(e =>
          e.weekStart === mondayStr && e.reviewerName === reviewerKey && e.analystName === analyst
        );
        const exception = allExceptions.find(e => !e.day) || null;
        const dayExceptionMap = {};
        allExceptions.forEach(e => { if (e.day) dayExceptionMap[e.day] = e; });

        const days       = buildAnalystDays(analyst, selfNames, exception, dayExceptionMap, groupHybrid);
        const totalCount = days.reduce((s, d) => s + d.count, 0);
        const allMet      = exception?.status === 'approved' ? true : (days.length > 0 && days.every(d => d.met));
        const allDates    = buildAllDates(analyst, selfSet);
        const weekTotal   = allDates.reduce((s, d) => s + d.count, 0);
        return { analyst, days, allMet, exception, totalCount, allDates, weekTotal };
      });

      const quotaAnalysts = analysts.filter(a => a.exception?.status !== 'approved');
      const allMin        = quotaAnalysts.length > 0 && quotaAnalysts.every(a => a.allMet);
      const total         = analysts.reduce((s, a) => s + a.totalCount, 0);
      const uniqueCount   = analysts.length;
      const contribution  = totalAnalysts ? Math.round(uniqueCount / totalAnalysts * 100) : 0;
      return { reviewer: reviewerKey, analysts, total, allMin, uniqueCount, contribution, isHybrid, isCoReview, members };
    }

    const result = [];

    // Individual QA reviewers (non-Hybrid, non-wildcard)
    [...qaUserNames].filter(n => !hybridNames.has(n) && !wildcardNames.has(n)).forEach(name => {
      const entry = buildReviewerEntry(name, [name], false, false, [], false);
      if (entry) result.push(entry);
    });

    // Hybrid Team — merge all Hybrid members into one entry
    if (hybridNames.size > 0) {
      const members = [...hybridNames].filter(n => (anyMap[n] || new Set()).size > 0).sort();
      const entry = buildReviewerEntry('Hybrid Team', [...hybridNames], true, false, members, false);
      if (entry) result.push(entry);
    }

    // Co-Reviews — merge all wildcard members into one entry
    if (wildcardNames.size > 0) {
      const members = [...wildcardNames].filter(n => (anyMap[n] || new Set()).size > 0).sort();
      const entry = buildReviewerEntry('Co-Reviews', [...wildcardNames], false, true, members, true);
      if (entry) result.push(entry);
    }

    return result.sort((a, b) => b.total - a.total);
  }, [S.analysts, S.exceptions, weekDeals, weekDays, qaUserNames, hybridNames, wildcardNames, mondayStr]);

  const visibleReviewers = useMemo(
    () => selectedReviewer ? reviewers.filter(r => r.reviewer === selectedReviewer) : reviewers,
    [reviewers, selectedReviewer]
  );

  const totalDeals    = weekDeals.length;
  const onTrackCount  = reviewers.filter(r => r.allMin).length;
  const coverageColor = coverageMetrics.pct === 100 ? 'var(--ok)'
    : coverageMetrics.pct >= 75 ? 'var(--warn)' : 'var(--bad)';

  async function proposeException() {
    if (!exReason.trim()) { toast('Please enter a reason.', 'err'); return; }
    setExSaving(true);
    const autoApprove = canApproveExceptions();
    await api({
      action: 'saveException',
      data: JSON.stringify({
        weekStart:    mondayStr,
        reviewerName: exModal.reviewer,
        analystName:  exModal.analyst,
        day:          exModal.day || null,
        reason:       exReason.trim(),
        status:       autoApprove ? 'approved' : 'pending',
        proposedBy:   currentUser?.name,
        resolvedBy:   autoApprove ? currentUser?.name : null,
        resolvedAt:   autoApprove ? new Date().toISOString() : null,
      }),
    });
    const scopeLabel = exModal.day ? `on ${fmtShortDate(exModal.day)}` : 'for the week';
    if (!autoApprove) {
      logActivity('info', `Exception requested: ${exModal.reviewer} / ${exModal.analyst} ${scopeLabel} — "${exReason.trim()}"`, currentUser?.name);
    }
    setExSaving(false);
    setExModal({ open: false, reviewer: '', analyst: '', day: null });
    setExReason('');
    toast(autoApprove ? 'Exception applied.' : 'Exception request submitted for approval.', 'ok');
    loadAll(false);
  }

  async function removeException(exId) {
    await api({ action: 'deleteException', id: exId });
    toast('Exception removed.', 'ok');
    loadAll(false);
  }

  const toggleOne = key => setCollapsed(c => { const n = new Set(c); n.has(key) ? n.delete(key) : n.add(key); return n; });
  const toggleAll = () => setCollapsed(c => c.size ? new Set() : new Set(visibleReviewers.map(r => r.reviewer)));
  const closeModal = () => setExModal({ open: false, reviewer: '', analyst: '', day: null });
  const covTone = coverageMetrics.pct === 100 ? 'ok' : coverageMetrics.pct >= 75 ? 'warn' : 'bad';

  function openException(reviewer, analyst, day) { setExModal({ open: true, reviewer, analyst, day }); setExReason(''); }

  // One cell of the day grid
  function DayCell({ r, a, d }) {
    const dex = d.exception;
    const effective = d.isShared ? d.combinedCount : d.count;
    let state = 'bad', main = `${effective}`;
    if (dex?.status === 'approved') { state = 'ex'; main = 'Exempt'; }
    else if (dex?.status === 'pending') { state = 'pend'; main = 'Pending'; }
    else if (d.inProgress) state = 'prog';
    else if (effective >= DAILY_TARGET) state = 'ok';
    const showCount = !['ex', 'pend'].includes(state);
    return (
      <div className={`kp-day ${state}`} title={`Reviews of work dated ${fmtShortDate(prevBusinessDayStr(d.dayStr))}`}>
        <div className="kp-day-main">
          {state === 'ok' && <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
          {state === 'bad' && <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>}
          {state === 'prog' && <span className="kp-dots" aria-hidden="true" />}
          <span>{main}</span>{showCount && <i>/{DAILY_TARGET}</i>}
        </div>
        <div className="kp-day-sub">work of {fmtShortDate(prevBusinessDayStr(d.dayStr))}</div>
        {d.isShared && !dex && <span className="kp-co" title={`Co-reviewed with ${d.sharedWith.map(s => s.name).join(', ')}`}>⇄ {d.sharedWith.map(s => s.name).join(', ')}</span>}
        {dex ? (
          <div className="kp-ex-note">
            <span title={dex.reason}>“{dex.reason}”</span>
            <button onClick={() => removeException(dex.id)} aria-label="Remove exception">Remove</button>
          </div>
        ) : (
          <button className="kp-add" onClick={() => openException(r.reviewer, a.analyst, d.dateStr)}>+ Exception</button>
        )}
      </div>
    );
  }

  return (
    <div>
      <div className="kp-toolbar">
        <WeekNav weekOffset={weekOffset} setWeekOffset={setWeekOffset} monday={monday} friday={friday} />
        <div className="kp-filter">
          <div style={{ width: 220 }}>
            <SearchableDropdown ariaLabel="Reviewer" options={reviewerOpts} value={selectedReviewer} onChange={setSelectedReviewer}
              placeholder="All reviewers" allowBlank blankLabel="All reviewers" />
          </div>
          {visibleReviewers.length > 1 && <button className="btn btn-ghost btn-sm" onClick={toggleAll}>{collapsed.size ? 'Expand all' : 'Collapse all'}</button>}
        </div>
      </div>

      <div className="kp-tiles">
        <Tile label="Standard reviews this week" value={totalDeals} />
        <Tile label="Active reviewers" value={reviewers.length} />
        <Tile label="Department coverage" value={coverageMetrics.covered} unit={`/ ${coverageMetrics.total}`} pct={coverageMetrics.pct} tone={covTone} sub={`${coverageMetrics.pct}% of analysts reviewed`} />
        <Tile label="Reviewers on track" value={onTrackCount} unit={`/ ${reviewers.length}`}
          pct={reviewers.length ? (onTrackCount / reviewers.length) * 100 : 0}
          tone={reviewers.length === 0 ? undefined : onTrackCount === reviewers.length ? 'ok' : onTrackCount === 0 ? 'bad' : 'warn'} />
      </div>

      {!isFuture && (
        <div className="card kp-cov">
          <div className="kp-cov-head">
            <div>
              <div className="card-title" style={{ marginBottom: 2 }}>Department coverage</div>
              <div className="step-sub">{coverageMetrics.covered} of {coverageMetrics.total} analysts were reviewed at least once this week.</div>
            </div>
            <span className={`kp-cov-pct ${covTone}`}>{coverageMetrics.pct}%</span>
          </div>
          <div className={`kp-meter ${covTone}`}><div style={{ width: `${coverageMetrics.pct}%` }} /></div>

          {reviewers.length > 0 && (
            <>
              <div className="kp-sub-h">Reviewer contributions</div>
              <div className="kp-contrib">
                {reviewers.map(r => (
                  <div key={r.reviewer} className={`kp-contrib-item${r.isHybrid ? ' hyb' : r.isCoReview ? ' co' : ''}`}>
                    <div className="kp-contrib-top">
                      <span className="kp-contrib-name">{r.reviewer}{(r.isHybrid || r.isCoReview) && r.members.length > 0 && <em> ({r.members.join(', ')})</em>}</span>
                      <span className="kp-contrib-n">{r.uniqueCount} analyst{r.uniqueCount !== 1 ? 's' : ''} · {r.contribution}%</span>
                    </div>
                    <div className="kp-meter sm"><div style={{ width: `${r.contribution}%` }} /></div>
                  </div>
                ))}
              </div>
            </>
          )}
          {coverageMetrics.uncovered.length > 0 && (
            <>
              <div className="kp-sub-h bad">Not covered this week ({coverageMetrics.uncovered.length})</div>
              <div className="kp-chips">{coverageMetrics.uncovered.map(name => <span key={name} className="kp-chip bad">{name}</span>)}</div>
            </>
          )}
        </div>
      )}

      {isFuture && <div className="card empty">No data. This week has not started yet.</div>}
      {!isFuture && reviewers.length === 0 && <div className="card empty">No reviews submitted this week yet.</div>}

      {/* Exception modal */}
      <Modal
        open={exModal.open}
        onClose={closeModal}
        title={exModal.day ? `Request exception for ${fmtShortDate(exModal.day)}` : 'Request exception for the whole week'}
        footer={
          <>
            <button className="btn btn-primary" onClick={proposeException} disabled={exSaving}>
              {exSaving ? 'Submitting...' : canApproveExceptions() ? 'Apply exception' : 'Submit request'}
            </button>
            <button className="btn" onClick={closeModal}>Cancel</button>
          </>
        }
      >
        <div style={{ fontSize: 13, color: 'var(--text3)', marginBottom: '1rem', padding: '.75rem', background: 'var(--bg2)', borderRadius: 8 }}>
          <div><strong>Reviewer:</strong> {exModal.reviewer}</div>
          <div style={{ marginTop: 4 }}><strong>Analyst:</strong> {exModal.analyst}</div>
          <div style={{ marginTop: 4 }}><strong>Scope:</strong> {exModal.day ? `Just ${fmtShortDate(exModal.day)}` : `Entire week of ${mondayStr}`}</div>
        </div>
        {canApproveExceptions() ? (
          <div style={{ fontSize: 12, color: 'var(--accent-ink)', background: 'var(--accent-soft)', padding: '.5rem .75rem', borderRadius: 6, marginBottom: '.75rem' }}>
            As an approver, this exception will be applied immediately.
          </div>
        ) : (
          <div style={{ fontSize: 12, color: 'var(--warn)', background: 'var(--warn-soft)', padding: '.5rem .75rem', borderRadius: 6, marginBottom: '.75rem' }}>
            This request will be sent to an approver before taking effect.
          </div>
        )}
        <label>Reason *</label>
        <textarea
          value={exReason}
          onChange={e => setExReason(e.target.value)}
          placeholder="Explain why this analyst should be excluded from the quota check this week..."
          rows={3}
        />
      </Modal>

      {/* Reviewer cards */}
      {visibleReviewers.map(r => {
        const avgDeals = Math.round(r.total / Math.max(r.uniqueCount, 1));
        const revScore = [r.total > 0, r.uniqueCount > 0, r.allMin, r.contribution >= 25].filter(Boolean).length;
        const cells = r.analysts.filter(a => a.exception?.status !== 'approved').flatMap(a => a.days);
        const metN = cells.filter(c => c.met).length;
        const isCollapsed = collapsed.has(r.reviewer);
        const cols = `minmax(210px,1.4fr) repeat(${weekDays.length}, minmax(96px,1fr)) 116px`;
        return (
          <section key={r.reviewer} className={`card kp-rev${isCollapsed ? ' collapsed' : ''}`}>
            <button className="kp-rev-head" aria-expanded={!isCollapsed} onClick={() => toggleOne(r.reviewer)}>
              <div className="av" style={
                r.isHybrid   ? { background: 'var(--ok-soft)', color: 'var(--ok)' } :
                r.isCoReview ? { background: 'var(--warn-soft)', color: 'var(--warn)' } : {}}>
                {r.isHybrid ? 'HT' : r.isCoReview ? 'CR' : ini(r.reviewer)}
              </div>
              <div className="kp-rev-id">
                <div className="kp-rev-name">{r.reviewer}{(r.isHybrid || r.isCoReview) && r.members.length > 0 && <em> ({r.members.join(', ')})</em>}</div>
                <div className="kp-rev-meta">{r.total} review{r.total !== 1 ? 's' : ''} · {r.uniqueCount} analyst{r.uniqueCount !== 1 ? 's' : ''} ({r.contribution}% of team) · {avgDeals} per analyst</div>
              </div>
              {cells.length > 0 && (
                <div className="kp-days-met" title="Daily targets met this week">
                  <div className="kp-meter sm"><div style={{ width: `${(metN / cells.length) * 100}%` }} /></div>
                  <span>{metN}/{cells.length} days</span>
                </div>
              )}
              <ScoreChip score={revScore} total={4} minPass={3} />
              <span className="kp-caret" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
            </button>

            <div className="kp-body"><div className="kp-body-in">
              <div className="kp-scroll">
                <div className="kp-grid kp-grid-h" style={{ gridTemplateColumns: cols }}>
                  <div>Analyst</div>
                  {weekDays.map(dayStr => (
                    <div key={dayStr} className="c">{fmtDayLabel(dayStr)}<small>reviews {fmtDayLabel(prevBusinessDayStr(dayStr))}</small></div>
                  ))}
                  <div className="c">Result</div>
                </div>
                {r.analysts.map(a => {
                  const ex = a.exception;
                  const isApproved = ex?.status === 'approved';
                  const isPending  = ex?.status === 'pending';
                  const result = isApproved ? ['Exempt', 'b-gray'] : isPending ? ['Pending exception', 'b-amber'] : a.allMet ? ['On track', 'b-green'] : ['Behind', 'b-red'];
                  return (
                    <div key={a.analyst} className={`kp-grid kp-row${isApproved ? ' exempt' : ''}`} style={{ gridTemplateColumns: cols }}>
                      <div className="kp-an">
                        <div className="kp-an-name">{a.analyst}</div>
                        {a.weekTotal > 0 && (() => {
                          const covered = new Set(a.days.map(d => d.dateStr));
                          const extra = a.allDates.filter(d => !covered.has(d.date));
                          return (
                            <div className="kp-an-meta">
                              {a.weekTotal} review{a.weekTotal !== 1 ? 's' : ''} this week
                              {extra.length > 0 && (
                                <span title="Reviews dated outside the days shown on the right">
                                  {' · also '}{extra.map(d => `${fmtShortDate(d.date)} (${d.count})`).join(', ')}
                                </span>
                              )}
                            </div>
                          );
                        })()}
                        {ex ? (
                          <div className="kp-ex-note wk">
                            <span title={ex.reason}>“{ex.reason}”</span>
                            <button onClick={() => removeException(ex.id)}>Remove</button>
                          </div>
                        ) : (
                          <button className="kp-add wk" onClick={() => openException(r.reviewer, a.analyst, null)}>+ Exception for the week</button>
                        )}
                      </div>
                      {a.days.map(d => isApproved
                        ? <div key={d.dayStr} className="kp-day none">—</div>
                        : <DayCell key={d.dayStr} r={r} a={a} d={d} />)}
                      <div className="c"><span className={`badge ${result[1]}`}>{result[0]}</span></div>
                    </div>
                  );
                })}
              </div>
            </div></div>
          </section>
        );
      })}
    </div>
  );
}

// ═══════════════════════════════════════════════════════
// SUB-TAB — Analysts (quality from QA reviews + speed from the case system)
// ═══════════════════════════════════════════════════════
const HANDLE_TARGET = 45;   // minutes of active work per case
const CYCLE_TARGET  = 24;   // hours from received to completed

function analystWeekStats(deals, name) {
  const rows = deals.filter(d => d.analyst === name);
  const total = rows.length;
  if (!total) return null;
  const issues = rows.filter(d => d.accStatus === 'Issue Found').length;
  const high   = rows.filter(d => d.accImpact === 'High').length;
  const timed  = rows.filter(d => d.handleMins);
  const mins   = timed.length ? timed.reduce((s, d) => s + d.handleMins, 0) / timed.length : null;
  const cyc    = rows.filter(d => d.cycleHrs);
  const hrs    = cyc.length ? cyc.reduce((s, d) => s + d.cycleHrs, 0) / cyc.length : null;
  return { name, total, issues, high, rate: Math.round(issues / total * 100), mins, hrs };
}

function AnalystKPIs({ weekOffset, setWeekOffset }) {
  const { S } = useData();
  const [sort, setSort] = useState({ key: 'default', dir: 1 });
  const [hover, setHover] = useState(null);
  const [view, setView] = useState('cards');
  const [status, setStatus] = useState('all');
  const [q, setQ] = useState('');
  const { monday, friday } = useMemo(() => getWeekBounds(weekOffset), [weekOffset]);
  const prevBounds = useMemo(() => getWeekBounds(weekOffset - 1), [weekOffset]);
  const isFuture = weekOffset > 0;

  const inRange = (d, a, b) => { const t = new Date(d.createdAt); return t >= a && t <= b; };
  const weekDeals = useMemo(() => S.deals.filter(d => inRange(d, monday, friday)), [S.deals, monday, friday]);
  const prevDeals = useMemo(() => S.deals.filter(d => inRange(d, prevBounds.monday, prevBounds.friday)), [S.deals, prevBounds]);

  const rows = useMemo(() => S.analysts.map(a => {
    const cur = analystWeekStats(weekDeals, a.name);
    if (!cur) return null;
    const prev = analystWeekStats(prevDeals, a.name);
    const checks = [
      cur.rate <= ISSUE_RATE_TARGET,
      cur.high <= HIGH_IMPACT_MAX,
      cur.mins == null || Math.round(cur.mins) <= HANDLE_TARGET,
      cur.hrs == null || Math.round(cur.hrs * 10) / 10 <= CYCLE_TARGET,
    ];
    return { ...cur, prev, passed: checks.filter(Boolean).length, checks };
  }).filter(Boolean).sort((a, b) => a.passed - b.passed || b.rate - a.rate), [S.analysts, weekDeals, prevDeals]);

  const teamMins = useMemo(() => { const t = weekDeals.filter(d => d.handleMins); return t.length ? Math.round(t.reduce((s, d) => s + d.handleMins, 0) / t.length) : null; }, [weekDeals]);
  const teamHrs  = useMemo(() => { const t = weekDeals.filter(d => d.cycleHrs);   return t.length ? Math.round(t.reduce((s, d) => s + d.cycleHrs, 0) / t.length * 10) / 10 : null; }, [weekDeals]);
  const onRate   = rows.filter(r => r.checks[0]).length;
  const onAll    = rows.filter(r => r.passed === 4).length;

  const sorted = useMemo(() => {
    if (sort.key === 'default') return rows;
    const val = r => sort.key === 'name' ? r.name : sort.key === 'passed' ? r.passed : r[sort.key] == null ? Infinity : r[sort.key];
    return [...rows].sort((a, b) => {
      const x = val(a), y = val(b);
      return (typeof x === 'string' ? x.localeCompare(y) : x - y) * sort.dir;
    });
  }, [rows, sort]);
  const statusOf = r => r.passed === 4 ? 'ok' : r.passed === 3 ? 'watch' : 'bad';
  const shownRows = useMemo(() => sorted.filter(r => (status === 'all' || statusOf(r) === status) && (!q.trim() || r.name.toLowerCase().includes(q.trim().toLowerCase()))), [sorted, status, q]);
  const counts = useMemo(() => ({ all: rows.length, ok: rows.filter(r => statusOf(r) === 'ok').length, watch: rows.filter(r => statusOf(r) === 'watch').length, bad: rows.filter(r => statusOf(r) === 'bad').length }), [rows]);
  const SORTS = [['default', 'Needs attention first'], ['name', 'Name'], ['rate', 'Issue rate'], ['mins', 'Handling time'], ['hrs', 'Turnaround'], ['total', 'Reviews']];
  const setSortKey = key => setSort(s => s.key === key ? { key, dir: -s.dir } : { key, dir: key === 'name' ? 1 : -1 });

  const Th = ({ k, children, num }) => (
    <th className={num ? 'num' : ''} aria-sort={sort.key === k ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none'}>
      <button className={`kp-sort${sort.key === k ? ' on' : ''}`} onClick={() => setSortKey(k)}>{children}<i>{sort.key === k ? (sort.dir > 0 ? '↑' : '↓') : ''}</i></button>
    </th>
  );

  // Value + a small bar showing how close it is to the target (full bar = at the target)
  const Metric = ({ value, shown, target, ok, trend }) => (
    <td className="num">
      <div className="kp-metric">
        <span className={ok ? 'ok' : 'bad'}>{shown}{trend}</span>
        {value != null && <div className={`kp-meter xs ${ok ? 'ok' : 'bad'}`}><div style={{ width: `${Math.min(100, (value / target) * 100)}%` }} /></div>}
      </div>
    </td>
  );
  const trendOf = (cur, prev) => {
    if (prev == null || cur == null) return null;
    const diff = Math.round((cur - prev) * 10) / 10;
    if (Math.abs(diff) < 0.5) return null;
    return <span className={`kp-trend ${diff < 0 ? 'ok' : 'bad'}`} title="Compared with the previous week">{diff < 0 ? '▼' : '▲'}</span>;
  };

  // A metric with a bar scaled to 150% of the target, so the tick shows where the target sits
  const Gauge = ({ label, shown, value, target, unit = '', ok, trend }) => (
    <div className="kp-g">
      <div className="kp-g-top"><span>{label}</span><b className={value == null ? '' : ok ? 'ok' : 'bad'}>{shown}{value != null && unit}{trend}</b></div>
      <div className="kp-g-bar">
        {value != null && <div className={ok ? 'ok' : 'bad'} style={{ width: `${Math.min(100, (value / (target * 1.5)) * 100)}%` }} />}
        <i title={`Target ${target}${unit}`} />
      </div>
    </div>
  );

  return (
    <div>
      <WeekNav weekOffset={weekOffset} setWeekOffset={setWeekOffset} monday={monday} friday={friday} />

      <div className="kp-note">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" /></svg>
        <div><b>Two sources of data.</b> Quality (issue rate and impact) comes from the reviews logged in this portal. Speed comes from the case management system: <b>handling time</b> is the active time on a case and <b>turnaround</b> is the time from receiving it to completing it.</div>
      </div>

      <div className="kp-tiles">
        <Tile label="Analysts reviewed" value={rows.length} />
        <Tile label={`Issue rate at or under ${ISSUE_RATE_TARGET}%`} value={onRate} unit={`/ ${rows.length}`} pct={rows.length ? (onRate / rows.length) * 100 : 0}
          tone={!rows.length ? undefined : onRate === rows.length ? 'ok' : onRate === 0 ? 'bad' : 'warn'} />
        <Tile label="Team handling time" value={teamMins != null ? teamMins : '—'} unit={teamMins != null ? 'min' : ''} sub={`Target ${HANDLE_TARGET} min per case`}
          pct={teamMins != null ? Math.min(100, (teamMins / HANDLE_TARGET) * 100) : null} tone={teamMins == null ? undefined : teamMins > HANDLE_TARGET ? 'bad' : 'ok'} />
        <Tile label="Team turnaround" value={teamHrs != null ? teamHrs : '—'} unit={teamHrs != null ? 'h' : ''} sub={`Target ${CYCLE_TARGET} h`}
          pct={teamHrs != null ? Math.min(100, (teamHrs / CYCLE_TARGET) * 100) : null} tone={teamHrs == null ? undefined : teamHrs > CYCLE_TARGET ? 'bad' : 'ok'} />
      </div>

      {isFuture && <div className="card empty">This week has not started yet.</div>}
      {!isFuture && !rows.length && <div className="card empty">No reviews logged this week yet. Use the arrows to look back.</div>}

      {rows.length > 0 && (
        <div className="kp-toolbar kp-tools">
          <div className="seg" role="group" aria-label="Status">
            {[['all', 'All'], ['ok', 'On track'], ['watch', 'Watch'], ['bad', 'Needs coaching']].map(([v, l]) => (
              <button key={v} className={status === v ? 'active' : ''} aria-pressed={status === v} onClick={() => setStatus(v)}>{l} <span className="seg-n">{counts[v]}</span></button>
            ))}
          </div>
          <div className="kp-filter">
            <div className="search-bar" style={{ minWidth: 170, width: 190 }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
              <input aria-label="Search analysts" placeholder="Search analyst" value={q} onChange={e => setQ(e.target.value)} />
            </div>
            {view === 'cards' && (
              <div style={{ width: 190 }}>
                <SearchableDropdown ariaLabel="Sort by" options={SORTS.map(([v, l]) => ({ value: v, label: l }))} value={sort.key}
                  onChange={v => setSort({ key: v || 'default', dir: v === 'name' || v === 'default' ? 1 : -1 })} allowBlank={false} searchable={false} />
              </div>
            )}
            <div className="seg" role="group" aria-label="View">
              <button className={view === 'cards' ? 'active' : ''} aria-pressed={view === 'cards'} onClick={() => setView('cards')}>Cards</button>
              <button className={view === 'table' ? 'active' : ''} aria-pressed={view === 'table'} onClick={() => setView('table')}>Table</button>
            </div>
          </div>
        </div>
      )}

      {rows.length > 0 && (
        <div className="kp-split ov-row">
          {view === 'cards' ? (
            <div className="kp-cards">
              {shownRows.map((r, i) => {
                const st = statusOf(r);
                return (
                  <article key={r.name} className={`kp-acard ${st}${hover === r.name ? ' hl' : ''}`} style={{ '--d': `${Math.min(i, 8) * 40}ms` }}
                    onMouseEnter={() => setHover(r.name)} onMouseLeave={() => setHover(null)}>
                    <header>
                      <div className="av">{ini(r.name)}</div>
                      <div className="kp-acard-id"><div className="kp-acard-name">{r.name}</div><div className="kp-acard-sub">{r.total} review{r.total !== 1 ? 's' : ''} · {r.passed}/4 targets met</div></div>
                      <span className={`badge ${st === 'ok' ? 'b-green' : st === 'watch' ? 'b-amber' : 'b-red'}`}>{st === 'ok' ? 'On track' : st === 'watch' ? 'Watch' : 'Needs coaching'}</span>
                    </header>
                    <Gauge label="Issue rate" shown={`${r.rate}`} unit="%" value={r.rate} target={ISSUE_RATE_TARGET} ok={r.checks[0]} trend={trendOf(r.rate, r.prev?.rate)} />
                    <Gauge label="High impact" shown={r.high} value={r.high} target={HIGH_IMPACT_MAX} ok={r.checks[1]} />
                    <Gauge label="Handling time" shown={r.mins != null ? Math.round(r.mins) : '—'} unit=" min" value={r.mins} target={HANDLE_TARGET} ok={r.checks[2]} trend={trendOf(r.mins, r.prev?.mins)} />
                    <Gauge label="Turnaround" shown={r.hrs != null ? r.hrs.toFixed(1) : '—'} unit=" h" value={r.hrs} target={CYCLE_TARGET} ok={r.checks[3]} trend={trendOf(r.hrs, r.prev?.hrs)} />
                  </article>
                );
              })}
              {shownRows.length === 0 && <div className="card empty" style={{ gridColumn: '1 / -1' }}>No analysts match this filter.</div>}
            </div>
          ) : (
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '18px 20px 12px' }}>
              <div className="card-title" style={{ marginBottom: 4 }}>Analyst targets this week</div>
              <div className="step-sub">{onAll} of {rows.length} analysts meet all four targets. Click a column to sort. Hover a row to find it on the chart.</div>
            </div>
            <div className="table-wrap">
              <table className="kp-table">
                <thead><tr>
                  <Th k="name">Analyst</Th>
                  <Th k="total" num>Reviews</Th>
                  <Th k="rate" num>Issue rate<small>≤ {ISSUE_RATE_TARGET}%</small></Th>
                  <Th k="high" num>High impact<small>≤ {HIGH_IMPACT_MAX}</small></Th>
                  <Th k="mins" num>Handling<small>≤ {HANDLE_TARGET} min</small></Th>
                  <Th k="hrs" num>Turnaround<small>≤ {CYCLE_TARGET} h</small></Th>
                  <Th k="passed">Status</Th>
                </tr></thead>
                <tbody>
                  {shownRows.map(r => {
                    const status = r.passed === 4 ? ['On track', 'b-green'] : r.passed === 3 ? ['Watch', 'b-amber'] : ['Needs coaching', 'b-red'];
                    return (
                      <tr key={r.name} className={hover === r.name ? 'hl' : ''} onMouseEnter={() => setHover(r.name)} onMouseLeave={() => setHover(null)}>
                        <td style={{ fontWeight: 500 }}>{r.name}</td>
                        <td className="num">{r.total}</td>
                        <Metric value={r.rate} shown={`${r.rate}%`} target={ISSUE_RATE_TARGET} ok={r.checks[0]} trend={trendOf(r.rate, r.prev?.rate)} />
                        <Metric value={r.high} shown={r.high} target={Math.max(HIGH_IMPACT_MAX, 1)} ok={r.checks[1]} />
                        <Metric value={r.mins} shown={r.mins != null ? Math.round(r.mins) : '—'} target={HANDLE_TARGET} ok={r.checks[2]} trend={trendOf(r.mins, r.prev?.mins)} />
                        <Metric value={r.hrs} shown={r.hrs != null ? r.hrs.toFixed(1) : '—'} target={CYCLE_TARGET} ok={r.checks[3]} trend={trendOf(r.hrs, r.prev?.hrs)} />
                        <td><span className={`badge ${status[1]}`}>{status[0]}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          )}

          <div className="card kp-chart">
            <div className="card-title" style={{ marginBottom: 4 }}>Quality and speed</div>
            <div className="step-sub" style={{ marginBottom: 12 }}>Bottom left is fast and accurate. The dashed lines are the targets.</div>
            <Chart
              height={300}
              label="Issue rate compared with handling time for each analyst"
              deps={[rows, hover]}
              build={p => {
                const pts = rows.filter(r => r.mins != null);
                return {
                  type: 'scatter',
                  data: { datasets: [
                    { label: 'Analysts', data: pts.map(r => ({ x: Math.round(r.mins), y: r.rate, name: r.name })),
                      backgroundColor: pts.map(r => (r.passed === 4 ? p.ok : r.passed === 3 ? p.warn : p.bad) + (hover && hover !== r.name ? '55' : '')),
                      pointRadius: pts.map(r => hover === r.name ? 11 : 7), pointHoverRadius: 10,
                      borderColor: pts.map(r => hover === r.name ? p.ink || '#fff' : 'transparent'), borderWidth: pts.map(r => hover === r.name ? 2 : 0) },
                    { type: 'line', label: 'Issue rate target', data: [{ x: 10, y: ISSUE_RATE_TARGET }, { x: 90, y: ISSUE_RATE_TARGET }], borderColor: p.muted, borderDash: [5, 4], borderWidth: 1, pointRadius: 0 },
                    { type: 'line', label: 'Handling target', data: [{ x: HANDLE_TARGET, y: 0 }, { x: HANDLE_TARGET, y: 60 }], borderColor: p.muted, borderDash: [5, 4], borderWidth: 1, pointRadius: 0 },
                  ] },
                  options: {
                    animation: { duration: 250 },
                    onHover: (_, els) => setHover(els.length && els[0].datasetIndex === 0 ? pts[els[0].index]?.name : null),
                    plugins: { tooltip: { filter: i => i.datasetIndex === 0, callbacks: { label: c => ` ${c.raw.name}: ${c.raw.y}% issues, ${c.raw.x} min per case` } } },
                    scales: {
                      x: { type: 'linear', min: 15, max: 80, title: { display: true, text: 'Avg handling time (min)' }, grid: { display: false }, border: { display: false } },
                      y: { min: 0, max: 60, title: { display: true, text: 'Issue rate (%)' }, grid: { color: p.line }, border: { display: false } },
                    },
                  },
                };
              }}
            />
            <div className="kp-legend">
              <span><i style={{ background: 'var(--ok)' }} />On track</span>
              <span><i style={{ background: 'var(--warn)' }} />Watch</span>
              <span><i style={{ background: 'var(--bad)' }} />Needs coaching</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════
// MAIN KPIs page
// ═══════════════════════════════════════════════════════
export default function KPIs() {
  const [tab, setTab] = useState('reviewers');
  const [weekOffset, setWeekOffset] = useState(0); // shared, so switching tabs keeps the same week

  return (
    <div>
      <div className="tabs">
        <button className={`tab${tab === 'reviewers' ? ' active' : ''}`} onClick={() => setTab('reviewers')}>Reviewers</button>
        <button className={`tab${tab === 'analysts' ? ' active' : ''}`} onClick={() => setTab('analysts')}>Analysts</button>
      </div>

      <div key={tab} className="kp-pane">
        {tab === 'reviewers' && <ReviewerKPIs weekOffset={weekOffset} setWeekOffset={setWeekOffset} />}
        {tab === 'analysts'  && <AnalystKPIs  weekOffset={weekOffset} setWeekOffset={setWeekOffset} />}
      </div>
    </div>
  );
}
