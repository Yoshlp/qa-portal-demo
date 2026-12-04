'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import SearchableDropdown from '../ui/SearchableDropdown';
import DatePicker from '../ui/DatePicker';
import CountUp from '../ui/CountUp';
import { useAuth } from '../../hooks/useAuth';
import { localDateStr } from '../../lib/constants';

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
  const [undo, setUndo] = useState(null);
  const undoTimer = useRef(null);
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
    const idx = tasks.findIndex(x => x.id === id);
    const removed = tasks[idx];
    setLeaving(id);
    setTimeout(() => {
      setTasks(t => t.filter(x => x.id !== id));
      setLeaving(null);
      clearTimeout(undoTimer.current);
      setUndo({ task: removed, idx });
      undoTimer.current = setTimeout(() => setUndo(null), 5000);
    }, 220);
  }
  function undoDelete() {
    if (!undo) return;
    setTasks(t => { const c = [...t]; c.splice(Math.min(undo.idx, c.length), 0, undo.task); return c; });
    setJustAdded(undo.task.id); setTimeout(() => setJustAdded(null), 700);
    clearTimeout(undoTimer.current); setUndo(null);
  }
  function saveEdit() {
    if (!editing) return;
    const v = editing.text.trim();
    if (v) setTasks(t => t.map(x => x.id === editing.id ? { ...x, text: v } : x));
    setEditing(null);
  }
  const clearDone = () => setTasks(t => t.filter(x => !x.done));

  useEffect(() => {
    const onKey = e => {
      if (e.key !== 'n' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
      if (!inputRef.current?.offsetParent) return; // only when this page is visible
      e.preventDefault(); inputRef.current.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const today = localDateStr(new Date());
  const open     = tasks.filter(t => !t.done);
  const overdue  = open.filter(t => t.due && t.due < today).length;
  const dueToday = open.filter(t => t.due === today).length;
  const doneN    = tasks.length - open.length;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 19 ? 'Good afternoon' : 'Good evening';
  const firstName = (currentUser?.name || 'there').split(' ')[0];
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
      {/* Hero */}
      <div className="todo-hero">
        <div className="todo-hero-top">
          <div>
            <div className="todo-date">{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</div>
            <h2 className="todo-hello">{greeting}, {firstName}</h2>
            <p className="todo-sub">
              {open.length === 0 ? (tasks.length ? 'Everything is done. Nice work.' : 'Nothing planned yet.')
                : dueToday ? <>You have <b>{dueToday}</b> {dueToday === 1 ? 'task' : 'tasks'} due today{overdue ? <> and <b>{overdue}</b> overdue</> : ''}.</>
                : overdue ? <><b>{overdue}</b> {overdue === 1 ? 'task is' : 'tasks are'} overdue.</>
                : <><b>{open.length}</b> open, none due today.</>}
            </p>
          </div>
          <div className="todo-hero-stats">
            <div><b><CountUp value={open.length} /></b><span>Open</span></div>
            <div><b><CountUp value={dueToday} /></b><span>Today</span></div>
            <div className={overdue ? 'warn' : ''}><b><CountUp value={overdue} /></b><span>Overdue</span></div>
          </div>
        </div>
        <div className="todo-meter" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Tasks completed">
          <div className="todo-meter-fill" style={{ width: `${pct}%` }} />
        </div>
        <div className="todo-meter-label"><span>{doneN} of {tasks.length} completed</span><span>{pct}%</span></div>
      </div>

      {/* Quick add */}
      <div className="card todo-add">
        <div className="todo-add-row">
          <input ref={inputRef} id="todo-text" aria-label="New task" value={text} onChange={e => setText(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && add()} placeholder="Add a task, for example: review Kevin Park's cases from yesterday" />
          <kbd className="todo-kbd" aria-hidden="true">N</kbd>
          <button className="btn btn-primary" onClick={add} disabled={!text.trim()}>Add task</button>
        </div>
        <div className={`todo-opts${text ? ' on' : ''}`}>
          <div className="todo-chips" role="group" aria-label="Due date">
            {[['Today', day(0)], ['Tomorrow', day(1)], ['Next week', day(7)]].map(([l, v]) => (
              <button key={l} type="button" className={`chip${due === v ? ' on' : ''}`} aria-pressed={due === v} onClick={() => setDue(due === v ? '' : v)}>{l}</button>
            ))}
            <DatePicker pill clearable ariaLabel="Due date" placeholder="Pick a date" value={due} onChange={setDue} />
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
                <div key={t.id} data-p={t.priority} className={`todo-row${t.done ? ' done' : ''}${leaving === t.id ? ' leaving' : ''}${justAdded === t.id ? ' fresh' : ''}`}>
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
      {undo && (
        <div className="undo-bar" role="status">
          <span>Deleted “{undo.task.text.slice(0, 38)}{undo.task.text.length > 38 ? '…' : ''}”</span>
          <button onClick={undoDelete}>Undo</button>
        </div>
      )}
      <style>{`@media (max-width: 900px){ .todo-hero-top{ flex-direction: column; } }`}</style>
    </div>
  );
}
