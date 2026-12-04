import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  Database,
  ShieldCheck,
  TerminalSquare,
  AlertCircle,
  CheckCircle2,
  Plug,
  Sparkles,
  BarChart3,
  Clock,
  ArrowRight,
} from 'lucide-react';
import { useConnection } from '../context/ConnectionContext';
import { fetchQueryHistory } from '../services/api';

const QUICK_EXAMPLES = [
  'Find all users older than 25.',
  'Show the five most recent orders.',
  'Count the number of users in each city.',
  'Show the average order value.',
];

export default function Dashboard() {
  const navigate = useNavigate();
  const { dbStatus, health, collections, loading, error, openConnectModal } =
    useConnection();
  const targetConnected = dbStatus?.targetDb?.connected;

  const [quickPrompt, setQuickPrompt] = useState('');
  const [historyData, setHistoryData] = useState({
    items: [],
    stats: { totalQueries: 0, successCount: 0, avgExecutionTimeMs: 0 },
  });

  useEffect(() => {
    fetchQueryHistory(5)
      .then((res) => {
        if (res?.data) setHistoryData(res.data);
      })
      .catch(() => {});
  }, []);

  function handleQuickSubmit(e) {
    e.preventDefault();
    if (!quickPrompt.trim()) return;
    navigate('/query', { state: { initialPrompt: quickPrompt.trim() } });
  }

  const successRate =
    historyData.stats.totalQueries > 0
      ? Math.round((historyData.stats.successCount / historyData.stats.totalQueries) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Welcome & Quick NL Input */}
      <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-zinc-100 tracking-tight">
              Welcome to QueryCraft AI
            </h2>
            <p className="text-sm text-zinc-400 mt-1">
              Ask questions in plain English—inspect schemas, preview validated MongoDB queries, and explore results safely.
            </p>
          </div>
          <Link
            to="/query"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors shrink-0"
          >
            <TerminalSquare className="w-4 h-4" />
            Open Query Editor
          </Link>
        </div>

        <form onSubmit={handleQuickSubmit} className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <input
            type="text"
            value={quickPrompt}
            onChange={(e) => setQuickPrompt(e.target.value)}
            placeholder="Ask a question about your MongoDB data..."
            className="flex-1 rounded-lg border border-zinc-800 bg-zinc-950/80 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            disabled={!quickPrompt.trim()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-zinc-100 text-sm font-medium transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-indigo-400" />
            Try in Editor
          </button>
        </form>

        <div className="flex flex-wrap gap-1.5">
          {QUICK_EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => navigate('/query', { state: { initialPrompt: ex } })}
              className="px-2.5 py-1 rounded-md border border-zinc-800 bg-zinc-950/60 hover:bg-zinc-800/70 text-xs text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
            >
              {ex}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300 flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
          <span>Backend unreachable: {error}</span>
        </div>
      )}

      {/* System & Connection Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-zinc-500">
              API Server
            </span>
            <Activity className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="mt-3 flex items-center gap-2">
            <CheckCircle2
              className={`w-4 h-4 ${
                health?.status === 'ok' ? 'text-emerald-400' : 'text-zinc-500'
              }`}
            />
            <span className="text-base font-semibold text-zinc-100">
              {loading ? 'Checking...' : health?.status === 'ok' ? 'Online' : 'Offline'}
            </span>
          </div>
          <p className="text-xs text-zinc-500 mt-1.5">
            {health ? `Uptime: ${health.uptimeSeconds}s` : 'Waiting for health check'}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-zinc-500">
              Target Database
            </span>
            <Database className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="text-base font-semibold text-zinc-100 truncate">
              {targetConnected ? dbStatus.targetDb.databaseName : 'Not Connected'}
            </span>
            {!targetConnected && (
              <button
                onClick={openConnectModal}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white transition-colors cursor-pointer shrink-0"
              >
                <Plug className="w-3 h-3" />
                Connect
              </button>
            )}
          </div>
          <p className="text-xs text-zinc-500 mt-1.5">
            {targetConnected
              ? `${collections.length} collection(s) discovered`
              : 'Connect a MongoDB database to inspect schemas'}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-zinc-500">
              Query Statistics
            </span>
            <BarChart3 className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="mt-3 flex items-baseline gap-3">
            <span className="text-base font-semibold text-zinc-100 font-mono">
              {historyData.stats.totalQueries} Queries
            </span>
            <span className="text-xs text-emerald-400 font-mono">
              {successRate}% success
            </span>
          </div>
          <p className="text-xs text-zinc-500 mt-1.5 flex items-center gap-1">
            <Clock className="w-3 h-3" />
            Avg execution: {historyData.stats.avgExecutionTimeMs} ms
          </p>
        </div>
      </div>

      {/* Recent Queries */}
      <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-800/80 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-indigo-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Recent Queries
            </h3>
          </div>
          <Link
            to="/history"
            className="inline-flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300"
          >
            View all <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {historyData.items.length === 0 ? (
          <div className="p-6 text-center text-xs text-zinc-500">
            No recent queries recorded yet.
          </div>
        ) : (
          <div className="divide-y divide-zinc-800/60">
            {historyData.items.map((item) => (
              <div
                key={item._id}
                onClick={() => navigate('/query', { state: { reuseEntry: item } })}
                className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-zinc-900/70 transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-sm text-zinc-200 truncate">
                    {item.prompt || '(Structured query)'}
                  </p>
                  <p className="text-[11px] text-zinc-500 mt-0.5 font-mono">
                    {item.collection || '-'} · {item.operation || '-'}
                  </p>
                </div>
                <span
                  className={`text-xs font-mono shrink-0 ${
                    item.status === 'success' ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {typeof item.executionTimeMs === 'number'
                    ? `${item.executionTimeMs} ms`
                    : item.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
