import { useLocation } from 'react-router-dom';
import { RefreshCw, User, CircleDot, Plug, Unplug } from 'lucide-react';
import { useConnection } from '../context/ConnectionContext';

const routeTitles = {
  '/': 'Dashboard',
  '/query': 'Query Editor',
  '/schema': 'Schema Explorer',
  '/history': 'Query History',
  '/settings': 'Settings',
};

export default function TopNav() {
  const { pathname } = useLocation();
  const { dbStatus, loading, refreshStatus, openConnectModal, disconnect } = useConnection();

  const pageTitle = routeTitles[pathname] || 'QueryCraft AI';
  const targetConnected = dbStatus?.targetDb?.connected;
  const targetDbName = dbStatus?.targetDb?.databaseName;

  return (
    <header className="h-16 shrink-0 border-b border-zinc-800/80 bg-zinc-950/80 backdrop-blur-sm px-6 flex items-center justify-between">
      {/* Left: Page Title */}
      <div className="flex items-center gap-3">
        <h1 className="text-base font-semibold text-zinc-100 tracking-tight">
          {pageTitle}
        </h1>
      </div>

      {/* Right: Connection Status & Controls */}
      <div className="flex items-center gap-2.5">
        <div
          className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border ${
            targetConnected
              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
              : 'bg-zinc-900 text-zinc-400 border-zinc-800'
          }`}
        >
          <CircleDot
            className={`w-3.5 h-3.5 ${
              targetConnected ? 'text-emerald-400' : 'text-zinc-500'
            }`}
          />
          <span>
            {loading
              ? 'Checking DB...'
              : targetConnected
              ? `Connected: ${targetDbName}`
              : 'No Target DB'}
          </span>
        </div>

        {targetConnected ? (
          <button
            onClick={disconnect}
            title="Disconnect target database"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-red-300 hover:text-red-200 bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 transition-colors cursor-pointer"
          >
            <Unplug className="w-3.5 h-3.5" />
            Disconnect
          </button>
        ) : (
          <button
            onClick={openConnectModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-500 transition-colors cursor-pointer"
          >
            <Plug className="w-3.5 h-3.5" />
            Connect DB
          </button>
        )}

        <button
          onClick={refreshStatus}
          title="Refresh connection status"
          className="p-2 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 border border-zinc-800/80 transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>

        <div className="h-6 w-px bg-zinc-800" />

        <div className="flex items-center gap-2.5 pl-1">
          <div className="h-8 w-8 rounded-full bg-zinc-900 border border-zinc-700 flex items-center justify-center text-zinc-300">
            <User className="w-4 h-4" />
          </div>
          <div className="hidden sm:block text-left">
            <p className="text-xs font-medium text-zinc-200 leading-none">
              Developer
            </p>
            <p className="text-[11px] text-zinc-500 mt-0.5 leading-none">
              Local Session
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}
