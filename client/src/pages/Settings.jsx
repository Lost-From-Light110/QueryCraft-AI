import { Settings as SettingsIcon, Sun, Moon, ShieldCheck } from 'lucide-react';
import { useConnection } from '../context/ConnectionContext';
import { useTheme } from '../context/ThemeContext';

export default function Settings() {
  const { dbStatus } = useConnection();
  const { theme, setTheme } = useTheme();

  return (
    <div className="space-y-5">
      {/* Appearance */}
      <section className="rounded-xl qc-surface p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <div
            className="h-9 w-9 rounded-lg flex items-center justify-center"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent-text)',
              border: '1px solid var(--accent-border)',
            }}
          >
            {theme === 'dark' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </div>
          <div>
            <h2 className="text-sm font-semibold qc-text-primary">Appearance</h2>
            <p className="text-xs qc-text-muted mt-0.5">
              Choose your preferred workspace color theme.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 max-w-sm">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              theme === 'light'
                ? 'bg-emerald-500/10 text-emerald-700 border-emerald-500/35'
                : 'qc-btn-secondary'
            }`}
          >
            <Sun className="w-4 h-4" />
            Light Mode
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              theme === 'dark'
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/35'
                : 'qc-btn-secondary'
            }`}
          >
            <Moon className="w-4 h-4" />
            Dark Mode
          </button>
        </div>
      </section>

      {/* Runtime Security */}
      <section className="rounded-xl qc-surface p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <div
            className="h-9 w-9 rounded-lg flex items-center justify-center"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent-text)',
              border: '1px solid var(--accent-border)',
            }}
          >
            <SettingsIcon className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold qc-text-primary">
              Workspace &amp; Security Defaults
            </h2>
            <p className="text-xs qc-text-muted mt-0.5">
              Read-only query safety guardrails enforced by the backend.
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
          <div className="rounded-lg qc-inset p-4">
            <p className="text-[11px] uppercase tracking-wider qc-text-muted">
              Max Result Limit
            </p>
            <p className="qc-text-primary font-mono font-semibold mt-1">
              100 documents
            </p>
          </div>
          <div className="rounded-lg qc-inset p-4">
            <p className="text-[11px] uppercase tracking-wider qc-text-muted">
              Query Timeout
            </p>
            <p className="qc-text-primary font-mono font-semibold mt-1">
              5000 ms
            </p>
          </div>
          <div className="rounded-lg qc-inset p-4">
            <p className="text-[11px] uppercase tracking-wider qc-text-muted">
              Target DB Status
            </p>
            <p className="qc-text-primary font-mono font-semibold mt-1 truncate">
              {dbStatus?.targetDb?.connected
                ? dbStatus.targetDb.databaseName
                : 'Disconnected'}
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-lg qc-inset px-3.5 py-2.5 flex items-center gap-2 text-xs qc-text-secondary">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>
            Allowed operations: <code className="qc-text-primary">find</code>,{' '}
            <code className="qc-text-primary">countDocuments</code>,{' '}
            <code className="qc-text-primary">aggregate</code> (write &amp; JS operators blocked).
          </span>
        </div>
      </section>
    </div>
  );
}
