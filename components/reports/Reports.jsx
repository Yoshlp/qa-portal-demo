'use client';
import { useMemo, useState } from 'react';
import { useData } from '../../hooks/useData';
import { useAuth } from '../../hooks/useAuth';
import { localDateStr } from '../../lib/constants';
import { logActivity } from '../../lib/activity';
import SearchableDropdown from '../ui/SearchableDropdown';
import DatePicker from '../ui/DatePicker';
import Step from '../ui/Step';
import { Tile } from '../ui/KpiTile';
import { toast } from '../ui/Toast';

// ─────────────────────────────────────────────────────────────
// Reports: pick a report, pick a period, preview, download.
// Every report is a plain table so the CSV and the PDF always match
// what is shown in the preview.
// ─────────────────────────────────────────────────────────────

const pct  = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const avg  = (rows, k) => { const t = rows.filter(r => r[k] != null); return t.length ? t.reduce((s, r) => s + r[k], 0) / t.length : null; };
const mins = v => (v == null ? '—' : `${Math.round(v)} min`);
const hrs  = v => (v == null ? '—' : `${v.toFixed(1)} h`);

function d(offset = 0) { const x = new Date(); x.setDate(x.getDate() + offset); return x; }
function monday(of) { const m = new Date(of); m.setDate(m.getDate() + (m.getDay() === 0 ? -6 : 1 - m.getDay())); return m; }

const PERIODS = [
  { id: 'tw', label: 'This week',    range: () => [localDateStr(monday(d())), localDateStr(d())] },
  { id: 'lw', label: 'Last week',    range: () => { const m = monday(d(-7)); const f = new Date(m); f.setDate(f.getDate() + 4); return [localDateStr(m), localDateStr(f)]; } },
  { id: 'tm', label: 'This month',   range: () => { const n = d(); return [localDateStr(new Date(n.getFullYear(), n.getMonth(), 1)), localDateStr(n)]; } },
  { id: 'lm', label: 'Last month',   range: () => { const n = d(); return [localDateStr(new Date(n.getFullYear(), n.getMonth() - 1, 1)), localDateStr(new Date(n.getFullYear(), n.getMonth(), 0))]; } },
  { id: '30', label: 'Last 30 days', range: () => [localDateStr(d(-29)), localDateStr(d())] },
  { id: 'custom', label: 'Custom' },
];

function groupBy(rows, key) {
  const m = {};
  rows.forEach(r => { (m[r[key]] = m[r[key]] || []).push(r); });
  return m;
}

const ICONS = {
  team: <path d="M16 11a3 3 0 100-6 3 3 0 000 6zM8 11a3 3 0 100-6 3 3 0 000 6zM2 20c0-3 3-5 6-5s6 2 6 5M14 15.3c.6-.2 1.3-.3 2-.3 3 0 6 2 6 5" />,
  issues: <path d="M12 3l9.5 17h-19L12 3zM12 10v4M12 17h.01" />,
  clients: <path d="M4 20V6l8-3 8 3v14M9 20v-5h6v5M8 9h2M14 9h2M8 12h2M14 12h2" />,
  reviewers: <path d="M4 5h16v11H9l-5 4V5zM8 9h8M8 12h5" />,
  log: <path d="M6 3h9l4 4v14H6V3zM14 3v5h5M9 12h7M9 16h7" />,
};

