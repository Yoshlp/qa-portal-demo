'use client';
import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../hooks/useAuth';
import { useData } from '../hooks/useData';
import { logActivity } from '../lib/activity';
import { ini } from '../lib/constants';
import { DEMO_USERS, FEATURED_LOGINS, DEMO_PASSWORD } from '../lib/demoData';

const FEATURED = FEATURED_LOGINS.map(u => DEMO_USERS.find(x => x.username === u)).filter(Boolean);
const ROLE_LABEL = { admin: 'Admin', user: 'Reviewer', viewer: 'Team leader' };

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError]       = useState('');
  const [loading, setLoading]   = useState('');

  const passRef = useRef(null);
  const { login, currentUser, isAuthLoading } = useAuth();
  const { loadAll } = useData();
  const router      = useRouter();

  // Already signed in → go straight to the portal
  useEffect(() => {
    if (!isAuthLoading && currentUser) router.replace('/portal');
  }, [isAuthLoading, currentUser, router]);

  async function doLogin(u, p, key) {
    if (!u || !p) {
      setError('Please enter your username and password.');
      return;
    }
    setError('');
    setLoading(key);
    try {
      const res = await login(u, p);
      if (res.success) {
        logActivity('login', 'Logged in', res.user?.name || u);
        try { sessionStorage.setItem('qa_show_tour', '1'); } catch {}
        await loadAll();
        router.push('/portal');
      } else {
        setError('Incorrect username or password.');
        setLoading('');
      }
    } catch {
      setError('Something went wrong. Try again.');
      setLoading('');
    }
  }

  return (
    <div className="login-screen">
      <div className="login-box demo">
        <div className="login-logo"><span>QA</span> Portal</div>
        <div className="login-sub" style={{ marginBottom: '1.25rem' }}>
          Quality assurance for underwriting teams · <strong>Interactive demo</strong>
        </div>

        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text4)', textTransform: 'uppercase', letterSpacing: '.5px', textAlign: 'left', marginBottom: '.5rem' }}>
          Choose a demo account
        </div>
        <div className="demo-accounts">
          {FEATURED.map(u => (
            <button
              key={u.username}
              className="demo-acc"
              disabled={!!loading}
              onClick={() => doLogin(u.username, DEMO_PASSWORD, u.username)}
            >
              <span className="demo-av" aria-hidden="true">{ini(u.name)}</span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span className="demo-acc-name">{u.name} <span className="badge b-blue" style={{ marginLeft: 4 }}>{ROLE_LABEL[u.role]}</span></span>
                <span className="demo-acc-desc" style={{ display: 'block' }}>{u.tagline}</span>
              </span>
              <span aria-hidden="true" style={{ color: '#1a56db', fontWeight: 700 }}>
                {loading === u.username ? '…' : '→'}
              </span>
            </button>
          ))}
        </div>

        <div className="login-divider">or sign in manually</div>

        <label htmlFor="login-user">Username</label>
        <input
          id="login-user"
          type="text"
          placeholder="e.g. admin"
          value={username}
          onChange={e => setUsername(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && passRef.current?.focus()}
          autoComplete="username"
        />

        <label htmlFor="login-pass">Password</label>
        <input
          id="login-pass"
          ref={passRef}
          type="password"
          placeholder="demo123"
          value={password}
          onChange={e => setPassword(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && doLogin(username, password, 'form')}
          autoComplete="current-password"
        />

        {error && <div className="login-err" style={{ display: 'block' }} role="alert">{error}</div>}

        <button className="login-btn" onClick={() => doLogin(username, password, 'form')} disabled={!!loading}>
          {loading === 'form' ? 'Signing in...' : 'Enter portal'}
        </button>

        <div className="login-hint">
          All demo accounts use the password <code>{DEMO_PASSWORD}</code>.<br />
          Other users: <code>daniel</code>, <code>grace</code>, <code>mateo</code>.
        </div>
      </div>
    </div>
  );
}
