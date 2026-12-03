// ─────────────────────────────────────────────────────────────
// API ROUTER (demo edition)
// Same action-based interface the portal uses in production, but every
// action reads/writes the in-browser demo store instead of a database.
// ─────────────────────────────────────────────────────────────
import { getDb, insert, update, remove, updateWhere, publicUsers, delay } from './demoStore';

const DEAL_FIELDS = [
  'date', 'client', 'dealId', 'tl', 'analyst',
  'accStatus', 'accImpact', 'accIssueType', 'accDesc',
  'submittedBy', 'editedBy', 'editedAt', 'submissionType',
];

export function dealPayload(d) {
  const out = {};
  DEAL_FIELDS.forEach(k => { out[k] = d[k] ?? (k === 'editedAt' ? null : ''); });
  out.submissionType = d.submissionType || 'Standard Review';
  return out;
}

// In production, handling and cycle times were imported from the case
// management system. The demo simulates that import for new reviews.
function importedTiming() {
  const handleMins = Math.round(25 + Math.random() * 35);
  return { handleMins, cycleHrs: Math.round((4 + Math.random() * 18) * 10) / 10 };
}

function byName(a, b) { return String(a.name).localeCompare(String(b.name)); }

export function loadAllData() {
  const db = getDb();
  return delay({
    success:           true,
    deals:             [...db.deals].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))),
    clients:           [...db.clients].sort(byName),
    analysts:          [...db.analysts].sort(byName),
    teamLeaders:       [...db.teamLeaders].sort(byName),
    issueTypes:        [...db.issueTypes].sort(byName).map(t => ({ ...t, desc: t.description ?? t.desc ?? '' })),
    qualityIssueTypes: [],
    users:             publicUsers().sort(byName),
    exceptions:        [...db.exceptions].sort((a, b) => String(b.proposedAt).localeCompare(String(a.proposedAt))),
    challenges:        [...db.challenges].sort((a, b) => String(b.proposedAt).localeCompare(String(a.proposedAt))),
  }, 350);
}

// Used by bulk renames in Team / Settings (e.g. renaming a client updates its deals)
export function renameInDeals(column, oldValue, patch) {
  updateWhere('deals', column, oldValue, patch);
  return delay({ success: true });
}

function ok(extra)  { return delay({ success: true, ...extra }); }
function fail(error){ return delay({ success: false, error }); }

function issueTypeRow(data) {
  return { name: data.name, description: data.desc || '', suggestedImpact: data.suggestedImpact || '' };
}

export function api(p) {
  const action = p.action;
  const data   = p.data ? JSON.parse(p.data) : null;

  if (action === 'getAll') return loadAllData();

  // ── Deals ──
  if (action === 'saveDeal') {
    const norm = v => String(v || '').trim().replace(/^#/, '').toLowerCase();
    if (getDb().deals.some(d => norm(d.dealId) === norm(data.dealId))) {
      return fail('This case reference has already been reviewed. Pick a different case.');
    }
    const rec = insert('deals', { ...dealPayload(data), ...importedTiming(), createdAt: new Date().toISOString() });
    return ok({ id: rec.id });
  }
  if (action === 'updateDeal')   { update('deals', data.id, dealPayload(data)); return ok(); }
  if (action === 'deleteDeal')   { remove('deals', p.id); return ok(); }
  if (action === 'moveDealDate') {
    const patch = {};
    if (data.date)      patch.date      = data.date;
    if (data.createdAt) patch.createdAt = data.createdAt;
    update('deals', data.id, patch);
    return ok();
  }

  // ── Clients ──
  if (action === 'saveClient')   return ok({ id: insert('clients', { name: data.name, tl: data.tl }).id });
  if (action === 'updateClient') { update('clients', data.id, { name: data.name, tl: data.tl }); return ok(); }
  if (action === 'deleteClient') { remove('clients', p.id); return ok(); }

  // ── Analysts ──
  if (action === 'saveAnalyst')   return ok({ id: insert('analysts', { name: data.name }).id });
  if (action === 'updateAnalyst') { update('analysts', data.id, { name: data.name }); return ok(); }
  if (action === 'deleteAnalyst') { remove('analysts', p.id); return ok(); }

  // ── Team leaders ──
  if (action === 'saveTeamLeader')   return ok({ id: insert('teamLeaders', { name: data.name }).id });
  if (action === 'updateTeamLeader') { update('teamLeaders', data.id, { name: data.name }); return ok(); }
  if (action === 'deleteTeamLeader') { remove('teamLeaders', p.id); return ok(); }

  // ── Issue types ──
  if (action === 'saveIssueType')          return ok({ id: insert('issueTypes', issueTypeRow(data)).id });
  if (action === 'updateIssueType')        { update('issueTypes', data.id, issueTypeRow(data)); return ok(); }
  if (action === 'deleteIssueType')        { remove('issueTypes', p.id); return ok(); }

  // ── Users ──
  if (action === 'saveUser') {
    const exists = getDb().users.some(u => String(u.username).toLowerCase() === String(data.username).toLowerCase());
    if (exists) return fail('That username is already taken.');
    const rec = insert('users', {
      name: data.name, username: data.username, password: data.password,
      role: data.role || 'user', department: data.department || 'QA',
      canApproveExceptions: !!data.canApproveExceptions, canChallenge: data.role === 'viewer',
    });
    return ok({ id: rec.id });
  }
  if (action === 'updateUser') {
    const patch = {
      name: data.name, username: data.username, role: data.role || 'user',
      department: data.department || 'QA', canApproveExceptions: !!data.canApproveExceptions,
    };
    if (data.password && data.password.trim() !== '') patch.password = data.password;
    update('users', data.id, patch);
    return ok();
  }
  if (action === 'deleteUser') { remove('users', p.id); return ok(); }

  // ── KPI exceptions ──
  if (action === 'saveException') {
    const rec = insert('exceptions', {
      weekStart: data.weekStart, reviewerName: data.reviewerName, analystName: data.analystName,
      day: data.day || null, reason: data.reason, status: data.status || 'pending',
      proposedBy: data.proposedBy, proposedAt: new Date().toISOString(),
      resolvedBy: data.resolvedBy || null, resolvedAt: data.resolvedAt || null,
    });
    return ok({ id: rec.id });
  }
  if (action === 'resolveException') {
    update('exceptions', data.id, { status: data.status, resolvedBy: data.resolvedBy, resolvedAt: new Date().toISOString() });
    return ok();
  }
  if (action === 'deleteException') { remove('exceptions', p.id); return ok(); }

  // ── Deal challenges ──
  if (action === 'saveChallenge') {
    const rec = insert('challenges', {
      dealId: data.dealId, dealDbId: data.dealDbId || null, analyst: data.analyst || null,
      client: data.client || null, dealDate: data.dealDate || null, submittedBy: data.submittedBy,
      reason: data.reason, status: 'pending', proposedAt: new Date().toISOString(),
      resolvedBy: null, resolvedAt: null, resolutionNote: null,
    });
    return ok({ id: rec.id });
  }
  if (action === 'resolveChallenge') {
    update('challenges', data.id, {
      status: data.status, resolvedBy: data.resolvedBy,
      resolvedAt: new Date().toISOString(), resolutionNote: data.resolutionNote,
    });
    return ok();
  }
  if (action === 'deleteChallenge') { remove('challenges', p.id); return ok(); }

  return Promise.resolve({ success: false, error: 'Unknown action: ' + action });
}