const REPORTS = [
  {
    id: 'team',
    name: 'Team performance',
    who: 'For managers and team leaders',
    about: 'One row per analyst: how many cases were reviewed, the issue rate, high-impact issues, and the speed data from the case management system.',
    build(rows) {
      const g = groupBy(rows, 'analyst');
      const body = Object.entries(g).map(([name, r]) => {
        const issues = r.filter(x => x.accStatus === 'Issue Found').length;
        return [name, r.length, issues, `${pct(issues, r.length)}%`, r.filter(x => x.accImpact === 'High').length, mins(avg(r, 'handleMins')), hrs(avg(r, 'cycleHrs'))];
      }).sort((a, b) => parseInt(b[3]) - parseInt(a[3]));
      return { head: ['Analyst', 'Cases reviewed', 'With issues', 'Issue rate', 'High impact', 'Avg handling', 'Avg turnaround'], body, numeric: [1, 2, 3, 4, 5, 6] };
    },
  },
  {
    id: 'issues',
    name: 'Issue breakdown',
    who: 'For training and process fixes',
    about: 'Which types of mistakes happen most, how serious they are, and which analysts make them most often.',
    build(rows) {
      const issues = rows.filter(r => r.accStatus === 'Issue Found');
      const g = groupBy(issues, 'accIssueType');
      const body = Object.entries(g).map(([type, r]) => {
        const top = Object.entries(groupBy(r, 'analyst')).sort((a, b) => b[1].length - a[1].length)[0];
        return [type || 'Other', r.length, `${pct(r.length, issues.length)}%`, r.filter(x => x.accImpact === 'High').length, r.filter(x => x.accImpact === 'Medium').length, r.filter(x => x.accImpact === 'Low').length, top ? `${top[0]} (${top[1].length})` : '—'];
      }).sort((a, b) => b[1] - a[1]);
      return { head: ['Issue type', 'Count', 'Share', 'High', 'Medium', 'Low', 'Most frequent analyst'], body, numeric: [1, 2, 3, 4, 5] };
    },
  },
  {
    id: 'clients',
    name: 'Client quality',
    who: 'To share with a client',
    about: 'Reviews and issue rate for each client account. Choose one client to create a report you can send to them.',
    clientFilter: true,
    build(rows) {
      const g = groupBy(rows, 'client');
      const body = Object.entries(g).map(([name, r]) => {
        const issues = r.filter(x => x.accStatus === 'Issue Found');
        const top = Object.entries(groupBy(issues, 'accIssueType')).sort((a, b) => b[1].length - a[1].length)[0];
        return [name, r[0]?.tl || '—', r.length, issues.length, `${pct(issues.length, r.length)}%`, top ? top[0] : '—', hrs(avg(r, 'cycleHrs'))];
      }).sort((a, b) => b[2] - a[2]);
      return { head: ['Client', 'Team leader', 'Cases reviewed', 'With issues', 'Issue rate', 'Most common issue', 'Avg turnaround'], body, numeric: [2, 3, 4, 6] };
    },
  },
  {
    id: 'reviewers',
    name: 'Reviewer activity',
    who: 'For the QA lead',
    about: 'How much each reviewer logged, how many analysts they covered and how many issues they found.',
    build(rows) {
      const g = groupBy(rows, 'submittedBy');
      const body = Object.entries(g).map(([name, r]) => {
        const days = new Set(r.map(x => localDateStr(x.createdAt))).size;
        const issues = r.filter(x => x.accStatus === 'Issue Found').length;
        return [name, r.length, new Set(r.map(x => x.analyst)).size, days, (r.length / Math.max(days, 1)).toFixed(1), issues, `${pct(issues, r.length)}%`];
      }).sort((a, b) => b[1] - a[1]);
      return { head: ['Reviewer', 'Reviews logged', 'Analysts covered', 'Active days', 'Reviews per day', 'Issues found', 'Find rate'], body, numeric: [1, 2, 3, 4, 5, 6] };
    },
  },
  {
    id: 'log',
    name: 'Full review log',
    who: 'For audits or your own analysis',
    about: 'Every review in the period with all its details, one row per case. Best opened in Excel.',
    build(rows) {
      const body = [...rows].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).map(r => [
        r.dealId, r.date, r.analyst, r.client, r.tl, r.submissionType,
        r.accStatus === 'Issue Found' ? 'Issue found' : 'No issues', r.accIssueType || '', r.accImpact || '',
        r.handleMins ?? '', r.cycleHrs ?? '', r.submittedBy, r.accDesc || '',
      ]);
      return { head: ['Case', 'Work date', 'Analyst', 'Client', 'Team leader', 'Review type', 'Result', 'Issue type', 'Impact', 'Handling (min)', 'Turnaround (h)', 'Reviewer', 'Notes'], body, numeric: [9, 10], wide: true };
    },
  },
];

function toCsv(head, body) {
  const esc = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return [head, ...body].map(r => r.map(esc).join(',')).join('\n');
}

function download(name, content, type) {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

const fmtLong = s => { const [y, m, dd] = s.split('-').map(Number); return new Date(y, m - 1, dd).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); };

