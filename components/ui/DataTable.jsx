'use client';
import { useState } from 'react';

function Pager({ total, page, pageSize, onChange }) {
  const totalPages = Math.ceil(total / pageSize);
  if (totalPages <= 1) return null;

  const pages = [];
  const delta = 2;
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || (i >= page - delta && i <= page + delta)) {
      pages.push(i);
    } else if (pages[pages.length - 1] !== '...') {
      pages.push('...');
    }
  }

  return (
    <div className="pager">
      <button disabled={page === 1} onClick={() => onChange(page - 1)}>‹</button>
      {pages.map((p, i) =>
        p === '...'
          ? <span key={`e-${i}`}>…</span>
          : <button key={`p-${p}`} className={p === page ? 'active' : ''} onClick={() => onChange(p)}>{p}</button>
      )}
      <button disabled={page === totalPages} onClick={() => onChange(page + 1)}>›</button>
      <span>{total} rows</span>
    </div>
  );
}

export default function DataTable({
  columns,
  rows,
  defaultSort,
  pageSize: initPageSize = 50,
  selectable = false,
  canSelect,
  onDelete,
  onMove,
  emptyText = 'No records found.',
}) {
  const [sort, setSort]           = useState(defaultSort || { col: null, dir: 'asc' });
  const [page, setPage]           = useState(1);
  const [pageSz, setPageSz]       = useState(initPageSize);
  const [selected, setSelected]   = useState({});
  const [hiddenCols, setHiddenCols] = useState({});
  const [colPanelOpen, setColPanelOpen] = useState(false);

  function toggleSort(col) {
    setSort(s => s.col === col
      ? { col, dir: s.dir === 'asc' ? 'desc' : 'asc' }
      : { col, dir: 'asc' }
    );
    setPage(1);
  }

  const sorted = [...rows].sort((a, b) => {
    if (!sort.col) return 0;
    const av = a[sort.col] ?? '';
    const bv = b[sort.col] ?? '';
    const cmp = String(av).localeCompare(String(bv), undefined, { numeric: true });
    return sort.dir === 'asc' ? cmp : -cmp;
  });

  const totalPages = Math.ceil(sorted.length / pageSz);
  const paged = pageSz === 9999 ? sorted : sorted.slice((page - 1) * pageSz, page * pageSz);

  const visibleCols = columns.filter((_, i) => !hiddenCols[i]);
  const toggleableCols = columns.filter(c => c.toggleable !== false);

  const selectableRows = canSelect ? paged.filter(r => canSelect(r)) : paged;
  const allSelected = selectableRows.length > 0 && selectableRows.every(r => selected[r.id]);
  function toggleAll(checked) {
    const next = { ...selected };
    selectableRows.forEach(r => { if (checked) next[r.id] = true; else delete next[r.id]; });
    setSelected(next);
  }
  function toggleRow(id, checked) {
    setSelected(s => { const n = { ...s }; if (checked) n[id] = true; else delete n[id]; return n; });
  }

  const selCount = Object.keys(selected).length;

  return (
    <div>
      {/* Bulk action bar */}
      {selectable && selCount > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 0', marginBottom: 8, borderBottom: '1px solid var(--border3)' }}>
          <span style={{ fontSize: 13, color: 'var(--text3)' }}>{selCount} selected</span>
          {onMove && (
            <button className="btn btn-sm" onClick={() => onMove(Object.keys(selected), () => setSelected({}))}>
              Move to date
            </button>
          )}
          <button className="btn btn-sm btn-danger" onClick={() => onDelete && onDelete(Object.keys(selected), () => setSelected({}))}>
            Delete selected
          </button>
          <button className="btn btn-sm" onClick={() => setSelected({})}>Clear</button>
        </div>
      )}

      {/* Table controls */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8, marginBottom: 8 }}>
        {toggleableCols.length > 0 && (
          <div className="col-toggle-wrap">
            <button className="btn btn-sm" onClick={() => setColPanelOpen(o => !o)}>
              Columns ▾
            </button>
            {colPanelOpen && (
              <div className="col-toggle-panel open">
                {columns.map((c, i) => c.toggleable === false ? null : (
                  <label key={i}>
                    <input
                      type="checkbox"
                      checked={!hiddenCols[i]}
                      onChange={e => setHiddenCols(h => ({ ...h, [i]: !e.target.checked }))}
                    />
                    {c.label}
                  </label>
                ))}
              </div>
            )}
          </div>
        )}
        <select
          style={{ fontSize: 12, padding: '4px 6px', width: 'auto' }}
          value={pageSz}
          onChange={e => { setPageSz(Number(e.target.value)); setPage(1); }}
        >
          <option value={25}>25 rows</option>
          <option value={50}>50 rows</option>
          <option value={100}>100 rows</option>
          <option value={9999}>All</option>
        </select>
      </div>

      {/* Table */}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {selectable && (
                <th style={{ width: 32 }}>
                  <input type="checkbox" checked={allSelected} onChange={e => toggleAll(e.target.checked)} />
                </th>
              )}
              {visibleCols.map((c, i) => (
                <th
                  key={i}
                  className={c.sortable !== false ? `sortable sort-${sort.col === c.key ? sort.dir : 'none'}` : ''}
                  onClick={() => c.sortable !== false && c.key && toggleSort(c.key)}
                >
                  {c.label}
                  {c.sortable !== false && c.key && <span className="si" />}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {paged.length === 0 ? (
              <tr><td colSpan={visibleCols.length + (selectable ? 1 : 0)} className="empty">{emptyText}</td></tr>
            ) : paged.map(row => (
              <tr key={row.id}>
                {selectable && (
                  <td>
                    {(!canSelect || canSelect(row)) && (
                      <input
                        type="checkbox"
                        checked={!!selected[row.id]}
                        onChange={e => toggleRow(row.id, e.target.checked)}
                      />
                    )}
                  </td>
                )}
                {visibleCols.map((c, i) => (
                  <td key={i}>{c.render ? c.render(row) : row[c.key]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pager total={sorted.length} page={page} pageSize={pageSz} onChange={setPage} />
    </div>
  );
}
