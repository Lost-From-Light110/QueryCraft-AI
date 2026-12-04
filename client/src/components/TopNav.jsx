import { useLocation } from 'react-router-dom';
import { RefreshCw, User, CircleDot, Plug, Unplug, Menu } from 'lucide-react';
import { useConnection } from '../context/ConnectionContext';

const routeTitles = {
  '/': 'Dashboard',
  '/query': 'Query Editor',
  '/schema': 'Schema Explorer',
  '/history': 'Query History',
  '/settings': 'Settings',
};

export default function TopNav({ onOpenMenu }) {
  const { pathname } = useLocation();
  const { dbStatus, loading, refreshStatus, openConnectModal, disconnect } = useConnection();

  const pageTitle = routeTitles[pathname] || 'QueryCraft AI';
  const targetConnected = dbStatus?.targetDb?.connected;
  const targetDbName = dbStatus?.targetDb?.databaseName;

  return (
    <header className="h-16 shrink-0 border-b border-zinc-800/80 bg-zinc-950/80 backdrop-blur-sm px-4 sm:px-6 flex items-center justify-between gap-2">
      {/* Left: Hamburger (mobile) + Page Title */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open navigation menu"
          className="p-2 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 border border-zinc-800/80 md:hidden cursor-pointer shrink-0"
        >
          <Menu className="w-4 h-4" />
        </button>
        <h1 className="text-sm sm:text-base font-semibold text-zinc-100 tracking-tight truncate">
          {pageTitle}
        </h1>
      </div>

      {/* Right: Connection Status & Controls */}
      <div className="flex items-center gap-2 shrink-0">
        <div
          className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-medium border max-w-[140px] sm:max-w-none ${
            targetConnected
              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
              : 'bg-zinc-900 text-zinc-400 border-zinc-800'
          }`}
        >
          <CircleDot
            className={`w-3.5 h-3.5 shrink-0 ${
              targetConnected ? 'text-emerald-400' : 'text-zinc-500'
            }`}
          />
          <span className="truncate">
            {loading
              ? 'Checking...'
              : targetConnected
              ? targetDbName
              : 'No DB'}
          </span>
        </div>

        {targetConnected ? (
          <button
            onClick={disconnect}
            title="Disconnect target database"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium text-red-300 hover:text-red-200 bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 transition-colors cursor-pointer"
          >
            <Unplug className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Disconnect</span>
          </button>
        ) : (
          <button
            onClick={openConnectModal}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-500 transition-colors cursor-pointer"
          >
            <Plug className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Connect DB</span>
            <span className="sm:hidden">Connect</span>
          </button>
        )}

        <button
          onClick={refreshStatus}
          title="Refresh connection status"
          className="hidden sm:inline-flex p-2 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 border border-zinc-800/80 transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>

        <div className="hidden md:block h-6 w-px bg-zinc-800" />

        <div className="hidden md:flex items-center gap-2.5 pl-1">
          <div className="h-8 w-8 rounded-full bg-zinc-900 border border-zinc-700 flex items-center justify-center text-zinc-300">
            <User className="w-4 h-4" />
          </div>
          <div className="text-left">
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
