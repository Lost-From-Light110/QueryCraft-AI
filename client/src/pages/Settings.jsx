import { Settings as SettingsIcon } from 'lucide-react';
import { useConnection } from '../context/ConnectionContext';

export default function Settings() {
  const { dbStatus } = useConnection();

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-6">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center">
            <SettingsIcon className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-zinc-100">
              Workspace &amp; Security Settings
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Runtime safety defaults enforced by the backend.
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-4">
            <p className="text-xs text-zinc-500">Maximum Result Limit</p>
            <p className="text-zinc-100 font-mono mt-1">100 documents</p>
          </div>
          <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-4">
            <p className="text-xs text-zinc-500">Target DB Status</p>
            <p className="text-zinc-100 font-mono mt-1">
              {dbStatus?.targetDb?.connected
                ? `Connected (${dbStatus.targetDb.databaseName})`
                : 'Disconnected'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
