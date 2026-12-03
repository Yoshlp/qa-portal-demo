const KEY = 'qa_activity';
const MAX  = 200;

export function logActivity(type, msg, userName) {
  if (typeof window === 'undefined') return;
  const log = getActivityLog();
  log.unshift({ type, msg, time: new Date().toISOString(), user: userName || '' });
  if (log.length > MAX) log.length = MAX;
  try { localStorage.setItem(KEY, JSON.stringify(log)); } catch (e) {}
}

export function getActivityLog() {
  if (typeof window === 'undefined') return [];
  try {
    const s = localStorage.getItem(KEY);
    return s ? JSON.parse(s) : [];
  } catch (e) { return []; }
}

export function clearLog() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(KEY);
}
