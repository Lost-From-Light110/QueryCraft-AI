import { useLocation } from 'react-router-dom';
import { RefreshCw, Plug, Unplug, Menu, Sun, Moon } from 'lucide-react';
import { useConnection } from '../context/ConnectionContext';
import { useTheme } from '../context/ThemeContext';

const routeTitles = {
  '/': 'Overview',
  '/query': 'Query Editor',
  '/schema': 'Schema Explorer',
  '/history': 'Query History',
  '/settings': 'Settings',
};

export default function TopNav({ onOpenMenu }) {
  const { pathname } = useLocation();
  const { dbStatus, loading, refreshStatus, openConnectModal, disconnect } = useConnection();
  const { theme, toggleTheme } = useTheme();

  const pageTitle = routeTitles[pathname] || 'QueryCraft';
  const targetConnected = dbStatus?.targetDb?.connected;
  const targetDbName = dbStatus?.targetDb?.databaseName;

  return (
    <header
      className="h-14 shrink-0 border-b qc-border px-4 sm:px-6 flex items-center justify-between gap-2 sticky top-0 z-20"
      style={{ backgroundColor: 'var(--bg-surface)' }}
    >
      {/* Left: Mobile Menu + Page Title */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open navigation menu"
          className="p-1.5 rounded-lg qc-btn-secondary md:hidden cursor-pointer shrink-0"
        >
          <Menu className="w-4 h-4" />
        </button>
        <h1 className="text-sm sm:text-[15px] font-semibold qc-text-primary tracking-tight truncate">
          {pageTitle}
        </h1>
      </div>

      {/* Right: Connection Status, Connect/Disconnect, Theme Toggle */}
      <div className="flex items-center gap-2 shrink-0">
        <div
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border max-w-[130px] sm:max-w-none ${
            targetConnected
              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25'
              : 'qc-inset qc-text-secondary'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full shrink-0 ${
              targetConnected ? 'bg-emerald-500' : 'bg-gray-400 dark:bg-gray-600'
            }`}
          />
          <span className="truncate font-mono text-[11px]">
            {loading
              ? 'checking...'
              : targetConnected
              ? targetDbName
              : 'disconnected'}
          </span>
        </div>

        {targetConnected ? (
          <button
            onClick={disconnect}
            title="Disconnect target database"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-red-600 dark:text-red-400 bg-red-500/10 hover:bg-red-500/15 border border-red-500/20 transition-colors cursor-pointer"
          >
            <Unplug className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Disconnect</span>
          </button>
        ) : (
          <button
            onClick={openConnectModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium qc-btn-primary transition-colors cursor-pointer"
          >
            <Plug className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Connect DB</span>
            <span className="sm:hidden">Connect</span>
          </button>
        )}

        <button
          onClick={refreshStatus}
          title="Refresh connection status"
          className="hidden sm:inline-flex p-1.5 rounded-lg qc-btn-secondary transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>

        <button
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-label="Toggle color theme"
          className="p-1.5 rounded-lg qc-btn-secondary transition-colors cursor-pointer"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4 text-slate-600" />
          )}
        </button>
      </div>
    </header>
  );
}
