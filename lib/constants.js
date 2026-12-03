export { SUBMISSION_TYPES, DEPARTMENTS } from './demoData';

// ── IMPACT SUGGESTIONS ───────────────────────────────
export const IMPACT_MAP = {
  'Calculation Error':     { level: 'High',          reason: 'Wrong numbers lead to wrong decisions and amounts.' },
  'Incorrect Decision':    { level: 'High',          reason: 'The outcome of the case itself is wrong.' },
  'Guideline Deviation':   { level: 'Medium',        reason: 'Usually Medium. Use High if the client could reject the case.' },
  'Missing Documentation': { level: 'Medium or Low', reason: 'Medium if a required document is missing, Low for minor fields.' },
  'Data Entry Error':      { level: 'Low or Medium', reason: 'Low for typos, Medium if the value changes the outcome.' },
  'Notes & Formatting':    { level: 'Low',           reason: 'Does not change the outcome of the case.' },
};

// ── BADGE COLOR MAPS ─────────────────────────────────
export const IMPACT_BADGE = {
  Low:    'b-green',
  Medium: 'b-amber',
  High:   'b-red',
  'N/A':  'b-gray',
};

export const ISSUE_TYPE_BADGE = {};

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
