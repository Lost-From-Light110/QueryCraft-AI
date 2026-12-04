import { Link } from 'react-router-dom';
import {
  Activity,
  Database,
  ShieldCheck,
  TerminalSquare,
  AlertCircle,
  CheckCircle2,
  Plug,
} from 'lucide-react';
import { useConnection } from '../context/ConnectionContext';

export default function Dashboard() {
  const { dbStatus, health, collections, loading, error, openConnectModal } =
    useConnection();
  const targetConnected = dbStatus?.targetDb?.connected;

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-zinc-100 tracking-tight">
              Welcome to QueryCraft AI
            </h2>
            <p className="text-sm text-zinc-400 mt-1">
              Natural-language to MongoDB query engine with strict read-only validation and schema-aware AI generation.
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
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300 flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
          <span>Backend unreachable: {error}</span>
        </div>
      )}

      {/* System & Connection Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Backend Health */}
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

        {/* Target Database */}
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

        {/* App Internal DB */}
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-zinc-500">
              App History DB
            </span>
            <ShieldCheck className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="mt-3">
            <span className="text-base font-semibold text-zinc-100">
              {dbStatus?.appDb?.connected
                ? 'Connected'
                : dbStatus?.appDb?.configured
                ? 'Connection Failed'
                : 'Not Configured'}
            </span>
          </div>
          <p className="text-xs text-zinc-500 mt-1.5">
            Configured via server <code className="text-zinc-300">MONGODB_URI</code>
          </p>
        </div>
      </div>
    </div>
  );
}
