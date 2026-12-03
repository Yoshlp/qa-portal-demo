'use client';
import { useState, useMemo } from 'react';
import { useData } from '../../hooks/useData';
import { useAuth } from '../../hooks/useAuth';
import { fmtD, filterDeals, ini } from '../../lib/constants';
import SearchableDropdown from '../ui/SearchableDropdown';

const IMP_COLORS = { High: '#c0392b', Medium: '#e65100', Low: '#2e7d32' };

function rateColorFn(rate, target) {
  if (rate > target)                      return '#c0392b';
  if (rate > Math.floor(target * 0.75))   return '#e65100';
  return '#2e7d32';
}

const FG = { display: 'flex', flexDirection: 'column', gap: 2 };

function PillBtn({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className="btn btn-sm"
      style={{ background: active ? 'var(--bg5)' : undefined, fontWeight: active ? 600 : 400 }}
    >
      {children}
    </button>
  );
}

export default function Scorecard() {
  const { S } = useData();
  const { canSeeLoginQA } = useAuth();

  const [dash,   setDash]   = useState('both');     // 'both' | 'accuracy' | 'quality'
  const [mode,   setMode]   = useState('analyst');  // 'analyst' | 'client'
  const [filter, setFilter] = useState('');         // single name or ''
  const [from,   setFrom]   = useState('');
  const [to,     setTo]     = useState('');
  const [target, setTarget] = useState(20);
  const [search, setSearch] = useState('');

  // Reset filter when mode changes
  function handleModeChange(m) {
    setMode(m);
    setFilter('');
  }

  const deals = useMemo(() => {
    const d = filterDeals(S.deals, { from, to });
    if (dash === 'loginqa') return d.filter(x => (x.submissionType || 'QA Review') === 'Login QA');
    return d.filter(x => (x.submissionType || 'QA Review') !== 'Login QA');
  }, [S.deals, from, to, dash]);

  function isIssue(d) {
    if (dash === 'accuracy' || dash === 'loginqa') return d.accStatus === 'Issue Found';
    if (dash === 'quality')  return d.qualStatus === 'Issue Found';
    return d.accStatus === 'Issue Found' || d.qualStatus === 'Issue Found';
  }

  function getImpacts(d) {
    if (dash === 'accuracy' || dash === 'loginqa') return d.accStatus === 'Issue Found' && d.accImpact ? [d.accImpact] : [];
    if (dash === 'quality')  return d.qualStatus === 'Issue Found' && d.qualImpact ? [d.qualImpact] : [];
    const imps = [];
    if (d.accStatus  === 'Issue Found' && d.accImpact)  imps.push(d.accImpact);
    if (d.qualStatus === 'Issue Found' && d.qualImpact) imps.push(d.qualImpact);
    return imps;
  }

  function getIssueTypes(d) {
    if (dash === 'accuracy' || dash === 'loginqa') return d.accStatus === 'Issue Found' && d.accIssueType ? [d.accIssueType] : [];
    if (dash === 'quality')  return d.qualStatus === 'Issue Found' && d.qualIssueType ? [d.qualIssueType] : [];
    const types = [];
    if (d.accStatus  === 'Issue Found' && d.accIssueType)  types.push(d.accIssueType);
    if (d.qualStatus === 'Issue Found' && d.qualIssueType) types.push(d.qualIssueType);
    return types;
  }

  // All entity names (for dropdown + grid)
  const entityNames = useMemo(() => {
    const key = mode === 'analyst' ? 'analyst' : 'client';
    return [...new Set(S.deals.map(d => d[key]).filter(Boolean))].sort();
  }, [S.deals, mode]);

  // Ranked list for the grid (and top 3)
  const ranked = useMemo(() => {
    const key = mode === 'analyst' ? 'analyst' : 'client';
    let names = filter ? [filter] : entityNames;
    if (search) {
      const q = search.toLowerCase();
      names = names.filter(n => n.toLowerCase().includes(q));
    }
    return names.map(name => {
      const all = deals.filter(d => d[key] === name);
      const iss = all.filter(isIssue);
      const rate = all.length ? Math.round(iss.length / all.length * 100) : 0;
      const impacts = iss.flatMap(getImpacts);
      const impH = impacts.filter(i => i === 'High').length;
      const impM = impacts.filter(i => i === 'Medium').length;
      const impL = impacts.filter(i => i === 'Low').length;
      const itCount = {};
      iss.flatMap(getIssueTypes).forEach(t => { itCount[t] = (itCount[t] || 0) + 1; });
      const topIssue = Object.keys(itCount).sort((a, b) => itCount[b] - itCount[a])[0] || '—';
      return { name, total: all.length, issues: iss.length, rate, impH, impM, impL, topIssue };
    }).filter(r => r.total > 0).sort((a, b) => b.issues - a.issues);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deals, entityNames, filter, search, mode, dash]);

  // TL performance (based on their clients' deals)
  const tlPerf = useMemo(() => {
    return S.teamLeaders.map(t => {
      const tlClients = S.clients.filter(c => c.tl === t.name).map(c => c.name);
      const tlDeals   = deals.filter(d => tlClients.includes(d.client));
      const tlIss     = tlDeals.filter(isIssue);
      const rate      = tlDeals.length ? Math.round(tlIss.length / tlDeals.length * 100) : 0;
      return { name: t.name, total: tlDeals.length, issues: tlIss.length, rate };
    }).filter(t => t.total > 0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deals, S.teamLeaders, S.clients, dash]);

  const top3 = ranked.slice(0, 3);
  const dateLabel = (from || to)
    ? <span style={{ fontSize: 12, color: '#1a56db', fontWeight: 400, marginLeft: 6 }}>
        {from ? fmtD(from) : 'start'}–{to ? fmtD(to) : 'now'}
      </span>
    : null;

  return (
    <div>
      {/* ── Header + controls ── */}
      <div className="sh" style={{ flexWrap: 'wrap', gap: '.75rem', marginBottom: '1rem' }}>
        <div className="stitle">Scorecard</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>

          {/* Dash toggle */}
          <div style={{ display: 'flex', gap: 4 }}>
            <PillBtn active={dash === 'both'}     onClick={() => setDash('both')}>Both</PillBtn>
            <PillBtn active={dash === 'accuracy'} onClick={() => setDash('accuracy')}>Accuracy</PillBtn>
            <PillBtn active={dash === 'quality'}  onClick={() => setDash('quality')}>Quality</PillBtn>
            {canSeeLoginQA() && <PillBtn active={dash === 'loginqa'} onClick={() => setDash('loginqa')}>Login QA</PillBtn>}
          </div>

          {/* Mode toggle */}
          <div style={{ display: 'flex', gap: 4 }}>
            <PillBtn active={mode === 'analyst'} onClick={() => handleModeChange('analyst')}>By analyst</PillBtn>
            <PillBtn active={mode === 'client'}  onClick={() => handleModeChange('client')}>By client</PillBtn>
          </div>

          {/* Single filter dropdown */}
          <div style={{ minWidth: 160 }}>
            <SearchableDropdown
              options={entityNames}
              value={filter}
              onChange={setFilter}
              placeholder={`All ${mode}s`}
              allowBlank={true}
              blankLabel="All"
            />
          </div>

          {/* Date range */}
          <div style={FG}>
            <label style={{ margin: 0, fontSize: 11 }}>From</label>
            <input type="date" value={from} onChange={e => setFrom(e.target.value)}
              style={{ width: 'auto', minWidth: 120, padding: '7px 10px', fontSize: 13 }} />
          </div>
          <div style={FG}>
            <label style={{ margin: 0, fontSize: 11 }}>To</label>
            <input type="date" value={to} onChange={e => setTo(e.target.value)}
              style={{ width: 'auto', minWidth: 120, padding: '7px 10px', fontSize: 13 }} />
          </div>
          {(from || to) && (
            <button className="btn btn-sm" onClick={() => { setFrom(''); setTo(''); }}
              style={{ color: 'var(--text4)' }}>
              × dates
            </button>
          )}
        </div>
      </div>

      {/* ── Issue rate target ── */}
      <div className="card" style={{ marginBottom: '1rem', padding: '.75rem 1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text1)' }}>Issue rate target:</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <input type="range" min={0} max={100} step={1} value={target}
              onChange={e => setTarget(Number(e.target.value))}
              style={{ width: 140, cursor: 'pointer' }} />
            <input type="number" min={0} max={100} value={target}
              onChange={e => setTarget(Math.min(100, Math.max(0, Number(e.target.value))))}
              style={{ width: 58, padding: '4px 6px', fontSize: 13, fontWeight: 600, textAlign: 'center',
                border: '1px solid var(--border2)', borderRadius: 6, background: 'var(--bg2)', color: 'var(--text1)' }} />
            <span style={{ fontSize: 13, color: 'var(--text3)' }}>%</span>
          </div>
          <span style={{ fontSize: 12, color: 'var(--text4)' }}>
            {mode === 'analyst' ? 'Analysts' : 'Clients'} above this threshold are flagged in red
          </span>
        </div>
      </div>

      {/* ── Search ── */}
      <div style={{ marginBottom: '1rem' }}>
        <div className="search-bar" style={{ maxWidth: 320 }}>
          <span>🔍</span>
          <input type="text" value={search} onChange={e => setSearch(e.target.value)}
            placeholder={`Search ${mode}, client or team leader...`} />
        </div>
      </div>

      {/* ── Top 3 + TL performance ── */}
      {top3.length > 0 && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(220px,1fr))', gap: '.75rem', marginBottom: '1rem' }}>
            {top3.map((r, i) => (
              <div key={r.name} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 10, padding: '1rem', display: 'flex', alignItems: 'center', gap: 10 }}>
                <div className={`rank-badge rank-${i + 1}`}>{i + 1}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text1)' }}>{r.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--text4)' }}>
                    {r.issues} issue{r.issues !== 1 ? 's' : ''} · {r.rate}%
                    {dateLabel}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {tlPerf.length > 0 && (
            <div className="card" style={{ marginBottom: '1rem', padding: '1rem' }}>
              <div style={{ fontWeight: 600, fontSize: 13, marginBottom: '.75rem', color: 'var(--text1)' }}>
                Team leader performance{dateLabel}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(200px,1fr))', gap: '.75rem' }}>
                {tlPerf.map(t => {
                  const rc = rateColorFn(t.rate, target);
                  return (
                    <div key={t.name} style={{ background: 'var(--metric-bg)', borderRadius: 8, padding: '.75rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: '.5rem' }}>
                        <div className="av" style={{ background: '#e8f5e9', color: '#2e7d32' }}>{ini(t.name)}</div>
                        <div style={{ fontWeight: 500, fontSize: 13, color: 'var(--text1)' }}>{t.name}</div>
                      </div>
                      <div style={{ display: 'flex', gap: '1rem', fontSize: 12 }}>
                        <span style={{ color: 'var(--text4)' }}>Reviews: <strong style={{ color: 'var(--text1)' }}>{t.total}</strong></span>
                        <span style={{ color: 'var(--text4)' }}>Rate: <strong style={{ color: rc }}>{t.rate}%</strong></span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* ── Scorecard grid ── */}
      {ranked.length === 0 ? (
        <div style={{ color: 'var(--text4)', fontSize: 14, padding: '2rem 0' }}>No data yet.</div>
      ) : (
        <div className="sc-grid">
          {ranked.map(r => {
            const above  = r.rate > target;
            const rc     = rateColorFn(r.rate, target);
            const maxI   = Math.max(r.impH, r.impM, r.impL, 1);
            return (
              <div key={r.name} className="sc-card"
                style={{ borderColor: above ? 'rgba(192,57,43,.4)' : 'var(--border)' }}>

                {above && (
                  <div style={{ fontSize: 11, fontWeight: 600, color: '#c0392b', marginBottom: '.5rem' }}>
                    ⚠ Above {target}% target
                  </div>
                )}

                <div className="sc-name">
                  <div className="av">{ini(r.name)}</div>
                  <span style={{ color: 'var(--text1)' }}>{r.name}</span>
                </div>

                <div className="sc-stats">
                  <div className="sc-stat">
                    <div className="sc-stat-val">{r.total}</div>
                    <div className="sc-stat-lbl">Reviews</div>
                  </div>
                  <div className="sc-stat">
                    <div className="sc-stat-val" style={{ color: rc }}>{r.rate}%</div>
                    <div className="sc-stat-lbl">Issue rate</div>
                  </div>
                  <div className="sc-stat">
                    <div className="sc-stat-val">{r.issues}</div>
                    <div className="sc-stat-lbl">Issues</div>
                  </div>
                </div>

                <div style={{ fontSize: 11, color: 'var(--text4)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '.3px' }}>
                  Impact breakdown
                </div>
                {['High', 'Medium', 'Low'].map(lvl => {
                  const cnt = lvl === 'High' ? r.impH : lvl === 'Medium' ? r.impM : r.impL;
                  return (
                    <div key={lvl} className="sc-bar-row">
                      <div className="sc-bar-lbl">{lvl}</div>
                      <div className="sc-bar-track">
                        <div className="sc-bar-fill"
                          style={{ width: `${Math.round(cnt / maxI * 100)}%`, background: IMP_COLORS[lvl] }} />
                      </div>
                      <span style={{ fontSize: 11, color: 'var(--text3)', minWidth: 20, textAlign: 'right' }}>{cnt}</span>
                    </div>
                  );
                })}

                <div style={{ marginTop: '.5rem', fontSize: 12, color: 'var(--text4)' }}>
                  Top issue: <span style={{ color: 'var(--text1)', fontWeight: 500 }}>{r.topIssue}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
