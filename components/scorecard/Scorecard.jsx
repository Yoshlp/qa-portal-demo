'use client';
import DatePicker from '../ui/DatePicker';
import { useState, useMemo } from 'react';
import { useData } from '../../hooks/useData';
import { fmtD, filterDeals, ini, localDateStr } from '../../lib/constants';
import { Tile } from '../ui/KpiTile';
import SearchableDropdown from '../ui/SearchableDropdown';

const IMP_COLORS = { High: 'var(--bad)', Medium: 'var(--warn)', Low: 'var(--ok)' };

const PERIODS = [['4w', '4 weeks'], ['mtd', 'This month'], ['8w', '8 weeks'], ['all', 'All time'], ['custom', 'Custom']];
function periodDates(id) {
  const today = new Date(), to = localDateStr(today);
  if (id === 'all') return { from: '', to: '' };
  if (id === 'mtd') return { from: localDateStr(new Date(today.getFullYear(), today.getMonth(), 1)), to };
  const weeks = id === '4w' ? 4 : 8;
  const f = new Date(today);
  f.setDate(f.getDate() + (f.getDay() === 0 ? -6 : 1 - f.getDay()) - (weeks - 1) * 7);
  return { from: localDateStr(f), to };
}
const SORTS = [['issues', 'Most issues'], ['rate', 'Highest issue rate'], ['rateAsc', 'Lowest issue rate'], ['total', 'Most reviews'], ['name', 'Name']];

