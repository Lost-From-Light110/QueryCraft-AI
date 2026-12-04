import { useState, useMemo, Fragment } from 'react';
import {
  CheckCircle2,
  Clock,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  Table2,
  Loader2,
} from 'lucide-react';

function formatCellValue(value) {
  if (value === null || value === undefined) {
    return <span className="qc-text-muted italic">null</span>;
  }
  if (typeof value === 'boolean') {
    return (
      <span
        className={
          value
            ? 'text-emerald-600 dark:text-emerald-400 font-medium'
            : 'qc-text-muted'
        }
      >
        {String(value)}
      </span>
    );
  }
  if (typeof value === 'object') {
    const str = JSON.stringify(value);
    return (
      <span className="qc-text-secondary font-mono text-[11px]">
        {str.length > 48 ? `${str.slice(0, 48)}…` : str}
      </span>
    );
  }
  const str = String(value);
  return str.length > 60 ? `${str.slice(0, 60)}…` : str;
}

export default function ResultsDashboard({
  execResult,
  generatedQuery,
  explanation,
  loading,
  onPageChange,
  onPageSizeChange,
}) {
  const [expandedRow, setExpandedRow] = useState(null);
  const [copiedQuery, setCopiedQuery] = useState(false);

  const documents = execResult?.documents || [];

  const columns = useMemo(() => {
    const colSet = new Set();
    for (const doc of documents) {
      if (doc && typeof doc === 'object' && !Array.isArray(doc)) {
        for (const key of Object.keys(doc)) {
          colSet.add(key);
        }
      }
    }
    return Array.from(colSet);
  }, [documents]);

  if (!execResult) return null;

  async function handleCopyQuery() {
    if (!generatedQuery) return;
    await navigator.clipboard.writeText(JSON.stringify(generatedQuery, null, 2));
    setCopiedQuery(true);
    setTimeout(() => setCopiedQuery(false), 1800);
  }

  return (
    <div className="rounded-xl qc-surface overflow-hidden">
      {/* Top Metrics Header */}
      <div className="px-5 py-3.5 border-b qc-border flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5 qc-text-primary font-semibold">
            <Table2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Results</span>
          </div>

          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 font-medium">
            <CheckCircle2 className="w-3 h-3" />
            Success
          </span>

          <span className="qc-text-secondary font-mono tabular-nums">
            {execResult.returnedCount} / {execResult.totalCount} doc(s)
          </span>

          <span className="inline-flex items-center gap-1 qc-text-secondary font-mono tabular-nums">
            <Clock className="w-3.5 h-3.5 qc-text-muted" />
            {execResult.executionTimeMs} ms
          </span>
        </div>

        <div className="flex items-center gap-2">
          {generatedQuery && (
            <button
              type="button"
              onClick={handleCopyQuery}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs qc-btn-secondary transition-colors cursor-pointer"
            >
              {copiedQuery ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Query
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {explanation && (
        <div
          className="px-5 py-2.5 border-b qc-border text-xs qc-text-secondary"
          style={{ backgroundColor: 'var(--bg-inset)' }}
        >
          <span className="font-medium qc-text-primary mr-1.5">Summary:</span>
          {explanation}
        </div>
      )}

      {/* Results Table */}
      <div className="relative overflow-x-auto">
        {loading && (
          <div className="absolute inset-0 bg-black/20 dark:bg-black/50 backdrop-blur-[1px] flex items-center justify-center z-10">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-500" />
          </div>
        )}

        {documents.length === 0 ? (
          <div className="p-8 text-center text-sm qc-text-muted">
            No matching documents returned.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead
              className="qc-text-muted border-b qc-border"
              style={{ backgroundColor: 'var(--bg-inset)' }}
            >
              <tr>
                <th className="px-4 py-2.5 w-10 font-medium">#</th>
                {columns.map((col) => (
                  <th
                    key={col}
                    className="px-4 py-2.5 font-mono font-medium whitespace-nowrap"
                  >
                    {col}
                  </th>
                ))}
                <th className="px-4 py-2.5 text-right font-medium">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y qc-border">
              {documents.map((doc, idx) => {
                const rowIndex = (execResult.page - 1) * execResult.pageSize + idx + 1;
                const isExpanded = expandedRow === idx;
                return (
                  <Fragment key={doc._id || idx}>
                    <tr
                      onClick={() => setExpandedRow(isExpanded ? null : idx)}
                      className="hover:bg-gray-50 dark:hover:bg-white/[0.025] transition-colors cursor-pointer"
                    >
                      <td className="px-4 py-2.5 font-mono tabular-nums qc-text-muted">
                        {rowIndex}
                      </td>
                      {columns.map((col) => (
                        <td
                          key={col}
                          className="px-4 py-2.5 qc-text-primary whitespace-nowrap"
                        >
                          {formatCellValue(doc?.[col])}
                        </td>
                      ))}
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpandedRow(isExpanded ? null : idx);
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                        >
                          {isExpanded ? (
                            <>
                              Hide <ChevronUp className="w-3.5 h-3.5" />
                            </>
                          ) : (
                            <>
                              JSON <ChevronDown className="w-3.5 h-3.5" />
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr style={{ backgroundColor: 'var(--bg-code)' }}>
                        <td colSpan={columns.length + 2} className="px-5 py-3">
                          <pre className="text-xs font-mono overflow-x-auto max-h-64" style={{ color: 'var(--code-text)' }}>
                            {JSON.stringify(doc, null, 2)}
                          </pre>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination Footer */}
      {execResult.totalCount > 0 && (
        <div
          className="px-5 py-3 border-t qc-border flex flex-wrap items-center justify-between gap-3 text-xs qc-text-secondary"
          style={{ backgroundColor: 'var(--bg-inset)' }}
        >
          <div className="flex items-center gap-2">
            <span>Rows per page:</span>
            <select
              value={execResult.pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="rounded-md qc-input px-2 py-1 text-xs"
            >
              {[10, 20, 50].map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono tabular-nums">
              Page {execResult.page} of {execResult.totalPages}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={execResult.page <= 1 || loading}
                onClick={() => onPageChange(execResult.page - 1)}
                className="p-1.5 rounded-md qc-btn-secondary disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={execResult.page >= execResult.totalPages || loading}
                onClick={() => onPageChange(execResult.page + 1)}
                className="p-1.5 rounded-md qc-btn-secondary disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
