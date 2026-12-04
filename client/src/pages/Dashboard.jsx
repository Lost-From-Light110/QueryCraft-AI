import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  Database,
  Terminal,
  AlertCircle,
  Plug,
  BarChart3,
  Clock,
  ArrowRight,
  CornerDownLeft,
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
      {/* Header + Quick Query Composer */}
      <section className="rounded-xl qc-surface p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-semibold qc-text-primary tracking-tight">
              Natural Language MongoDB Engine
            </h2>
            <p className="text-sm qc-text-secondary mt-0.5">
              Inspect schemas, preview validated queries, and explore results safely.
            </p>
          </div>
          <Link
            to="/query"
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg qc-btn-primary text-xs font-medium transition-colors shrink-0"
          >
            <Terminal className="w-3.5 h-3.5" />
            Open Query Editor
          </Link>
        </div>

        <form onSubmit={handleQuickSubmit} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={quickPrompt}
            onChange={(e) => setQuickPrompt(e.target.value)}
            placeholder="Ask a question about your MongoDB collections..."
            className="flex-1 rounded-lg qc-input px-3.5 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={!quickPrompt.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg qc-btn-secondary disabled:opacity-40 text-xs font-medium transition-colors cursor-pointer"
          >
            <span>Draft Query</span>
            <CornerDownLeft className="w-3.5 h-3.5" />
          </button>
        </form>

        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {QUICK_EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => navigate('/query', { state: { initialPrompt: ex } })}
              className="px-2.5 py-1 rounded-md qc-inset hover:border-emerald-500/40 text-xs qc-text-secondary hover:qc-text-primary transition-colors cursor-pointer"
            >
              {ex}
            </button>
          ))}
        </div>
      </section>

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300 flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
          <span>Backend unreachable: {error}</span>
        </div>
      )}

      {/* Metrics Grid */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl qc-surface p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider qc-text-muted">
              API Server
            </span>
            <Activity className="w-4 h-4 qc-text-muted" />
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${
                health?.status === 'ok' ? 'bg-emerald-500' : 'bg-gray-400'
              }`}
            />
            <span className="text-lg font-semibold qc-text-primary tracking-tight">
              {loading ? 'Checking...' : health?.status === 'ok' ? 'Operational' : 'Offline'}
            </span>
          </div>
          <p className="text-xs qc-text-muted mt-1.5 font-mono tabular-nums">
            {health ? `uptime ${health.uptimeSeconds}s` : 'waiting for health check'}
          </p>
        </div>

        <div className="rounded-xl qc-surface p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider qc-text-muted">
              Target Database
            </span>
            <Database className="w-4 h-4 qc-text-muted" />
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <span className="text-lg font-semibold qc-text-primary tracking-tight truncate font-mono">
              {targetConnected ? dbStatus.targetDb.databaseName : 'Not Connected'}
            </span>
            {!targetConnected && (
              <button
                onClick={openConnectModal}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium qc-btn-primary transition-colors cursor-pointer shrink-0"
              >
                <Plug className="w-3 h-3" />
                Connect
              </button>
            )}
          </div>
          <p className="text-xs qc-text-muted mt-1.5">
            {targetConnected
              ? `${collections.length} collection(s) available`
              : 'Connect a MongoDB database to begin'}
          </p>
        </div>

        <div className="rounded-xl qc-surface p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider qc-text-muted">
              Session Activity
            </span>
            <BarChart3 className="w-4 h-4 qc-text-muted" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2.5">
            <span className="text-lg font-semibold qc-text-primary font-mono tabular-nums">
              {historyData.stats.totalQueries}
            </span>
            <span className="text-xs qc-text-secondary">queries</span>
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 font-mono tabular-nums ml-auto">
              {successRate}% ok
            </span>
          </div>
          <p className="text-xs qc-text-muted mt-1.5 flex items-center gap-1 font-mono tabular-nums">
            <Clock className="w-3 h-3" />
            avg {historyData.stats.avgExecutionTimeMs} ms
          </p>
        </div>
      </section>

      {/* Recent Queries */}
      <section className="rounded-xl qc-surface overflow-hidden">
        <div className="px-5 py-3.5 border-b qc-border flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider qc-text-secondary">
            Recent Queries
          </h3>
          <Link
            to="/history"
            className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
          >
            View all <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {historyData.items.length === 0 ? (
          <div className="p-8 text-center text-xs qc-text-muted">
            No queries executed in this session yet.
          </div>
        ) : (
          <div className="divide-y qc-border">
            {historyData.items.map((item) => (
              <div
                key={item._id}
                onClick={() => navigate('/query', { state: { reuseEntry: item } })}
                className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-gray-50 dark:hover:bg-white/[0.025] transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-sm qc-text-primary truncate">
                    {item.prompt || '(Structured query)'}
                  </p>
                  <p className="text-[11px] qc-text-muted mt-0.5 font-mono">
                    {item.collection || '-'} · {item.operation || '-'}
                  </p>
                </div>
                <span
                  className={`text-xs font-mono tabular-nums shrink-0 ${
                    item.status === 'success'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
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
      </section>
    </div>
  );
}
