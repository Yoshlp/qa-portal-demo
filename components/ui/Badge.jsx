import { IMPACT_BADGE, ISSUE_TYPE_BADGE } from '../../lib/constants';

export function StatusBadge({ value }) {
  if (value === 'No Issues')     return <span className="badge b-green">No issues</span>;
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
