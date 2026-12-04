import { useState, useMemo } from 'react';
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
    return <span className="text-zinc-600 italic">null</span>;
  }
  if (typeof value === 'boolean') {
    return (
      <span className={value ? 'text-emerald-400' : 'text-zinc-400'}>
        {String(value)}
      </span>
    );
  }
  if (typeof value === 'object') {
    const str = JSON.stringify(value);
    return (
      <span className="text-zinc-400 font-mono text-[11px]">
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
    <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 overflow-hidden">
      {/* Top Metrics Header */}
      <div className="px-5 py-3.5 border-b border-zinc-800/80 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5 text-zinc-200 font-semibold">
            <Table2 className="w-4 h-4 text-indigo-400" />
            <span>Results</span>
          </div>

          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 font-medium">
            <CheckCircle2 className="w-3 h-3" />
            Success
          </span>

          <span className="text-zinc-400 font-mono">
            {execResult.returnedCount} / {execResult.totalCount} doc(s)
          </span>

          <span className="inline-flex items-center gap-1 text-zinc-400 font-mono">
            <Clock className="w-3.5 h-3.5 text-indigo-400" />
            {execResult.executionTimeMs} ms
          </span>
        </div>

        <div className="flex items-center gap-2">
          {generatedQuery && (
            <button
              type="button"
              onClick={handleCopyQuery}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs text-zinc-300 hover:text-zinc-100 bg-zinc-950 border border-zinc-800 transition-colors cursor-pointer"
            >
              {copiedQuery ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  Copied Query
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
        <div className="px-5 py-2.5 border-b border-zinc-800/60 bg-zinc-950/40 text-xs text-zinc-400">
          <span className="text-zinc-500 font-medium mr-1.5">Summary:</span>
          {explanation}
        </div>
      )}

      {/* Results Table */}
      <div className="relative overflow-x-auto">
        {loading && (
          <div className="absolute inset-0 bg-zinc-950/60 backdrop-blur-[1px] flex items-center justify-center z-10">
            <Loader2 className="w-5 h-5 animate-spin text-indigo-400" />
          </div>
        )}

        {documents.length === 0 ? (
          <div className="p-8 text-center text-sm text-zinc-500">
            No matching documents returned.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-950/70 text-zinc-400 border-b border-zinc-800/80">
              <tr>
                <th className="px-4 py-2.5 w-10 font-medium">#</th>
                {columns.map((col) => (
                  <th key={col} className="px-4 py-2.5 font-mono font-medium whitespace-nowrap">
                    {col}
                  </th>
                ))}
                <th className="px-4 py-2.5 text-right font-medium">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {documents.map((doc, idx) => {
                const rowIndex = (execResult.page - 1) * execResult.pageSize + idx + 1;
                const isExpanded = expandedRow === idx;
                return (
                  <>
                    <tr
                      key={doc._id || idx}
                      onClick={() => setExpandedRow(isExpanded ? null : idx)}
                      className="hover:bg-zinc-900/70 transition-colors cursor-pointer"
                    >
                      <td className="px-4 py-2.5 font-mono text-zinc-500">{rowIndex}</td>
                      {columns.map((col) => (
                        <td key={col} className="px-4 py-2.5 text-zinc-200 whitespace-nowrap">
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
                          className="inline-flex items-center gap-1 text-[11px] text-indigo-400 hover:text-indigo-300 cursor-pointer"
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
                      <tr key={`${doc._id || idx}-expanded`} className="bg-zinc-950/80">
                        <td colSpan={columns.length + 2} className="px-5 py-3">
                          <pre className="text-xs font-mono text-emerald-300 overflow-x-auto max-h-64">
                            {JSON.stringify(doc, null, 2)}
                          </pre>
                        </td>
                      </tr>
                    )}
                  </>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination Footer */}
      {execResult.totalCount > 0 && (
        <div className="px-5 py-3 border-t border-zinc-800/80 bg-zinc-950/40 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-400">
          <div className="flex items-center gap-2">
            <span>Rows per page:</span>
            <select
              value={execResult.pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 text-xs text-zinc-200 focus:outline-none focus:border-indigo-500"
            >
              {[10, 20, 50].map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono">
              Page {execResult.page} of {execResult.totalPages}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={execResult.page <= 1 || loading}
                onClick={() => onPageChange(execResult.page - 1)}
                className="p-1.5 rounded-md border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-zinc-300 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={execResult.page >= execResult.totalPages || loading}
                onClick={() => onPageChange(execResult.page + 1)}
                className="p-1.5 rounded-md border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-zinc-300 cursor-pointer disabled:cursor-not-allowed"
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
