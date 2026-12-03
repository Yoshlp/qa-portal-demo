import { IMPACT_BADGE, ISSUE_TYPE_BADGE } from '../../lib/constants';

export function StatusBadge({ value }) {
  if (value === 'No Issues')     return <span className="badge b-green">No issues</span>;
  if (value === 'Quality Issue') return <span className="badge b-amber">Quality issue</span>;
  if (value === 'Issue Found')   return <span className="badge b-red">Issue found</span>;
  return <span className="badge b-gray">{value || '—'}</span>;
}

export function ImpactBadge({ value }) {
  const cls = IMPACT_BADGE[value] || 'b-gray';
  return <span className={`badge ${cls}`}>{value || '—'}</span>;
}

export function IssueTypeBadge({ value }) {
  if (!value || value === 'N/A') return <span style={{ color: 'var(--text5)' }}>—</span>;
  const cls = ISSUE_TYPE_BADGE[value] || 'b-gray';
  return <span className={`badge ${cls}`}>{value}</span>;
}

export function SubmissionTypeBadge({ value }) {
  const st = value || 'QA Review';
  const cls   = st === 'Login' ? 'b-amber' : st === 'Login QA' ? 'b-teal' : 'b-blue';
  const label = st === 'Login' ? 'L' : st === 'Login QA' ? 'LQA' : 'QR';
  return <span className={`badge ${cls}`} style={{ fontSize: 11 }}>{label}</span>;
}
