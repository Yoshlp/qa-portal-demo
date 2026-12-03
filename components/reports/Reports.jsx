'use client';
import { useMemo, useState } from 'react';
import { useData } from '../../hooks/useData';
import { useAuth } from '../../hooks/useAuth';
import { localDateStr } from '../../lib/constants';
import { logActivity } from '../../lib/activity';
import SearchableDropdown from '../ui/SearchableDropdown';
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

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '280px minmax(0,1fr)', gap: 20, alignItems: 'start' }} className="rep-grid">
      {/* Report picker */}
      <nav aria-label="Reports" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 2 }}>Choose a report</div>
        {REPORTS.map(r => {
          const on = r.id === reportId;
          return (
            <button key={r.id} onClick={() => setReportId(r.id)} aria-pressed={on}
              style={{ textAlign: 'left', padding: '12px 14px', borderRadius: 10, cursor: 'pointer', fontFamily: 'inherit',
                border: `1px solid ${on ? 'var(--accent)' : 'var(--line)'}`, background: on ? 'var(--accent-soft)' : 'var(--surface)', color: 'var(--ink)' }}>
              <div style={{ fontWeight: 600, fontSize: 14.5, color: on ? 'var(--accent-ink)' : 'var(--ink)' }}>{r.name}</div>
              <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 2 }}>{r.who}</div>
            </button>
          );
        })}
      </nav>

      <div>
        {/* Settings */}
        <div className="card">
          <div className="card-title" style={{ marginBottom: 4 }}>{report.name}</div>
          <p style={{ fontSize: 14, color: 'var(--muted)', lineHeight: 1.55, maxWidth: '70ch', marginBottom: 16 }}>{report.about}</p>

          <label>Period</label>
          <div className="seg" role="group" aria-label="Period" style={{ flexWrap: 'wrap' }}>
            {PERIODS.map(p => <button key={p.id} className={periodId === p.id ? 'active' : ''} aria-pressed={periodId === p.id} onClick={() => setPeriodId(p.id)}>{p.label}</button>)}
          </div>
          {periodId === 'custom' && (
            <div style={{ display: 'flex', gap: 12, marginTop: 10, flexWrap: 'wrap' }}>
              <div><label htmlFor="r-from" style={{ marginTop: 0 }}>From</label><input id="r-from" type="date" value={custom.from} max={custom.to} onChange={e => setCustom(c => ({ ...c, from: e.target.value }))} style={{ width: 170 }} /></div>
              <div><label htmlFor="r-to" style={{ marginTop: 0 }}>To</label><input id="r-to" type="date" value={custom.to} min={custom.from} onChange={e => setCustom(c => ({ ...c, to: e.target.value }))} style={{ width: 170 }} /></div>
            </div>
          )}

          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ width: 220, marginTop: 4 }}>
              <label>Team leader</label>
              <SearchableDropdown options={S.teamLeaders.map(t => t.name)} value={tl} onChange={setTl} placeholder="All team leaders" allowBlank blankLabel="All team leaders" />
            </div>
            {report.clientFilter && (
              <div style={{ width: 240, marginTop: 4 }}>
                <label>Client</label>
                <SearchableDropdown options={S.clients.map(c => c.name)} value={client} onChange={setClient} placeholder="All clients" allowBlank blankLabel="All clients" />
              </div>
            )}
          </div>
        </div>

        {/* Preview */}
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '16px 20px', flexWrap: 'wrap', borderBottom: '1px solid var(--line-2)' }}>
            <div style={{ flex: 1, minWidth: 220 }}>
              <div style={{ fontWeight: 600, fontSize: 15 }}>Preview</div>
              <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 2 }}>
                {periodText}. {rows.length} cases reviewed, {pct(issues, rows.length)}% with issues.
              </div>
            </div>
            <button className="btn" onClick={downloadCsv} disabled={!rows.length}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
              Excel (CSV)
            </button>
            <button className="btn btn-primary" onClick={downloadPdf} disabled={!rows.length || busy}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
              {busy ? 'Creating PDF…' : 'PDF'}
            </button>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr>{table.head.map((h, i) => <th key={h} className={(table.numeric || []).includes(i) ? 'num' : ''}>{h}</th>)}</tr></thead>
              <tbody>
                {table.body.slice(0, PREVIEW).map((r, i) => (
                  <tr key={i}>{r.map((c, j) => (
                    <td key={j} className={(table.numeric || []).includes(j) ? 'num' : ''}
                      style={j === 0 ? { fontWeight: 500 } : (table.wide && j === r.length - 1) ? { maxWidth: 260, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: 'var(--muted)' } : undefined}>
                      {c === '' ? <span style={{ color: 'var(--text5)' }}>—</span> : c}
                    </td>
                  ))}</tr>
                ))}
                {!table.body.length && <tr><td colSpan={table.head.length} className="empty">No reviews in this period. Choose a longer period or remove a filter.</td></tr>}
              </tbody>
            </table>
          </div>
          {table.body.length > PREVIEW && (
            <div style={{ padding: '12px 20px', fontSize: 13, color: 'var(--muted)', borderTop: '1px solid var(--line-2)' }}>
              Showing the first {PREVIEW} of {table.body.length} rows. The download includes all of them.
            </div>
          )}
        </div>
      </div>
      <style>{`@media (max-width: 1000px){ .rep-grid{ grid-template-columns: 1fr !important; } }`}</style>
    </div>
  );
}
