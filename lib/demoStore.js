// ─────────────────────────────────────────────────────────────
// DEMO STORE
// A small in-browser database that replaces the production backend.
// Data lives in localStorage, so every visitor gets their own copy and
// can create, edit and delete records freely without affecting anyone.
// The seed is rebuilt each day so dates always look current.
// ─────────────────────────────────────────────────────────────
import { buildSeed, DEMO_PASSWORD } from './demoData';

const DB_KEY  = 'qa_demo_db_v1';
const TABLES  = ['deals', 'clients', 'analysts', 'teamLeaders', 'issueTypes', 'qualityIssueTypes', 'users', 'exceptions', 'challenges'];

let memoryDb = null; // fallback when localStorage is unavailable

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function persist(db) {
  memoryDb = db;
  if (typeof window === 'undefined') return;
  try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch { /* storage full or blocked */ }
}

export function getDb() {
  if (typeof window === 'undefined') return buildSeed();
  if (memoryDb && memoryDb.seedDay === todayStr()) return memoryDb;
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) {
      const db = JSON.parse(raw);
      if (db && db.seedDay === todayStr() && TABLES.every(t => Array.isArray(db[t]))) {
        memoryDb = db;
        return db;
      }
    }
  } catch { /* corrupted — rebuild below */ }
  return resetDemoData(false);
}

export function resetDemoData(force = true) {
  const db = { ...buildSeed(new Date()), seedDay: todayStr() };
  persist(db);
  seedBrowserExtras(db, force);
  return db;
}

// Example activity log + a saved Progress comparison, so those pages are not empty.
function seedBrowserExtras(db, force) {
  if (typeof window === 'undefined') return;
  try {
    if (force || !localStorage.getItem('qa_activity')) {
      const log = db.deals.slice(0, 40).map(d => ({
        type: 'add', msg: `Submitted deal ${d.dealId}`, time: d.createdAt, user: d.submittedBy,
      }));
      log.splice(6, 0, { type: 'edit', msg: `Updated deal ${db.deals[9]?.dealId}`, time: db.deals[5]?.createdAt, user: 'Alex Morgan' });
      localStorage.setItem('qa_activity', JSON.stringify(log));
    }
    if (force || !localStorage.getItem('qa_progress_presets')) {
      const d = n => { const x = new Date(); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
      localStorage.setItem('qa_progress_presets', JSON.stringify([
        { id: 'demo-coaching', name: 'Coaching group (example)', analysts: ['Ana Lucia Torres', 'Natalie Cruz', 'Valeria Soto'] },
      ]));
      localStorage.setItem('qa_progress_config', JSON.stringify({
        dash: 'accuracy', activePresetId: 'demo-coaching',
        presetPeriods: [{ from: d(-56), to: d(-29) }, { from: d(-28), to: d(0) }],
        presetOverrides: {}, slots: [],
      }));
    }
  } catch { /* ignore */ }
}

function nextId(rows) {
  return rows.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) + 1;
}

// Simulates a short network round-trip so loading states feel natural.
export function delay(value, ms = 120) {
  return new Promise(res => setTimeout(() => res(value), ms));
}

// ── Generic table helpers ────────────────────────────
export function insert(table, row) {
  const db = getDb();
  const rec = { ...row, id: nextId(db[table]) };
  db[table] = [rec, ...db[table]];
  persist(db);
  return rec;
}

export function update(table, id, patch) {
  const db = getDb();
  let found = false;
  db[table] = db[table].map(r => {
    if (String(r.id) !== String(id)) return r;
    found = true;
    return { ...r, ...patch };
  });
  persist(db);
  return found;
}

export function remove(table, id) {
  const db = getDb();
  const before = db[table].length;
  db[table] = db[table].filter(r => String(r.id) !== String(id));
  persist(db);
  return db[table].length < before;
}

export function updateWhere(table, column, value, patch) {
  const db = getDb();
  db[table] = db[table].map(r => (r[column] === value ? { ...r, ...patch } : r));
  persist(db);
}

// ── Auth helpers (demo only — passwords are stored in plain text locally) ──
export function authenticate(username, password) {
  const db = getDb();
  const u = db.users.find(x => String(x.username).toLowerCase() === String(username).trim().toLowerCase());
  if (!u || u.password !== password) return null;
  const { password: _pw, ...safe } = u; // eslint-disable-line no-unused-vars
  return safe;
}

export function publicUsers() {
  return getDb().users.map(({ password: _pw, ...u }) => u); // eslint-disable-line no-unused-vars
}

// Master password used to approve exceptions / resolve challenges
export function verifyMasterPassword(pw) {
  return delay({ valid: String(pw || '').trim() === DEMO_PASSWORD }, 200);
}
