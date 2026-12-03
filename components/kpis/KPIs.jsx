'use client';
import { useState, useMemo } from 'react';
import { useData } from '../../hooks/useData';
import { useAuth } from '../../hooks/useAuth';
import { api } from '../../lib/api';
import { logActivity } from '../../lib/activity';
import MetricCard from '../ui/MetricCard';
import SearchableDropdown from '../ui/SearchableDropdown';
import Modal from '../ui/Modal';
import { toast } from '../ui/Toast';
import { ini } from '../../lib/constants';
import Chart from '../ui/Chart';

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

// ── Shared week navigator ────────────────────────────
function WeekNav({ weekOffset, setWeekOffset, monday, friday }) {
  const isCurrentWeek = weekOffset === 0;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: '1rem', flexWrap: 'wrap' }}>
      <button className="btn btn-sm" onClick={() => setWeekOffset(o => o - 1)}>Previous week</button>
      <div style={{ fontWeight: 600, fontSize: 15, color: 'var(--text1)', minWidth: 230 }}>
        Week of {fmtWeek(monday)} – {fmtWeek(friday)}, {friday.getFullYear()}
        {isCurrentWeek && (
          <span className="badge b-blue" style={{ marginLeft: 8 }}>In progress</span>
        )}
      </div>
      <button className="btn btn-sm" onClick={() => setWeekOffset(o => o + 1)}
        disabled={isCurrentWeek}>Next week</button>
      {weekOffset !== 0 && (
        <button className="btn btn-sm" onClick={() => setWeekOffset(0)}
          >Back to this week</button>
      )}
    </div>
  );
}

// ── Score chip (no emojis, professional) ────────────
function ScoreChip({ score, total, minPass }) {
  const isOnTrack = score >= minPass;
  const isWatch   = score === minPass - 1;
  const bg    = isOnTrack ? 'var(--ok-soft)' : isWatch ? 'var(--warn-soft)' : 'var(--bad-soft)';
  const color = isOnTrack ? 'var(--ok)' : isWatch ? 'var(--warn)' : 'var(--bad)';
  const label = isOnTrack ? 'On Track'  : isWatch ? 'Watch'   : 'Needs Attention';
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 10px',
        borderRadius: 999, background: bg, color, letterSpacing: '.2px' }}>
        {label}
      </span>
      <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text4)' }}>
        {score} / {total}
      </span>
    </span>
  );
}

