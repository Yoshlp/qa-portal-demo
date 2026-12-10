'use client';
import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../hooks/useAuth';
import { useData } from '../hooks/useData';
import { logActivity } from '../lib/activity';
import { ini } from '../lib/constants';
import { DEMO_USERS, FEATURED_LOGINS, DEMO_PASSWORD } from '../lib/demoData';
import Logo from '../components/ui/Logo';
import LoginBackdrop from '../components/ui/LoginBackdrop';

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

  useEffect(() => {
    if (!isAuthLoading && currentUser) router.replace('/portal');
  }, [isAuthLoading, currentUser, router]);

  useEffect(() => {
    if (localStorage.getItem('qa_darkmode') === '1') document.body.classList.add('dark');
  }, []);

  async function doLogin(u, p, key) {
    if (!u || !p) { setError('Enter a username and password, or choose a demo account above.'); return; }
    setError('');
    setLoading(key);
    try {
      const res = await login(u, p);
      if (res.success) {
        logActivity('login', 'Signed in', res.user?.name || u);
        try { sessionStorage.setItem('qa_show_tour', '1'); } catch {}
        await loadAll();
        router.push('/portal');
      } else {
        setError('That username and password do not match. All demo accounts use demo123.');
        setLoading('');
      }
    } catch {
      setError('Something went wrong. Try again.');
      setLoading('');
    }
  }

  return (
    <div className="login-screen">
      <aside className="login-aside">
        <LoginBackdrop />
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Logo size={34} variant="light" pulse={0} />
          <div className="side-name">QA Portal</div>
        </div>
        <div>
          <h1>Know which cases go wrong, and why.</h1>
          <p>
            Reviewers check a daily sample of the cases each analyst completes. The portal turns
            those reviews into issue rates, targets, scorecards and reports, so team leaders know exactly where to coach.
          </p>
          <div className="login-facts">
            <div><b>3</b><span>reviews per analyst each day</span></div>
            <div><b>20%</b><span>maximum issue rate target</span></div>
            <div><b>5</b><span>reports ready to share</span></div>
          </div>
        </div>
        <div className="login-foot">Interactive demo. Every name, client and case is fictional.</div>
      </aside>

      <main className="login-panel">
        <div className="login-box">
          <h2>Try the demo</h2>
          <p className="login-sub">Choose an account to sign in. Each role sees a different part of the portal.</p>

          <div className="demo-accounts">
            {FEATURED.map(u => (
              <button key={u.username} className="demo-acc" disabled={!!loading} onClick={() => doLogin(u.username, DEMO_PASSWORD, u.username)}>
                <span className="demo-av" aria-hidden="true">{ini(u.name)}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span className="demo-acc-name">{u.name} <span className="badge b-blue">{ROLE_LABEL[u.role]}</span></span>
                  <span className="demo-acc-desc">{loading === u.username ? 'Signing in…' : u.tagline}</span>
                </span>
              </button>
            ))}
          </div>

          <div className="login-divider">or sign in with a username</div>

          <label htmlFor="login-user">Username</label>
          <input id="login-user" type="text" placeholder="admin" value={username}
            onChange={e => setUsername(e.target.value)} onKeyDown={e => e.key === 'Enter' && passRef.current?.focus()} autoComplete="username" />
          <label htmlFor="login-pass">Password</label>
          <input id="login-pass" ref={passRef} type="password" placeholder="demo123" value={password}
            onChange={e => setPassword(e.target.value)} onKeyDown={e => e.key === 'Enter' && doLogin(username, password, 'form')} autoComplete="current-password" />

          {error && <div className="login-err" role="alert">{error}</div>}

          <button className="btn btn-primary btn-lg login-btn" onClick={() => doLogin(username, password, 'form')} disabled={!!loading}>
            {loading === 'form' ? 'Signing in…' : 'Sign in'}
          </button>

          <p className="login-hint">
            Every demo account uses the password <code>{DEMO_PASSWORD}</code>. Other reviewers: <code>daniel</code> and <code>grace</code>.
          </p>
        </div>
      </main>
    </div>
  );
}
