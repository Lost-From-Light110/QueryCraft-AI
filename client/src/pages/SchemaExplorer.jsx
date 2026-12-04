import { useState, useEffect } from 'react';
import {
  Database,
  Table2,
  FileJson,
  Layers,
  Plug,
  AlertCircle,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { useConnection } from '../context/ConnectionContext';
import { fetchCollectionSchema } from '../services/api';

const typeBadgeColors = {
  string: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25',
  number: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25',
  boolean: 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/25',
  date: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
  objectId: 'bg-teal-500/10 text-teal-700 dark:text-teal-300 border-teal-500/25',
  array: 'bg-pink-500/10 text-pink-700 dark:text-pink-300 border-pink-500/25',
  object: 'bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border-cyan-500/25',
  null: 'bg-gray-500/10 text-gray-600 dark:text-gray-400 border-gray-500/25',
};

export default function SchemaExplorer() {
  const {
    dbStatus,
    collections,
    collectionsLoading,
    refreshCollections,
    openConnectModal,
  } = useConnection();

  const [selectedCollection, setSelectedCollection] = useState(null);
  const [schema, setSchema] = useState(null);
  const [schemaLoading, setSchemaLoading] = useState(false);
  const [schemaError, setSchemaError] = useState(null);

  const isConnected = dbStatus?.targetDb?.connected;

  useEffect(() => {
    if (!isConnected) {
      setSelectedCollection(null);
      setSchema(null);
      return;
    }
    if (collections.length > 0 && !selectedCollection) {
      setSelectedCollection(collections[0].name);
    }
  }, [isConnected, collections, selectedCollection]);

  useEffect(() => {
    if (!isConnected || !selectedCollection) return;

    let cancelled = false;
    async function loadSchema() {
      setSchemaLoading(true);
      setSchemaError(null);
      try {
        const res = await fetchCollectionSchema(selectedCollection);
        if (!cancelled) {
          setSchema(res?.data || null);
        }
      } catch (err) {
        if (!cancelled) {
          setSchemaError(err.message);
          setSchema(null);
        }
      } finally {
        if (!cancelled) {
          setSchemaLoading(false);
        }
      }
    }
    loadSchema();
    return () => {
      cancelled = true;
    };
  }, [isConnected, selectedCollection]);

  if (!isConnected) {
    return (
      <div className="rounded-xl qc-surface p-10 text-center">
        <div
          className="h-11 w-11 rounded-xl flex items-center justify-center mx-auto"
          style={{
            backgroundColor: 'var(--accent-soft)',
            color: 'var(--accent-text)',
            border: '1px solid var(--accent-border)',
          }}
        >
          <Database className="w-5 h-5" />
        </div>
        <h2 className="text-base font-semibold qc-text-primary mt-4">
          No Database Connected
        </h2>
        <p className="text-sm qc-text-secondary mt-1.5 max-w-md mx-auto">
          Connect to a MongoDB database to inspect collections, inferred field types, document counts, and sample documents.
        </p>
        <button
          onClick={openConnectModal}
          className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg qc-btn-primary text-xs font-medium transition-colors cursor-pointer"
        >
          <Plug className="w-3.5 h-3.5" />
          Connect Database
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Collections Sidebar */}
      <div className="lg:col-span-4 xl:col-span-3 rounded-xl qc-surface flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b qc-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span className="text-xs font-semibold uppercase tracking-wider qc-text-secondary">
              Collections ({collections.length})
            </span>
          </div>
          <button
            onClick={refreshCollections}
            title="Refresh collections"
            className="p-1.5 rounded-md qc-text-muted hover:qc-text-primary transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${collectionsLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="p-2 space-y-1 max-h-[240px] lg:max-h-[600px] overflow-y-auto">
          {collectionsLoading && collections.length === 0 ? (
            <div className="p-4 text-xs qc-text-muted flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Loading collections...
            </div>
          ) : collections.length === 0 ? (
            <p className="p-4 text-xs qc-text-muted">
              No collections found in this database.
            </p>
          ) : (
            collections.map((col) => {
              const active = col.name === selectedCollection;
              return (
                <button
                  key={col.name}
                  onClick={() => setSelectedCollection(col.name)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-sm transition-colors cursor-pointer border ${
                    active
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                      : 'border-transparent qc-text-secondary hover:bg-gray-100 dark:hover:bg-white/[0.04] hover:qc-text-primary'
                  }`}
                >
                  <span className="font-mono text-xs truncate">{col.name}</span>
                  <span className="text-[11px] qc-text-muted font-mono tabular-nums shrink-0 ml-2">
                    ~{col.documentCount}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Collection Details */}
      <div className="lg:col-span-8 xl:col-span-9 space-y-5">
        {schemaLoading ? (
          <div className="rounded-xl qc-surface p-10 flex items-center justify-center gap-2.5 text-sm qc-text-muted">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
            Inspecting collection schema...
          </div>
        ) : schemaError ? (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300 flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
            <span>{schemaError}</span>
          </div>
        ) : schema ? (
          <>
            {/* Summary Header */}
            <div className="rounded-xl qc-surface p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold qc-text-primary font-mono">
                  {schema.collectionName}
                </h2>
                <p className="text-xs qc-text-muted mt-1">
                  Inferred from {schema.sampledDocumentsCount} sampled document(s)
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <div className="rounded-lg qc-inset px-3 py-2">
                  <span className="qc-text-muted block text-[11px]">Approx. Docs</span>
                  <span className="font-mono font-semibold qc-text-primary tabular-nums">
                    {schema.documentCount}
                  </span>
                </div>
                <div className="rounded-lg qc-inset px-3 py-2">
                  <span className="qc-text-muted block text-[11px]">Fields</span>
                  <span className="font-mono font-semibold qc-text-primary tabular-nums">
                    {schema.fields.length}
                  </span>
                </div>
              </div>
            </div>

            {/* Fields Table */}
            <div className="rounded-xl qc-surface overflow-hidden">
              <div className="px-5 py-3.5 border-b qc-border flex items-center gap-2">
                <Table2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-xs font-semibold uppercase tracking-wider qc-text-secondary">
                  Inferred Fields
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead
                    className="qc-text-muted border-b qc-border"
                    style={{ backgroundColor: 'var(--bg-inset)' }}
                  >
                    <tr>
                      <th className="px-5 py-2.5 font-medium">Field Path</th>
                      <th className="px-5 py-2.5 font-medium">Inferred Types</th>
                      <th className="px-5 py-2.5 font-medium text-right">Seen In</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y qc-border">
                    {schema.fields.map((field) => (
                      <tr
                        key={field.name}
                        className="hover:bg-gray-50 dark:hover:bg-white/[0.025]"
                      >
                        <td className="px-5 py-2.5 font-mono qc-text-primary">
                          {field.name}
                        </td>
                        <td className="px-5 py-2.5">
                          <div className="flex flex-wrap gap-1.5">
                            {field.types.map((t) => (
                              <span
                                key={t}
                                className={`px-2 py-0.5 rounded border text-[11px] font-mono ${
                                  typeBadgeColors[t] ||
                                  'bg-gray-500/10 text-gray-600 dark:text-gray-300 border-gray-500/25'
                                }`}
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-5 py-2.5 text-right font-mono tabular-nums qc-text-muted">
                          {field.sampleCount}/{schema.sampledDocumentsCount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Sample Documents */}
            <div className="rounded-xl qc-surface overflow-hidden">
              <div className="px-5 py-3.5 border-b qc-border flex items-center gap-2">
                <FileJson className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-xs font-semibold uppercase tracking-wider qc-text-secondary">
                  Sample Documents ({schema.sampleDocuments.length})
                </h3>
              </div>
              <div className="p-4 space-y-3 max-h-[380px] overflow-y-auto">
                {schema.sampleDocuments.length === 0 ? (
                  <p className="text-xs qc-text-muted">Collection is empty.</p>
                ) : (
                  schema.sampleDocuments.map((doc, idx) => (
                    <pre
                      key={doc._id || idx}
                      className="rounded-lg qc-code p-3.5 text-xs font-mono overflow-x-auto"
                    >
                      {JSON.stringify(doc, null, 2)}
                    </pre>
                  ))
                )}
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
