// Login-team analysts who still get QA'd like any other analyst — selectable
// for Login/QA Review submissions, and counted in QA department coverage.
import { QA_ELIGIBLE_LOGIN_ANALYST_NAMES } from './demoData';
export const QA_ELIGIBLE_LOGIN_ANALYSTS = new Set(QA_ELIGIBLE_LOGIN_ANALYST_NAMES);

// ── IMPACT SUGGESTIONS ───────────────────────────────
export const IMPACT_MAP = {
  // Accuracy — High
  'Deal Structure & Terms': { level: 'High',         reason: 'Deal structure issues affect deal viability directly.',                                         color: 'b-red' },
  'Financial Accuracy':     { level: 'High',         reason: 'Financial errors can cause incorrect offers or compliance issues.',                              color: 'b-red' },
  // Accuracy — Medium or Low
  'Data Completeness':      { level: 'Medium or Low', reason: 'Depending on severity: missing critical fields = Medium, minor missing info = Low.',            color: 'b-amber' },
  'Completeness':           { level: 'Medium or Low', reason: 'Depending on severity: missing critical fields = Medium, minor missing info = Low.',            color: 'b-amber' },
  'Template & Formatting':  { level: 'Medium or Low', reason: 'Depending on severity: incorrect template use = Medium, minor formatting = Low.',               color: 'b-amber' },
  // Quality — High
  'Offer Amount Off':       { level: 'High',         reason: 'Incorrect offer amounts can lead to unfunded or rejected deals.',                               color: 'b-red' },
  'Term Issue':             { level: 'High',         reason: 'Wrong terms can make offers unacceptable to clients.',                                          color: 'b-red' },
  'Unfundable Offer':       { level: 'High',         reason: 'Unfundable offers mean the deal will not close.',                                               color: 'b-red' },
  'Inaccurate offer':       { level: 'High',         reason: 'Incorrect offers directly impact whether a deal gets funded.',                                  color: 'b-red' },
  // Quality — Medium or Low
  'Missing Information':    { level: 'Medium or Low', reason: 'Depending on severity: critical missing info = Medium, minor = Low.',                          color: 'b-amber' },
  // 'Other' and 'Inaccurate decline' intentionally omitted — any impact is valid
};

// ── BADGE COLOR MAPS ─────────────────────────────────
export const IMPACT_BADGE = {
  Low:    'b-green',
  Medium: 'b-amber',
  High:   'b-red',
  'N/A':  'b-gray',
};

export const ISSUE_TYPE_BADGE = {
  'Completeness':           'b-purple',
  'Deal Structure & Terms': 'b-blue',
  'Financial Accuracy':     'b-amber',
  'Template & Formatting':  'b-gray',
  'Other':                  'b-gray',
  'N/A':                    'b-gray',
  'Offer Amount Off':       'b-red',
  'Term Issue':             'b-amber',
  'Unfundable Offer':       'b-red',
  'Missing Information':    'b-purple',
};

// ── LOCAL DATE STRING ─────────────────────────────────
// Converts a UTC timestamp to 'YYYY-MM-DD' in the browser's local timezone
export function localDateStr(dt) {
  if (!dt) return '';
  const d = new Date(dt);
  if (isNaN(d)) return '';
  const y  = d.getFullYear();
  const m  = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// ── DATE FORMATTER ───────────────────────────────────
// '2026-05-21' → 'May 21, 2026'
export function fmtD(d) {
  if (!d) return '—';
  const s = String(d).slice(0, 10);
  const p = s.split('-');
  const mn = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  if (!p[1]) return s;
  return mn[parseInt(p[1]) - 1] + ' ' + parseInt(p[2]) + ', ' + p[0];
}

// ── INITIALS ─────────────────────────────────────────
// 'Carlos Mendez' → 'CM'
export function ini(n) {
  return (n || '?').split(' ').map(w => w[0] || '').join('').toUpperCase().slice(0, 2);
}

// ── DEAL FILTER (unified schema) ─────────────────────
// Accepts a deals array and a filters object with any of:
//   tl, analyst, client, accStatus, accImpact, accIssueType,
//   qualStatus, qualImpact, qualIssueType, submittedBy, from, to
export function filterDeals(arr, filters = {}) {
  return arr.filter(function(d) {
    if (filters.tl           && d.tl           !== filters.tl)           return false;
    if (filters.analyst      && d.analyst       !== filters.analyst)      return false;
    if (filters.client       && d.client        !== filters.client)       return false;
    if (filters.submittedBy  && d.submittedBy   !== filters.submittedBy)  return false;
    if (filters.accStatus    && d.accStatus     !== filters.accStatus)    return false;
    if (filters.accImpact    && d.accImpact     !== filters.accImpact)    return false;
    if (filters.accIssueType && d.accIssueType  !== filters.accIssueType) return false;
    if (filters.qualStatus   && d.qualStatus    !== filters.qualStatus)   return false;
    if (filters.qualImpact   && d.qualImpact    !== filters.qualImpact)   return false;
    if (filters.qualIssueType&& d.qualIssueType !== filters.qualIssueType)return false;
    if (filters.from && localDateStr(d.createdAt) < filters.from) return false;
    if (filters.to   && localDateStr(d.createdAt) > filters.to)   return false;
    return true;
  });
}
