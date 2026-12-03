'use client';
import SearchableDropdown from '../ui/SearchableDropdown';
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { localDateStr } from '../../lib/constants';

// Personal task list, saved in this browser for each signed-in user.
const KEY = 'qa_todo_';

function seedTasks() {
  const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return localDateStr(d); };
  return [
    { id: 1, text: 'Finish this week’s reviews for every assigned analyst', due: day(0), priority: 'High',   done: false },
    { id: 2, text: 'Send the weekly accuracy report to team leaders',         due: day(1), priority: 'Medium', done: false },
    { id: 3, text: 'Calibration session: compare 5 reviews with another reviewer', due: day(3), priority: 'Low', done: false },
    { id: 4, text: 'Update issue type descriptions in Settings',              due: day(-1), priority: 'Low',  done: true },
  ];
}

const PRIORITY_CLS = { High: 'b-red', Medium: 'b-amber', Low: 'b-green' };

export default function ToDo() {
  const { currentUser } = useAuth();
  const storageKey = KEY + (currentUser?.username || 'guest');
  const [tasks, setTasks]   = useState([]);
  const [ready, setReady]   = useState(false);
  const [text, setText]     = useState('');
  const [due, setDue]       = useState('');
  const [priority, setPrio] = useState('Medium');
  const [filter, setFilter] = useState('open');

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
    setTasks(t => [{ id: Date.now(), text: text.trim(), due, priority, done: false }, ...t]);
    setText(''); setDue(''); setPrio('Medium');
  }
  const toggle = id => setTasks(t => t.map(x => x.id === id ? { ...x, done: !x.done } : x));
  const del    = id => setTasks(t => t.filter(x => x.id !== id));

  const today = localDateStr(new Date());
  const shown = useMemo(() => {
    const list = tasks.filter(t => filter === 'all' ? true : filter === 'done' ? t.done : !t.done);
    return list.sort((a, b) => (a.done - b.done) || String(a.due || '9999').localeCompare(String(b.due || '9999')));
  }, [tasks, filter]);
  const openCount = tasks.filter(t => !t.done).length;
  const overdue   = tasks.filter(t => !t.done && t.due && t.due < today).length;

  return (
    <div>
      <div className="sh">
        <div className="stitle">To Do</div>
        <span style={{ fontSize: 13, color: 'var(--text4)' }}>
          {openCount} open{overdue ? ` · ${overdue} overdue` : ''}
        </span>
      </div>

      <div className="card" style={{ marginBottom: '1rem' }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div style={{ flex: '1 1 280px' }}>
            <label htmlFor="todo-text">New task</label>
            <input id="todo-text" value={text} onChange={e => setText(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && add()} placeholder="For example: review Kevin Park's cases from yesterday" />
          </div>
          <div>
            <label htmlFor="todo-due">Due date</label>
            <input id="todo-due" type="date" value={due} onChange={e => setDue(e.target.value)} />
          </div>
          <div>
            <label htmlFor="todo-prio">Priority</label>
            <SearchableDropdown id="todo-prio" ariaLabel="Priority" options={['High', 'Medium', 'Low']} value={priority} onChange={setPrio} allowBlank={false} />
          </div>
          <button className="btn btn-primary" onClick={add} disabled={!text.trim()}>Add task</button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 6, marginBottom: '.75rem' }}>
        {[['open', 'Open'], ['done', 'Completed'], ['all', 'All']].map(([v, l]) => (
          <button key={v} className={`btn btn-sm${filter === v ? ' btn-primary' : ''}`} onClick={() => setFilter(v)}>{l}</button>
        ))}
      </div>

      <div className="card" style={{ padding: 0 }}>
        {shown.length === 0 && (
          <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text4)', fontSize: 13 }}>
            {filter === 'done' ? 'No completed tasks yet.' : 'Nothing pending. Add a task above.'}
          </div>
        )}
        {shown.map(t => {
          const late = !t.done && t.due && t.due < today;
          return (
            <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '.7rem 1rem', borderBottom: '1px solid var(--border3)' }}>
              <input type="checkbox" checked={t.done} onChange={() => toggle(t.id)} aria-label={`Mark "${t.text}" as done`}
                style={{ width: 18, height: 18, cursor: 'pointer', flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, color: t.done ? 'var(--text4)' : 'var(--text1)', textDecoration: t.done ? 'line-through' : 'none' }}>{t.text}</div>
                {t.due && (
                  <div style={{ fontSize: 12, color: late ? 'var(--danger)' : 'var(--text4)', marginTop: 2 }}>
                    {late ? 'Overdue · ' : t.due === today ? 'Due today · ' : 'Due '}{t.due}
                  </div>
                )}
              </div>
              <span className={`badge ${PRIORITY_CLS[t.priority] || 'b-gray'}`}>{t.priority}</span>
              <button className="btn btn-sm" onClick={() => del(t.id)} aria-label={`Delete "${t.text}"`}>Delete</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