// ── KPI row helper ───────────────────────────────────
function KpiRow({ label, value, ok, detail, neutral }) {
  const color = neutral ? 'var(--text3)' : ok ? 'var(--ok)' : 'var(--bad)';
  return (
    <div style={{ padding: '.5rem .75rem', background: 'var(--bg2)', borderRadius: 6,
      borderLeft: `3px solid ${color}` }}>
      <div style={{ fontSize: 11, color: 'var(--text4)', marginBottom: 2 }}>{label}</div>
      <div style={{ fontWeight: 700, fontSize: 18, color }}>{value}</div>
      <div style={{ fontSize: 11, color: 'var(--text4)', marginTop: 1 }}>{detail}</div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════
// SUB-TAB — QA Reviewers
// ═══════════════════════════════════════════════════════
function ReviewerKPIs() {
  const { S, loadAll } = useData();
  const { currentUser, canApproveExceptions } = useAuth();
  const [weekOffset,       setWeekOffset]       = useState(0);
  const [selectedReviewer, setSelectedReviewer] = useState('');
  const [exModal,  setExModal]  = useState({ open: false, reviewer: '', analyst: '', day: null });
  const [exReason, setExReason] = useState('');
  const [exSaving, setExSaving] = useState(false);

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

  function dayStatusBadge(count, inProgress) {
    if (inProgress) return { label: `… ${count}/${DAILY_TARGET}`, bg: 'var(--accent-soft)', color: 'var(--accent-ink)' };
    if (count >= DAILY_TARGET) return { label: `✓ ${count}`, bg: 'var(--ok-soft)', color: 'var(--ok)' };
    return                            { label: `✗ ${count}`, bg: 'var(--bad-soft)', color: 'var(--bad)' };
  }

  return (
    <div>
      <WeekNav weekOffset={weekOffset} setWeekOffset={setWeekOffset} monday={monday} friday={friday} />

      {/* Reviewer filter */}
      <div style={{ marginBottom: '1rem', maxWidth: 260 }}>
        <SearchableDropdown options={reviewerOpts} value={selectedReviewer} onChange={setSelectedReviewer}
          placeholder="All reviewers" allowBlank blankLabel="All reviewers" />
      </div>

      {/* Summary metrics */}
      <div className="grid4" style={{ marginBottom: '1rem' }}>
        <MetricCard label="Standard reviews this week" value={totalDeals} />
        <MetricCard label="Active reviewers"   value={reviewers.length} />
        <MetricCard label="Dept coverage"
          value={`${coverageMetrics.covered} / ${coverageMetrics.total}`}
          sub={`${coverageMetrics.pct}% of analysts`}
          color={coverageColor} />
        <MetricCard label="Reviewers on track" value={`${onTrackCount} / ${reviewers.length}`}
          color={onTrackCount === reviewers.length && reviewers.length > 0 ? 'var(--ok)' : 'var(--bad)'} />
      </div>

      {/* Coverage card */}
      {!isFuture && (
        <div className="card" style={{ marginBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            flexWrap: 'wrap', gap: '.5rem', marginBottom: '.6rem' }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text1)', marginBottom: 4 }}>Department coverage</div>
              <ScoreChip score={coverageMetrics.pct === 100 ? 2 : coverageMetrics.covered > 0 ? 1 : 0} total={2} minPass={2} />
            </div>
            <span style={{ fontSize: 13, fontWeight: 700, color: coverageColor }}>
              {coverageMetrics.covered} / {coverageMetrics.total} analysts — {coverageMetrics.pct}%
            </span>
          </div>
          <div style={{ height: 8, background: 'var(--border3)', borderRadius: 4, marginBottom: '.75rem' }}>
            <div style={{ width: `${coverageMetrics.pct}%`, height: '100%', borderRadius: 4,
              background: coverageColor, transition: 'width .3s' }} />
          </div>
          {reviewers.length > 0 && (
            <div style={{ marginBottom: coverageMetrics.uncovered.length > 0 ? '.75rem' : 0 }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text4)',
                letterSpacing: '.3px', marginBottom: '.4rem' }}>
                Reviewer contributions
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '.4rem' }}>
                {reviewers.map(r => (
                  <div key={r.reviewer} style={{ fontSize: 12, padding: '4px 10px', borderRadius: 999,
                    background: r.isHybrid ? 'var(--ok-soft)' : r.isCoReview ? 'var(--warn-soft)' : 'var(--bg2)',
                    border: `1px solid ${r.isHybrid ? 'var(--ok)' : r.isCoReview ? 'var(--warn)' : 'var(--border3)'}`,
                    color: r.isHybrid ? 'var(--ok)' : r.isCoReview ? 'var(--warn)' : 'var(--text2)' }}>
                    <span style={{ fontWeight: 600 }}>{r.reviewer}</span>
                    {(r.isHybrid || r.isCoReview) && r.members.length > 0 && (
                      <span style={{ fontWeight: 400, marginLeft: 4 }}>({r.members.join(', ')})</span>
                    )}
                    <span style={{ color: r.isHybrid ? 'var(--ok)' : r.isCoReview ? 'var(--warn)' : 'var(--text4)', marginLeft: 6, opacity: 0.75 }}>
                      {r.uniqueCount} analyst{r.uniqueCount !== 1 ? 's' : ''} — {r.contribution}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {coverageMetrics.uncovered.length > 0 && (
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--bad)',
                letterSpacing: '.3px', marginBottom: '.4rem' }}>
                Not covered this week ({coverageMetrics.uncovered.length})
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '.4rem' }}>
                {coverageMetrics.uncovered.map(name => (
                  <span key={name} style={{ fontSize: 12, padding: '3px 10px', borderRadius: 999,
                    background: 'var(--bad-soft)', color: 'var(--bad)', border: '1px solid #fca5a5' }}>
                    {name}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {isFuture && <div className="card" style={{ color: 'var(--text4)', fontSize: 13 }}>No data — this week hasn't started yet.</div>}
      {!isFuture && reviewers.length === 0 && <div className="card" style={{ color: 'var(--text4)', fontSize: 13 }}>No reviews submitted this week yet.</div>}

      {/* Exception modal */}
      <Modal
        open={exModal.open}
        onClose={() => setExModal({ open: false, reviewer: '', analyst: '', day: null })}
        title={exModal.day ? `Request exception for ${fmtShortDate(exModal.day)}` : 'Request exception for the whole week'}
        footer={
          <>
            <button className="btn btn-primary" onClick={proposeException} disabled={exSaving}>
              {exSaving ? 'Submitting...' : canApproveExceptions() ? 'Apply exception' : 'Submit request'}
            </button>
            <button className="btn" onClick={() => setExModal({ open: false, reviewer: '', analyst: '', day: null })}>Cancel</button>
          </>
        }
      >
        <div style={{ fontSize: 13, color: 'var(--text3)', marginBottom: '1rem', padding: '.75rem', background: 'var(--bg2)', borderRadius: 8 }}>
          <div><strong>Reviewer:</strong> {exModal.reviewer}</div>
          <div style={{ marginTop: 4 }}><strong>Analyst:</strong> {exModal.analyst}</div>
          <div style={{ marginTop: 4 }}><strong>Scope:</strong> {exModal.day ? `Just ${fmtShortDate(exModal.day)}` : `Entire week of ${mondayStr}`}</div>
        </div>
        {canApproveExceptions() ? (
          <div style={{ fontSize: 12, color: '#5b21b6', background: '#ede9fe', padding: '.5rem .75rem', borderRadius: 6, marginBottom: '.75rem' }}>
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
        const revScore = [
          r.total > 0,
          r.uniqueCount > 0,
          r.allMin,
          r.contribution >= 25,
        ].filter(Boolean).length;

        return (
          <div key={r.reviewer} className="card" style={{ marginBottom: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              flexWrap: 'wrap', gap: '.5rem', marginBottom: '.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div className="av" style={
                  r.isHybrid   ? { background: 'var(--ok-soft)', color: 'var(--ok)' } :
                  r.isCoReview ? { background: 'var(--warn-soft)', color: 'var(--warn)' } : {}}>
                  {r.isHybrid ? 'HT' : r.isCoReview ? 'CR' : ini(r.reviewer)}
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontWeight: 700, fontSize: 15, color: 'var(--text1)' }}>{r.reviewer}</span>
                    {(r.isHybrid || r.isCoReview) && r.members.length > 0 && (
                      <span style={{ fontSize: 11, color: 'var(--text4)', fontStyle: 'italic' }}>
                        ({r.members.join(', ')})
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text4)' }}>
                    {r.total} review{r.total !== 1 ? 's' : ''}, {r.uniqueCount} analyst{r.uniqueCount !== 1 ? 's' : ''} covered ({r.contribution}% of the team), {avgDeals} per analyst on average
                  </div>
                </div>
              </div>
              <ScoreChip score={revScore} total={4} minPass={3} />
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ background: 'var(--bg2)' }}>
                    <th style={{ padding: '6px 10px', textAlign: 'left', fontSize: 11, 
                      letterSpacing: '.3px', color: 'var(--text4)', borderBottom: '1px solid var(--border3)' }}>Analyst</th>
                    {weekDays.map(dayStr => (
                      <th key={dayStr} style={{ padding: '6px 8px', textAlign: 'center', fontSize: 11, 
                        letterSpacing: '.3px', color: 'var(--text4)', borderBottom: '1px solid var(--border3)', whiteSpace: 'nowrap' }}>
                        {fmtDayLabel(dayStr)}
                        <div style={{ fontSize: 9, fontWeight: 400, textTransform: 'none', color: 'var(--text5)' }}>
                          reviews {fmtDayLabel(prevBusinessDayStr(dayStr))}
                        </div>
                      </th>
                    ))}
                    <th style={{ padding: '6px 10px', textAlign: 'center', fontSize: 11, 
                      letterSpacing: '.3px', color: 'var(--text4)', borderBottom: '1px solid var(--border3)' }}>Result</th>
                  </tr>
                </thead>
                <tbody>
                  {r.analysts.map((a, i) => {
                    const ex        = a.exception;
                    const isApproved = ex?.status === 'approved';
                    const isPending  = ex?.status === 'pending';
                    const isRejected = ex?.status === 'rejected';
                    const sb        = isApproved
                      ? { label: 'Exception', bg: 'var(--bg5)', color: 'var(--muted)' }
                      : isPending
                      ? { label: 'Pending exception', bg: 'var(--warn-soft)', color: 'var(--warn)' }
                      : a.allMet
                      ? { label: '✓ On track', bg: 'var(--ok-soft)', color: 'var(--ok)' }
                      : { label: '✗ Behind', bg: 'var(--bad-soft)', color: 'var(--bad)' };
                    return (
                      <tr key={a.analyst} style={{ background: isApproved ? 'var(--bg2)' : i % 2 === 0 ? 'var(--bg1)' : 'var(--bg2)', opacity: isApproved ? 0.7 : 1 }}>
                        <td style={{ padding: '8px 10px' }}>
                          <span style={{ fontWeight: 500 }}>{a.analyst}</span>
                          {a.weekTotal > 0 && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 4, marginTop: 4 }}>
                              <span style={{ fontSize: 10, color: 'var(--text5)' }}>This week ({a.weekTotal}):</span>
                              {a.allDates.map(d => (
                                <span key={d.date} style={{ fontSize: 10, padding: '1px 6px', borderRadius: 999,
                                  background: 'var(--bg2)', border: '1px solid var(--border3)', color: 'var(--text3)', whiteSpace: 'nowrap' }}>
                                  {fmtShortDate(d.date)} · {d.count}
                                </span>
                              ))}
                            </div>
                          )}
                          {ex && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3, flexWrap: 'wrap' }}>
                              <span style={{ fontSize: 11, color: 'var(--text4)', fontStyle: 'italic' }}>
                                "{ex.reason}"
                              </span>
                              {(isPending || isApproved || isRejected) && (
                                <button
                                  onClick={() => removeException(ex.id)}
                                  style={{ fontSize: 10, color: 'var(--text4)', background: 'none', border: 'none', cursor: 'pointer', padding: '1px 4px', borderRadius: 3 }}>
                                  × Remove
                                </button>
                              )}
                            </div>
                          )}
                          {!ex && (
                            <button
                              onClick={() => { setExModal({ open: true, reviewer: r.reviewer, analyst: a.analyst, day: null }); setExReason(''); }}
                              style={{ display: 'block', marginTop: 2, fontSize: 10, color: 'var(--text4)', background: 'none', border: 'none', cursor: 'pointer', padding: '1px 0', textDecoration: 'underline' }}>
                              + Exception (whole week)
                            </button>
                          )}
                        </td>
                        {a.days.map(d => {
                          if (isApproved) return <td key={d.dayStr} style={{ padding: '8px 6px', textAlign: 'center', color: 'var(--text5)', fontSize: 11 }}>—</td>;
                          const dex          = d.exception;
                          const dexApproved  = dex?.status === 'approved';
                          const dexPending   = dex?.status === 'pending';
                          const dexRejected  = dex?.status === 'rejected';
                          const effective = d.isShared ? d.combinedCount : d.count;
                          const db = dexApproved
                            ? { label: 'Exception', bg: 'var(--bg5)', color: 'var(--muted)' }
                            : dexPending
                            ? { label: 'Pending', bg: 'var(--warn-soft)', color: 'var(--warn)' }
                            : dayStatusBadge(effective, d.inProgress);
                          return (
                            <td key={d.dayStr} style={{ padding: '6px', textAlign: 'center' }}>
                              <span style={{ fontSize: 11, fontWeight: 600, background: db.bg, color: db.color,
                                padding: '2px 7px', borderRadius: 999, whiteSpace: 'nowrap' }}>
                                {db.label}
                              </span>
                              <div style={{ fontSize: 9, color: 'var(--text5)', marginTop: 2, whiteSpace: 'nowrap' }}>
                                work of {fmtShortDate(prevBusinessDayStr(d.dayStr))}
                              </div>
                              {d.isShared && !dex && (
                                <div style={{ marginTop: 3 }}>
                                  <span className="badge b-purple" style={{ fontSize: 10, fontWeight: 700, whiteSpace: 'nowrap' }}>
                                    ⇄ Co-reviewed w/ {d.sharedWith.map(s => s.name).join(', ')}
                                  </span>
                                </div>
                              )}
                              {dex ? (
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, marginTop: 2 }}>
                                  <span style={{ fontSize: 9, color: 'var(--text4)', fontStyle: 'italic' }}>"{dex.reason}"</span>
                                  {(dexPending || dexApproved || dexRejected) && (
                                    <button
                                      onClick={() => removeException(dex.id)}
                                      style={{ fontSize: 9, color: 'var(--text4)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
                                      × Remove
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <button
                                  onClick={() => { setExModal({ open: true, reviewer: r.reviewer, analyst: a.analyst, day: d.dateStr }); setExReason(''); }}
                                  style={{ display: 'block', margin: '2px auto 0', fontSize: 9, color: 'var(--text5)', background: 'none', border: 'none', cursor: 'pointer', padding: 0, textDecoration: 'underline' }}>
                                  + Exception
                                </button>
                              )}
                            </td>
                          );
                        })}
                        <td style={{ padding: '8px 10px', textAlign: 'center' }}>
                          <span style={{ fontSize: 11, fontWeight: 600, background: sb.bg,
                            color: sb.color, padding: '3px 8px', borderRadius: 999, whiteSpace: 'nowrap' }}>
                            {sb.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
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

function Pill({ ok, children }) {
  return <span style={{ fontWeight: 600, color: ok ? 'var(--ok)' : 'var(--bad)' }}>{children}</span>;
}

function AnalystKPIs() {
  const { S } = useData();
  const [weekOffset, setWeekOffset] = useState(0);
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

  return (
    <div>
      <WeekNav weekOffset={weekOffset} setWeekOffset={setWeekOffset} monday={monday} friday={friday} />

      <div className="card" style={{ display: 'flex', gap: 14, alignItems: 'flex-start', background: 'var(--accent-soft)', borderColor: 'transparent' }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent-ink)" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" style={{ flexShrink: 0, marginTop: 1 }}><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" /></svg>
        <div style={{ fontSize: 14, lineHeight: 1.55, color: 'var(--text2)' }}>
          <strong style={{ color: 'var(--accent-ink)' }}>Two sources of data.</strong> Quality (issue rate and impact) comes from the reviews logged in this portal.
          Speed comes from the case management system the analysts work in: <strong>handling time</strong> is the active time spent on a case,
          and <strong>turnaround</strong> is the time from receiving the case to completing it.
        </div>
      </div>

      <div className="grid4" style={{ marginBottom: 16 }}>
        <MetricCard label="Analysts reviewed" value={rows.length} />
        <MetricCard label={`Issue rate at or under ${ISSUE_RATE_TARGET}%`} value={`${onRate} of ${rows.length}`} color={onRate === rows.length && rows.length ? 'var(--ok)' : 'var(--bad)'} />
        <MetricCard label="Team handling time" value={teamMins != null ? `${teamMins} min` : '—'} sub={`Target ${HANDLE_TARGET} min per case`} color={teamMins != null && teamMins > HANDLE_TARGET ? 'var(--bad)' : undefined} />
        <MetricCard label="Team turnaround" value={teamHrs != null ? `${teamHrs} h` : '—'} sub={`Target ${CYCLE_TARGET} h`} color={teamHrs != null && teamHrs > CYCLE_TARGET ? 'var(--bad)' : undefined} />
      </div>

      {isFuture && <div className="card empty">This week has not started yet.</div>}
      {!isFuture && !rows.length && <div className="card empty">No reviews logged this week yet. Use Previous week to look back.</div>}

      {rows.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.5fr) minmax(0,1fr)', gap: 16 }} className="ov-row">
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '18px 20px 12px' }}>
              <div className="card-title" style={{ marginBottom: 4 }}>Analyst targets this week</div>
              <div style={{ fontSize: 13, color: 'var(--muted)' }}>{onAll} of {rows.length} analysts meet all four targets. Arrows compare with the previous week.</div>
            </div>
            <div className="table-wrap">
              <table>
                <thead><tr>
                  <th>Analyst</th>
                  <th className="num">Reviews</th>
                  <th className="num">Issue rate<br /><span style={{ fontWeight: 400, color: 'var(--text5)' }}>≤ {ISSUE_RATE_TARGET}%</span></th>
                  <th className="num">High impact<br /><span style={{ fontWeight: 400, color: 'var(--text5)' }}>≤ {HIGH_IMPACT_MAX}</span></th>
                  <th className="num">Handling<br /><span style={{ fontWeight: 400, color: 'var(--text5)' }}>≤ {HANDLE_TARGET} min</span></th>
                  <th className="num">Turnaround<br /><span style={{ fontWeight: 400, color: 'var(--text5)' }}>≤ {CYCLE_TARGET} h</span></th>
                  <th>Status</th>
                </tr></thead>
                <tbody>
                  {rows.map(r => {
                    const trend = (cur, prev, lowerBetter = true) => {
                      if (prev == null || cur == null) return null;
                      const diff = Math.round((cur - prev) * 10) / 10;
                      if (Math.abs(diff) < 0.5) return null;
                      const good = lowerBetter ? diff < 0 : diff > 0;
                      return <span style={{ fontSize: 11.5, marginLeft: 4, color: good ? 'var(--ok)' : 'var(--bad)' }}>{diff < 0 ? '▼' : '▲'}</span>;
                    };
                    const status = r.passed === 4 ? ['On track', 'b-green'] : r.passed === 3 ? ['Watch', 'b-amber'] : ['Needs coaching', 'b-red'];
                    return (
                      <tr key={r.name}>
                        <td style={{ fontWeight: 500 }}>{r.name}</td>
                        <td className="num">{r.total}</td>
                        <td className="num"><Pill ok={r.checks[0]}>{r.rate}%</Pill>{trend(r.rate, r.prev?.rate)}</td>
                        <td className="num"><Pill ok={r.checks[1]}>{r.high}</Pill></td>
                        <td className="num"><Pill ok={r.checks[2]}>{r.mins != null ? Math.round(r.mins) : '—'}</Pill>{trend(r.mins, r.prev?.mins)}</td>
                        <td className="num"><Pill ok={r.checks[3]}>{r.hrs != null ? r.hrs.toFixed(1) : '—'}</Pill>{trend(r.hrs, r.prev?.hrs)}</td>
                        <td><span className={`badge ${status[1]}`}>{status[0]}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-title" style={{ marginBottom: 4 }}>Quality and speed</div>
            <div style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 12 }}>
              Bottom left is fast and accurate. The dashed lines are the targets.
            </div>
            <Chart
              height={300}
              label="Issue rate compared with handling time for each analyst"
              deps={[rows]}
              build={p => ({
                type: 'scatter',
                data: { datasets: [
                  { label: 'Analysts', data: rows.filter(r => r.mins != null).map(r => ({ x: Math.round(r.mins), y: r.rate, name: r.name })),
                    backgroundColor: rows.filter(r => r.mins != null).map(r => r.passed === 4 ? p.ok : r.passed === 3 ? p.warn : p.bad),
                    pointRadius: 7, pointHoverRadius: 9 },
                  { type: 'line', label: 'Issue rate target', data: [{ x: 10, y: ISSUE_RATE_TARGET }, { x: 90, y: ISSUE_RATE_TARGET }], borderColor: p.muted, borderDash: [5, 4], borderWidth: 1, pointRadius: 0 },
                  { type: 'line', label: 'Handling target', data: [{ x: HANDLE_TARGET, y: 0 }, { x: HANDLE_TARGET, y: 60 }], borderColor: p.muted, borderDash: [5, 4], borderWidth: 1, pointRadius: 0 },
                ] },
                options: {
                  plugins: { tooltip: { filter: i => i.datasetIndex === 0, callbacks: { label: c => ` ${c.raw.name}: ${c.raw.y}% issues, ${c.raw.x} min per case` } } },
                  scales: {
                    x: { type: 'linear', min: 15, max: 80, title: { display: true, text: 'Avg handling time (min)' }, grid: { display: false }, border: { display: false } },
                    y: { min: 0, max: 60, title: { display: true, text: 'Issue rate (%)' }, grid: { color: p.line }, border: { display: false } },
                  },
                },
              })}
            />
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

  return (
    <div>
      <div className="sh"><div className="stitle">KPIs</div></div>

      <div className="tabs">
        <button className={`tab${tab === 'reviewers' ? ' active' : ''}`} onClick={() => setTab('reviewers')}>
          Reviewers
        </button>
        <button className={`tab${tab === 'analysts' ? ' active' : ''}`} onClick={() => setTab('analysts')}>
          Analysts
        </button>
      </div>

      {tab === 'reviewers' && <ReviewerKPIs />}
      {tab === 'analysts'  && <AnalystKPIs />}
    </div>
  );
}
