'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import SearchableDropdown from '../ui/SearchableDropdown';
import CountUp from '../ui/CountUp';
import { useAuth } from '../../hooks/useAuth';
import { localDateStr } from '../../lib/constants';
import { toast } from '../ui/Toast';

// Personal task list, saved in this browser for each signed-in user.
const KEY = 'qa_todo_';
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return localDateStr(d); };

function seedTasks() {
  return [
    { id: 1, text: 'Finish this week’s reviews for every assigned analyst', due: day(0), priority: 'High',   done: false },
    { id: 2, text: 'Send the weekly accuracy report to team leaders',         due: day(1), priority: 'Medium', done: false },
    { id: 3, text: 'Calibration session: compare 5 reviews with another reviewer', due: day(3), priority: 'Low', done: false },
    { id: 4, text: 'Update issue type descriptions in Settings',              due: day(-1), priority: 'Low',  done: true },
  ];
}

const PRIORITY_CLS = { High: 'b-red', Medium: 'b-amber', Low: 'b-green' };
const PRIO_ORDER = { High: 0, Medium: 1, Low: 2 };

function friendly(due, today) {
  if (!due) return '';
  if (due === today) return 'Today';
  if (due === day(1)) return 'Tomorrow';
  if (due === day(-1)) return 'Yesterday';
  const [y, m, d] = due.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

const Check = () => <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>;

export default function ToDo() {
  const { currentUser } = useAuth();
  const storageKey = KEY + (currentUser?.username || 'guest');
  const [tasks, setTasks]   = useState([]);
  const [ready, setReady]   = useState(false);
  const [text, setText]     = useState('');
  const [due, setDue]       = useState('');
  const [priority, setPrio] = useState('Medium');
  const [filter, setFilter] = useState('open');
  const [leaving, setLeaving] = useState(null);   // id being removed (exit animation)
  const [editing, setEditing] = useState(null);   // { id, text }
  const [justAdded, setJustAdded] = useState(null);
  const [lingering, setLingering] = useState([]); // just-completed ids kept in place briefly so the check animation shows
  const inputRef = useRef(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      setTasks(raw ? JSON.parse(raw) : seedTasks());
    } catch { setTasks(seedTasks()); }
    setReady(true);
  }, [storageKey]);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(storageKey, JSON.stringify(tasks)); } catch {}
  }, [tasks, ready, storageKey]);

  function add() {
    if (!text.trim()) return;
    const id = Date.now();
    setTasks(t => [{ id, text: text.trim(), due, priority, done: false }, ...t]);
    setJustAdded(id); setTimeout(() => setJustAdded(null), 700);
    setText(''); setDue(''); setPrio('Medium');
    if (filter === 'done') setFilter('open');
    inputRef.current?.focus();
  }
  function toggle(id) {
    const t = tasks.find(x => x.id === id);
    if (t && !t.done) { setLingering(l => [...l, id]); setTimeout(() => setLingering(l => l.filter(x => x !== id)), 800); }
    setTasks(ts => ts.map(x => x.id === id ? { ...x, done: !x.done } : x));
  }
  function del(id) {
    const removed = tasks.find(x => x.id === id);
    setLeaving(id);
    setTimeout(() => {
      setTasks(t => t.filter(x => x.id !== id));
      setLeaving(null);
      toast(`Deleted “${removed.text.slice(0, 40)}${removed.text.length > 40 ? '…' : ''}”`, 'info');
    }, 220);
  }
  function saveEdit() {
    if (!editing) return;
    const v = editing.text.trim();
    if (v) setTasks(t => t.map(x => x.id === editing.id ? { ...x, text: v } : x));
    setEditing(null);
  }
  const clearDone = () => setTasks(t => t.filter(x => !x.done));

  const today = localDateStr(new Date());
  const open     = tasks.filter(t => !t.done);
  const overdue  = open.filter(t => t.due && t.due < today).length;
  const dueToday = open.filter(t => t.due === today).length;
  const doneN    = tasks.length - open.length;
  const pct      = tasks.length ? Math.round((doneN / tasks.length) * 100) : 0;

  // Groups: overdue, today, upcoming, no date, completed
  const groups = useMemo(() => {
    const sortP = (a, b) => (PRIO_ORDER[a.priority] - PRIO_ORDER[b.priority]) || String(a.due || '9999').localeCompare(String(b.due || '9999'));
    const isDone = t => t.done && !lingering.includes(t.id);
    const o = tasks.filter(t => !isDone(t));
    const g = [
      ['Overdue',  o.filter(t => t.due && t.due < today).sort(sortP), 'late'],
      ['Today',    o.filter(t => t.due === today).sort(sortP)],
      ['Upcoming', o.filter(t => t.due && t.due > today).sort(sortP)],
      ['No date',  o.filter(t => !t.due).sort(sortP)],
      ['Completed', tasks.filter(isDone)],
    ];
    return g.filter(([label, list]) => list.length && (filter === 'all' || (filter === 'open' ? label !== 'Completed' : label === 'Completed')));
  }, [tasks, filter, today, lingering]);

  const FILTERS = [['open', 'Open', open.length], ['done', 'Completed', doneN], ['all', 'All', tasks.length]];

  return (
    <div className="todo">
      {/* Stats */}
      <div className="grid4 todo-stats" style={{ marginBottom: 16 }}>
        <div className="metric todo-progress">
          <div className="ring" style={{ '--p': pct }}><span>{pct}%</span></div>
          <div>
            <div className="metric-label" style={{ marginBottom: 2 }}>Completed</div>
            <div className="metric-sub" style={{ marginTop: 0 }}>{doneN} of {tasks.length} tasks</div>
          </div>
        </div>
        <div className="metric"><div className="metric-label">Open</div><div className="metric-val"><CountUp value={open.length} /></div></div>
        <div className="metric"><div className="metric-label">Due today</div><div className="metric-val"><CountUp value={dueToday} /></div></div>
        <div className="metric"><div className="metric-label">Overdue</div><div className="metric-val" style={{ color: overdue ? 'var(--bad)' : undefined }}><CountUp value={overdue} /></div></div>
      </div>

      {/* Quick add */}
      <div className="card todo-add">
        <div className="todo-add-row">
          <input ref={inputRef} id="todo-text" aria-label="New task" value={text} onChange={e => setText(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && add()} placeholder="Add a task, for example: review Kevin Park's cases from yesterday" />
          <button className="btn btn-primary" onClick={add} disabled={!text.trim()}>Add task</button>
        </div>
        <div className={`todo-opts${text ? ' on' : ''}`}>
          <div className="todo-chips" role="group" aria-label="Due date">
            {[['Today', day(0)], ['Tomorrow', day(1)], ['Next week', day(7)]].map(([l, v]) => (
              <button key={l} type="button" className={`chip${due === v ? ' on' : ''}`} aria-pressed={due === v} onClick={() => setDue(due === v ? '' : v)}>{l}</button>
            ))}
            <input type="date" aria-label="Due date" className="chip-date" value={due} onChange={e => setDue(e.target.value)} />
          </div>
          <div style={{ width: 150 }}>
            <SearchableDropdown id="todo-prio" ariaLabel="Priority" options={['High', 'Medium', 'Low']} value={priority} onChange={setPrio} allowBlank={false} />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="todo-bar">
        <div className="seg" role="group" aria-label="Show">
          {FILTERS.map(([v, l, n]) => (
            <button key={v} className={filter === v ? 'active' : ''} aria-pressed={filter === v} onClick={() => setFilter(v)}>{l} <span className="seg-n">{n}</span></button>
          ))}
        </div>
        {doneN > 0 && <button className="btn btn-ghost btn-sm" onClick={clearDone}>Clear completed</button>}
      </div>

      {/* List */}
      {groups.length === 0 ? (
        <div className="card todo-empty">
          <div className="todo-empty-ico"><Check /></div>
          <div style={{ fontWeight: 600 }}>{filter === 'done' ? 'No completed tasks yet' : 'You are all caught up'}</div>
          <div style={{ fontSize: 13.5, color: 'var(--muted)', marginTop: 2 }}>{filter === 'done' ? 'Tick a task and it will show up here.' : 'Add a task above to plan your next review.'}</div>
        </div>
      ) : groups.map(([label, list, tone]) => (
        <div key={label} className="todo-group">
          <div className={`todo-group-h${tone ? ' ' + tone : ''}`}>{label} <span>{list.length}</span></div>
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            {list.map(t => {
              const late = !t.done && t.due && t.due < today;
              return (
                <div key={t.id} className={`todo-row${t.done ? ' done' : ''}${leaving === t.id ? ' leaving' : ''}${justAdded === t.id ? ' fresh' : ''}`}>
                  <button type="button" role="checkbox" aria-checked={t.done} aria-label={`Mark "${t.text}" as done`} className={`todo-check${t.done ? ' on' : ''}`} onClick={() => toggle(t.id)}><Check /></button>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    {editing?.id === t.id ? (
                      <input autoFocus className="todo-edit" value={editing.text} aria-label="Edit task"
                        onChange={e => setEditing({ id: t.id, text: e.target.value })} onBlur={saveEdit}
                        onKeyDown={e => { if (e.key === 'Enter') saveEdit(); if (e.key === 'Escape') setEditing(null); }} />
                    ) : (
                      <div className="todo-text" title="Click to edit" onClick={() => !t.done && setEditing({ id: t.id, text: t.text })}>{t.text}</div>
                    )}
                    {t.due && <div className={`todo-due${late ? ' late' : ''}`}>{friendly(t.due, today)}</div>}
                  </div>
                  <span className={`badge ${PRIORITY_CLS[t.priority] || 'b-gray'}`}>{t.priority}</span>
                  <button className="icon-btn todo-del" onClick={() => del(t.id)} aria-label={`Delete "${t.text}"`} title="Delete">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12h10l1-12M9 7V4h6v3" /></svg>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <style>{`@media (max-width: 900px){ .todo-stats{ grid-template-columns: repeat(2, 1fr) !important; } }`}</style>
    </div>
  );
}
