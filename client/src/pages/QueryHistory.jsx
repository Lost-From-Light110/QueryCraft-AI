import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  History,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { fetchQueryHistory } from '../services/api';

export default function QueryHistory() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [stats, setStats] = useState({ totalQueries: 0, successCount: 0, avgExecutionTimeMs: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [expandedId, setExpandedId] = useState(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchQueryHistory(50);
      setItems(res?.data?.items || []);
      if (res?.data?.stats) {
        setStats(res.data.stats);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  function handleReuse(entry) {
    navigate('/query', { state: { reuseEntry: entry } });
  }

  return (
    <div className="space-y-5">
      {/* Header & Stats */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center">
            <History className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-zinc-100">Query History</h2>
            <p className="text-xs text-zinc-400">
              {stats.totalQueries} total · {stats.successCount} succeeded · avg{' '}
              {stats.avgExecutionTimeMs} ms
            </p>
          </div>
        </div>

        <button
          onClick={loadHistory}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-300 hover:text-zinc-100 bg-zinc-900 border border-zinc-800 transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {loading && items.length === 0 ? (
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-10 flex items-center justify-center gap-2 text-sm text-zinc-400">
          <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
          Loading query history...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-10 text-center">
          <p className="text-sm text-zinc-400">
            No queries executed yet. Run a query in the Query Editor to see it recorded here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const isExpanded = expandedId === item._id;
            const isSuccess = item.status === 'success';
            return (
              <div
                key={item._id}
                className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 overflow-hidden"
              >
                <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-medium ${
                          isSuccess
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
                            : 'bg-red-500/10 text-red-400 border-red-500/25'
                        }`}
                      >
                        {isSuccess ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <XCircle className="w-3 h-3" />
                        )}
                        {item.status}
                      </span>

                      {item.collection && (
                        <span className="font-mono text-zinc-300 bg-zinc-950 border border-zinc-800 px-2 py-0.5 rounded">
                          {item.collection}
                        </span>
                      )}

                      {item.operation && (
                        <span className="font-mono text-indigo-300 bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 rounded">
                          {item.operation}
                        </span>
                      )}

                      {typeof item.executionTimeMs === 'number' && (
                        <span className="inline-flex items-center gap-1 text-zinc-400 font-mono">
                          <Clock className="w-3 h-3" />
                          {item.executionTimeMs} ms
                        </span>
                      )}

                      <span className="text-zinc-500">
                        {new Date(item.createdAt).toLocaleString()}
                      </span>
                    </div>

                    <p className="text-sm text-zinc-100 truncate">
                      {item.prompt || '(Direct structured query)'}
                    </p>

                    {item.errorMessage && (
                      <p className="text-xs text-red-400">{item.errorMessage}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.generatedQuery && (
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : item._id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-zinc-300 hover:text-zinc-100 bg-zinc-950 border border-zinc-800 cursor-pointer"
                      >
                        {isExpanded ? (
                          <>
                            Hide <ChevronUp className="w-3.5 h-3.5" />
                          </>
                        ) : (
                          <>
                            Query <ChevronDown className="w-3.5 h-3.5" />
                          </>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleReuse(item)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white transition-colors cursor-pointer"
                    >
                      Reuse
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {isExpanded && item.generatedQuery && (
                  <div className="px-4 pb-4 pt-1 border-t border-zinc-800/60 bg-zinc-950/50">
                    <pre className="text-xs font-mono text-emerald-300 overflow-x-auto max-h-60 pt-2">
                      {JSON.stringify(item.generatedQuery, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
