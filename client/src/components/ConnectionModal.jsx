import { useState } from 'react';
import { X, Database, ShieldCheck, Eye, EyeOff, AlertCircle, Loader2 } from 'lucide-react';
import { useConnection } from '../context/ConnectionContext';

export default function ConnectionModal() {
  const { isConnectModalOpen, closeConnectModal, connect } = useConnection();
  const [uri, setUri] = useState('');
  const [databaseName, setDatabaseName] = useState('');
  const [showUri, setShowUri] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  if (!isConnectModalOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await connect(uri, databaseName);
      setUri('');
      setDatabaseName('');
      closeConnectModal();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4">
      <div className="w-full max-w-lg rounded-xl qc-surface shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b qc-border">
          <div className="flex items-center gap-2.5">
            <div
              className="h-8 w-8 rounded-lg flex items-center justify-center"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent-text)',
                border: '1px solid var(--accent-border)',
              }}
            >
              <Database className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold qc-text-primary">
                Connect MongoDB Database
              </h2>
              <p className="text-xs qc-text-muted">
                Session-scoped connection for schema inspection &amp; querying
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeConnectModal}
            className="p-1.5 rounded-lg qc-text-muted hover:qc-text-primary transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium qc-text-secondary mb-1.5">
              MongoDB Connection URI
            </label>
            <div className="relative">
              <input
                type={showUri ? 'text' : 'password'}
                required
                value={uri}
                onChange={(e) => setUri(e.target.value)}
                placeholder="mongodb+srv://user:pass@cluster.mongodb.net/"
                autoComplete="off"
                className="w-full rounded-lg qc-input px-3.5 py-2.5 pr-10 text-sm font-mono"
              />
              <button
                type="button"
                onClick={() => setShowUri((prev) => !prev)}
                title={showUri ? 'Hide URI' : 'Show URI'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 qc-text-muted hover:qc-text-primary cursor-pointer"
              >
                {showUri ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium qc-text-secondary mb-1.5">
              Database Name
            </label>
            <input
              type="text"
              required
              value={databaseName}
              onChange={(e) => setDatabaseName(e.target.value)}
              placeholder="e.g. querycraft_sample"
              autoComplete="off"
              className="w-full rounded-lg qc-input px-3.5 py-2.5 text-sm font-mono"
            />
          </div>

          <div className="rounded-lg qc-inset px-3.5 py-2.5 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <p className="text-[11px] qc-text-secondary leading-relaxed">
              Use <span className="font-medium qc-text-primary">read-only</span> credentials where possible. URIs are held only in server memory for your active session and never saved to browser storage.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={closeConnectModal}
              className="px-3.5 py-2 rounded-lg text-xs font-medium qc-btn-secondary transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium qc-btn-primary disabled:opacity-50 transition-colors cursor-pointer"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {submitting ? 'Connecting...' : 'Connect Database'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