export default function Reports() {
  const { S } = useData();
  const { currentUser } = useAuth();
  const [reportId, setReportId] = useState('team');
  const [periodId, setPeriodId] = useState('lw');
  const [custom, setCustom]     = useState({ from: localDateStr(d(-13)), to: localDateStr(d()) });
  const [tl, setTl]             = useState('');
  const [client, setClient]     = useState('');
  const [busy, setBusy]         = useState(false);
  const [all, setAll]           = useState(false);

  const report = REPORTS.find(r => r.id === reportId);
  const [from, to] = periodId === 'custom' ? [custom.from, custom.to] : PERIODS.find(p => p.id === periodId).range();

  const rows = useMemo(() => S.deals.filter(x =>
    x.date >= from && x.date <= to && (!tl || x.tl === tl) && (!client || !report.clientFilter || x.client === client)
  ), [S.deals, from, to, tl, client, report]);

  const table = useMemo(() => report.build(rows), [report, rows]);
  const issues = rows.filter(r => r.accStatus === 'Issue Found').length;

  const title = report.id === 'clients' && client ? `${report.name}: ${client}` : report.name;
  const periodText = `${fmtLong(from)} to ${fmtLong(to)}`;
  const fileBase = `${report.id}-report_${from}_to_${to}`;

  function downloadCsv() {
    download(`${fileBase}.csv`, '﻿' + toCsv(table.head, table.body), 'text/csv;charset=utf-8');
    logActivity('info', `Downloaded ${report.name} (CSV)`, currentUser?.name);
    toast('CSV downloaded. It opens in Excel or Google Sheets.', 'ok');
  }

  async function downloadPdf() {
    setBusy(true);
    try {
      const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
      const doc = new jsPDF({ orientation: table.wide || table.head.length > 7 ? 'landscape' : 'portrait', unit: 'pt', format: 'letter' });
      const W = doc.internal.pageSize.getWidth();
      doc.setFillColor(29, 92, 79); doc.rect(0, 0, W, 6, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(17); doc.setTextColor(24, 33, 31);
      doc.text(title, 40, 46);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(94, 104, 102);
      doc.text(`${periodText}${tl ? `   Team leader: ${tl}` : ''}`, 40, 64);
      doc.text(`${rows.length} cases reviewed, ${issues} with issues (${pct(issues, rows.length)}%)`, 40, 78);
      autoTable(doc, {
        startY: 96,
        head: [table.head],
        body: table.body.length ? table.body : [[{ content: 'No reviews in this period.', colSpan: table.head.length }]],
        styles: { font: 'helvetica', fontSize: table.wide ? 7.5 : 9.5, cellPadding: 5, textColor: [24, 33, 31], lineColor: [232, 235, 233], lineWidth: 0.5 },
        headStyles: { fillColor: [243, 244, 241], textColor: [94, 104, 102], fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [250, 251, 250] },
        columnStyles: Object.fromEntries((table.numeric || []).map(i => [i, { halign: 'right' }])),
        margin: { left: 40, right: 40 },
        didDrawPage: () => {
          doc.setFontSize(8.5); doc.setTextColor(141, 150, 147);
          doc.text(`QA Portal demo report, generated ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}. Sample data.`, 40, doc.internal.pageSize.getHeight() - 22);
        },
      });
      doc.save(`${fileBase}.pdf`);
      logActivity('info', `Downloaded ${report.name} (PDF)`, currentUser?.name);
      toast('PDF downloaded.', 'ok');
    } catch (e) {
      toast('Could not create the PDF. Try the CSV instead.', 'err');
    }
    setBusy(false);
  }

  const PREVIEW = 8;
  const shownRows = all ? table.body : table.body.slice(0, PREVIEW);
  const rate = pct(issues, rows.length);
  const tone = r => (r <= 10 ? 'ok' : r <= 20 ? 'warn' : 'bad');
  const pick = id => { setReportId(id); setAll(false); };

  return (
    <div className="rep">
      <div className="card rep-card">
        <Step n={1} done title="Choose a report" sub="Each one is a table, so the download always matches the preview." />
        <div className="rep-picks" role="group" aria-label="Reports">
          {REPORTS.map(r => {
            const on = r.id === reportId;
            return (
              <button key={r.id} className={`opt-card rep-pick${on ? ' on' : ''}`} aria-pressed={on} onClick={() => pick(r.id)}>
                <span className="rep-ico"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[r.id]}</svg></span>
                <span className="opt-title">{r.name}</span>
                <span className="rep-who">{r.who}</span>
              </button>
            );
          })}
        </div>
        <p className="rep-about" key={report.id}>{report.about}</p>
      </div>

      <div className="card rep-card">
        <Step n={2} done title="Choose the period and who to include" />
        <label>Period</label>
        <div className="seg" role="group" aria-label="Period" style={{ flexWrap: 'wrap' }}>
          {PERIODS.map(p => <button key={p.id} className={periodId === p.id ? 'active' : ''} aria-pressed={periodId === p.id} onClick={() => { setPeriodId(p.id); setAll(false); }}>{p.label}</button>)}
        </div>
        {periodId === 'custom' && (
          <div className="rep-row">
            <div><label htmlFor="r-from" style={{ marginTop: 0 }}>From</label><DatePicker id="r-from" ariaLabel="From" value={custom.from} max={custom.to} onChange={v => setCustom(c => ({ ...c, from: v }))} /></div>
            <div><label htmlFor="r-to" style={{ marginTop: 0 }}>To</label><DatePicker id="r-to" ariaLabel="To" value={custom.to} min={custom.from} onChange={v => setCustom(c => ({ ...c, to: v }))} /></div>
          </div>
        )}
        <div className="rep-row">
          <div style={{ width: 220 }}>
            <label>Team leader</label>
            <SearchableDropdown options={S.teamLeaders.map(t => t.name)} value={tl} onChange={setTl} placeholder="All team leaders" allowBlank blankLabel="All team leaders" />
          </div>
          {report.clientFilter && (
            <div style={{ width: 240 }}>
              <label>Client</label>
              <SearchableDropdown options={S.clients.map(c => c.name)} value={client} onChange={setClient} placeholder="All clients" allowBlank blankLabel="All clients" />
            </div>
          )}
        </div>
      </div>

      <div className="card rep-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="rep-top">
          <Step n={3} done={rows.length > 0} title="Preview and download" sub={`${title} · ${periodText}`} />
          <div className="rep-dl">
            <button className="btn" onClick={downloadCsv} disabled={!rows.length}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
              Excel (CSV)
            </button>
            <button className="btn btn-primary" onClick={downloadPdf} disabled={!rows.length || busy}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
              {busy ? 'Creating PDF…' : 'PDF'}
            </button>
          </div>
        </div>
        <div className="rep-tiles">
          <Tile label="Cases reviewed" value={rows.length} />
          <Tile label="With issues" value={issues} />
          <Tile label="Issue rate" value={rate} unit="%" tone={rows.length ? tone(rate) : undefined} pct={rows.length ? rate : undefined} />
          <Tile label="Rows in report" value={table.body.length} />
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr>{table.head.map((h, i) => <th key={h} className={(table.numeric || []).includes(i) ? 'num' : ''}>{h}</th>)}</tr></thead>
            <tbody key={`${report.id}-${from}-${to}-${tl}-${client}`} className="rep-body">
              {shownRows.map((r, i) => (
                <tr key={i} style={{ '--d': `${Math.min(i, 12) * 25}ms` }}>{r.map((c, j) => {
                  const isRate = table.head[j] === 'Issue rate';
                  return (
                    <td key={j} className={(table.numeric || []).includes(j) ? 'num' : ''}
                      style={j === 0 ? { fontWeight: 500 } : (table.wide && j === r.length - 1) ? { maxWidth: 260, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: 'var(--muted)' } : undefined}>
                      {c === '' ? <span style={{ color: 'var(--text5)' }}>—</span> : isRate && Number.isFinite(parseInt(c)) ? <span className={`rep-chip ${tone(parseInt(c))}`}>{c}</span> : c}
                    </td>
                  );
                })}</tr>
              ))}
              {!table.body.length && <tr><td colSpan={table.head.length} className="empty">No reviews in this period. Choose a longer period or remove a filter.</td></tr>}
            </tbody>
          </table>
        </div>
        {table.body.length > PREVIEW && (
          <div className="rep-more">
            <span>{all ? `Showing all ${table.body.length} rows.` : `Showing the first ${PREVIEW} of ${table.body.length} rows. The download includes all of them.`}</span>
            <button className="btn btn-ghost" onClick={() => setAll(a => !a)}>{all ? 'Show fewer' : 'Show all rows'}</button>
          </div>
        )}
      </div>
    </div>
  );
}