export default function Scorecard() {
  const { S } = useData();
  const dash = 'accuracy';
  const [mode,   setMode]   = useState('analyst');  // 'analyst' | 'client'
  const [filter, setFilter] = useState('');         // single name or ''
  const [period, setPeriod] = useState('all');
  const [from,   setFrom]   = useState('');
  const [to,     setTo]     = useState('');
  const [sortKey, setSortKey] = useState('issues');
  const [target, setTarget] = useState(20);
  const [search, setSearch] = useState('');

  function pickPeriod(id) {
    setPeriod(id);
    if (id !== 'custom') { const r = periodDates(id); setFrom(r.from); setTo(r.to); }
  }

  // Reset filter when mode changes
  function handleModeChange(m) {
    setMode(m);
    setFilter('');
  }

  const deals = useMemo(() => {
    return filterDeals(S.deals, { from, to });
  }, [S.deals, from, to]);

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
    }).filter(r => r.total > 0).sort((a, b) => b.issues - a.issues || b.rate - a.rate);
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
  const cards = useMemo(() => {
    const c = [...ranked];
    const by = { issues: (x, y) => y.issues - x.issues || y.rate - x.rate, rate: (x, y) => y.rate - x.rate, rateAsc: (x, y) => x.rate - y.rate, total: (x, y) => y.total - x.total, name: (x, y) => x.name.localeCompare(y.name) };
    return c.sort(by[sortKey]);
  }, [ranked, sortKey]);

  const totals = useMemo(() => {
    const total = ranked.reduce((s, r) => s + r.total, 0), issues = ranked.reduce((s, r) => s + r.issues, 0);
    const high = ranked.reduce((s, r) => s + r.impH, 0);
    const above = ranked.filter(r => r.rate > target).length;
    return { total, issues, high, above, rate: total ? Math.round(issues / total * 100) : 0 };
  }, [ranked, target]);
  const noun = mode === 'analyst' ? 'analysts' : 'clients';
  const tone = r => r > target ? 'bad' : r > Math.floor(target * 0.75) ? 'warn' : 'ok';
  const dateLabel = (from || to) ? `${from ? fmtD(from) : 'start'} – ${to ? fmtD(to) : 'now'}` : 'All time';

  return (
    <div className="sc">
      {/* ── Controls ── */}
      <div className="card sc-controls">
        <div className="sc-row">
          <div className="seg" role="group" aria-label="Group by">
            <button className={mode === 'analyst' ? 'active' : ''} aria-pressed={mode === 'analyst'} onClick={() => handleModeChange('analyst')}>By analyst</button>
            <button className={mode === 'client' ? 'active' : ''} aria-pressed={mode === 'client'} onClick={() => handleModeChange('client')}>By client</button>
          </div>
          <div className="seg" role="group" aria-label="Period">
            {PERIODS.map(([v, l]) => <button key={v} className={period === v ? 'active' : ''} aria-pressed={period === v} onClick={() => pickPeriod(v)}>{l}</button>)}
          </div>
        </div>
        <div className="sc-row">
          <div style={{ width: 200 }}>
            <SearchableDropdown ariaLabel={`Filter ${mode}`} options={entityNames} value={filter} onChange={setFilter} placeholder={`All ${noun}`} allowBlank blankLabel={`All ${noun}`} />
          </div>
          <div className="search-bar" style={{ width: 220 }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
            <input type="text" aria-label={`Search ${noun}`} value={search} onChange={e => setSearch(e.target.value)} placeholder={`Search ${mode}…`} />
          </div>
          <div style={{ width: 190 }}>
            <SearchableDropdown ariaLabel="Sort by" options={SORTS.map(([v, l]) => ({ value: v, label: l }))} value={sortKey} onChange={v => setSortKey(v || 'issues')} allowBlank={false} searchable={false} />
          </div>
          <div className="sc-target" title="Anyone above this issue rate is flagged in red">
            <span>Target</span>
            <input type="range" min={0} max={100} step={1} value={target} aria-label="Issue rate target" onChange={e => setTarget(Number(e.target.value))} style={{ '--v': `${target}%` }} />
            <b>{target}%</b>
          </div>
        </div>
        {period === 'custom' && (
          <div className="sc-row reveal">
            <div className="sc-date">From <DatePicker ariaLabel="From" value={from} max={to || undefined} onChange={setFrom} /></div>
            <div className="sc-date">To <DatePicker ariaLabel="To" value={to} min={from || undefined} onChange={setTo} /></div>
          </div>
        )}
      </div>

      {/* ── Summary ── */}
      <div className="kp-tiles">
        <Tile label="Reviews" value={totals.total} sub={dateLabel} />
        <Tile label="Issue rate" value={totals.rate} unit="%" pct={Math.min(100, (totals.rate / Math.max(target, 1)) * 100)} tone={totals.total ? tone(totals.rate) : undefined} sub={`Target ${target}% or less`} />
        <Tile label="High-impact issues" value={totals.high} sub={`${totals.issues} issues in total`} />
        <Tile label={`${mode === 'analyst' ? 'Analysts' : 'Clients'} above target`} value={totals.above} unit={`/ ${ranked.length}`} pct={ranked.length ? (totals.above / ranked.length) * 100 : 0}
          tone={!ranked.length ? undefined : totals.above === 0 ? 'ok' : totals.above >= ranked.length / 2 ? 'bad' : 'warn'} />
      </div>

      {top3.length > 0 && (
        <div className="sc-split">
          <div className="card sc-podium">
            <div className="card-title">Most issues</div>
            <div className="step-sub" style={{ marginBottom: 14 }}>Where the most mistakes were found. The bar is the issue rate against the {target}% target.</div>
            {top3.map((r, i) => (
              <div key={r.name} className="sc-pod">
                <div className={`rank-badge rank-${i + 1}`}>{i + 1}</div>
                <div className="sc-pod-main">
                  <div className="sc-pod-top"><b>{r.name}</b><span>{r.issues} issue{r.issues !== 1 ? 's' : ''} · <em className={tone(r.rate)}>{r.rate}%</em></span></div>
                  <div className="kp-g-bar"><div className={tone(r.rate) === 'bad' ? 'bad' : 'ok'} style={{ width: `${Math.min(100, (r.rate / (Math.max(target, 1) * 1.5)) * 100)}%` }} /><i /></div>
                </div>
              </div>
            ))}
          </div>

          {tlPerf.length > 0 && (
            <div className="card sc-podium">
              <div className="card-title">Team leaders</div>
              <div className="step-sub" style={{ marginBottom: 14 }}>Issue rate across each team leader's clients.</div>
              {tlPerf.map(t => (
                <div key={t.name} className="sc-pod">
                  <div className="av" style={{ background: 'var(--ok-soft)', color: 'var(--ok)' }}>{ini(t.name)}</div>
                  <div className="sc-pod-main">
                    <div className="sc-pod-top"><b>{t.name}</b><span>{t.total} reviews · <em className={tone(t.rate)}>{t.rate}%</em></span></div>
                    <div className="kp-g-bar"><div className={tone(t.rate) === 'bad' ? 'bad' : 'ok'} style={{ width: `${Math.min(100, (t.rate / (Math.max(target, 1) * 1.5)) * 100)}%` }} /><i /></div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Cards ── */}
      {cards.length === 0 ? (
        <div className="card empty">No reviews match these filters.</div>
      ) : (
        <div className="sc-cards">
          {cards.map((r, i) => {
            const tn = tone(r.rate);
            const issuesTotal = Math.max(r.impH + r.impM + r.impL, 1);
            return (
              <article key={r.name} className={`kp-acard ${tn === 'bad' ? 'bad' : tn === 'warn' ? 'watch' : 'ok'}`} style={{ '--d': `${Math.min(i, 8) * 40}ms` }}>
                <header>
                  <div className="av">{ini(r.name)}</div>
                  <div className="kp-acard-id"><div className="kp-acard-name">{r.name}</div><div className="kp-acard-sub">{r.total} review{r.total !== 1 ? 's' : ''} · {r.issues} issue{r.issues !== 1 ? 's' : ''}</div></div>
                  <span className={`badge ${tn === 'bad' ? 'b-red' : tn === 'warn' ? 'b-amber' : 'b-green'}`}>{tn === 'bad' ? 'Above target' : tn === 'warn' ? 'Close to target' : 'On target'}</span>
                </header>
                <div className="kp-g">
                  <div className="kp-g-top"><span>Issue rate</span><b className={tn === 'bad' ? 'bad' : 'ok'}>{r.rate}%</b></div>
                  <div className="kp-g-bar"><div className={tn === 'bad' ? 'bad' : 'ok'} style={{ width: `${Math.min(100, (r.rate / (Math.max(target, 1) * 1.5)) * 100)}%` }} /><i title={`Target ${target}%`} /></div>
                </div>
                <div className="sc-imp">
                  <div className="kp-g-top"><span>Impact of the issues</span></div>
                  <div className="sc-stack" role="img" aria-label={`High ${r.impH}, medium ${r.impM}, low ${r.impL}`}>
                    {r.impH > 0 && <div style={{ width: `${(r.impH / issuesTotal) * 100}%`, background: IMP_COLORS.High }} />}
                    {r.impM > 0 && <div style={{ width: `${(r.impM / issuesTotal) * 100}%`, background: IMP_COLORS.Medium }} />}
                    {r.impL > 0 && <div style={{ width: `${(r.impL / issuesTotal) * 100}%`, background: IMP_COLORS.Low }} />}
                  </div>
                  <div className="sc-imp-legend">
                    <span><i style={{ background: IMP_COLORS.High }} />High {r.impH}</span>
                    <span><i style={{ background: IMP_COLORS.Medium }} />Medium {r.impM}</span>
                    <span><i style={{ background: IMP_COLORS.Low }} />Low {r.impL}</span>
                  </div>
                </div>
                <div className="sc-top">Top issue <b>{r.topIssue}</b></div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
