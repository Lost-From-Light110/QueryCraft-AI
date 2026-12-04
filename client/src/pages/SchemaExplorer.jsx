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
  string: 'bg-sky-500/10 text-sky-300 border-sky-500/20',
  number: 'bg-amber-500/10 text-amber-300 border-amber-500/20',
  boolean: 'bg-purple-500/10 text-purple-300 border-purple-500/20',
  date: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20',
  objectId: 'bg-indigo-500/10 text-indigo-300 border-indigo-500/20',
  array: 'bg-pink-500/10 text-pink-300 border-pink-500/20',
  object: 'bg-teal-500/10 text-teal-300 border-teal-500/20',
  null: 'bg-zinc-800 text-zinc-400 border-zinc-700',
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
      <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-10 text-center">
        <div className="h-12 w-12 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mx-auto">
          <Database className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-semibold text-zinc-100 mt-4">
          No Database Connected
        </h2>
        <p className="text-sm text-zinc-400 mt-1.5 max-w-md mx-auto">
          Connect to a MongoDB database to inspect collections, inferred field types, document counts, and sample documents.
        </p>
        <button
          onClick={openConnectModal}
          className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors cursor-pointer"
        >
          <Plug className="w-4 h-4" />
          Connect Database
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Collections Sidebar */}
      <div className="lg:col-span-4 xl:col-span-3 rounded-xl border border-zinc-800/80 bg-zinc-900/40 flex flex-col overflow-hidden">
        <div className="px-4 py-3.5 border-b border-zinc-800/80 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Collections ({collections.length})
            </span>
          </div>
          <button
            onClick={refreshCollections}
            title="Refresh collections"
            className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${collectionsLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="p-2 space-y-1 max-h-[240px] lg:max-h-[600px] overflow-y-auto">
          {collectionsLoading && collections.length === 0 ? (
            <div className="p-4 text-xs text-zinc-500 flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Loading collections...
            </div>
          ) : collections.length === 0 ? (
            <p className="p-4 text-xs text-zinc-500">
              No collections found in this database.
            </p>
          ) : (
            collections.map((col) => {
              const active = col.name === selectedCollection;
              return (
                <button
                  key={col.name}
                  onClick={() => setSelectedCollection(col.name)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-sm transition-colors cursor-pointer ${
                    active
                      ? 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/25'
                      : 'text-zinc-300 hover:bg-zinc-800/60 border border-transparent'
                  }`}
                >
                  <span className="font-mono text-xs truncate">{col.name}</span>
                  <span className="text-[11px] text-zinc-500 font-mono shrink-0 ml-2">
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
          <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-10 flex items-center justify-center gap-2.5 text-sm text-zinc-400">
            <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
            Inspecting collection schema...
          </div>
        ) : schemaError ? (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300 flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
            <span>{schemaError}</span>
          </div>
        ) : schema ? (
          <>
            {/* Summary Header */}
            <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-zinc-100 font-mono">
                  {schema.collectionName}
                </h2>
                <p className="text-xs text-zinc-400 mt-1">
                  Inferred from {schema.sampledDocumentsCount} sampled document(s)
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <div className="rounded-lg bg-zinc-950/70 border border-zinc-800 px-3 py-2">
                  <span className="text-zinc-500 block">Approx. Docs</span>
                  <span className="font-mono font-semibold text-zinc-100">
                    {schema.documentCount}
                  </span>
                </div>
                <div className="rounded-lg bg-zinc-950/70 border border-zinc-800 px-3 py-2">
                  <span className="text-zinc-500 block">Fields</span>
                  <span className="font-mono font-semibold text-zinc-100">
                    {schema.fields.length}
                  </span>
                </div>
              </div>
            </div>

            {/* Fields Table */}
            <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-zinc-800/80 flex items-center gap-2">
                <Table2 className="w-4 h-4 text-indigo-400" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                  Inferred Fields
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-950/60 text-zinc-400 border-b border-zinc-800/80">
                    <tr>
                      <th className="px-5 py-2.5 font-medium">Field Path</th>
                      <th className="px-5 py-2.5 font-medium">Inferred Types</th>
                      <th className="px-5 py-2.5 font-medium text-right">Seen In</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60">
                    {schema.fields.map((field) => (
                      <tr key={field.name} className="hover:bg-zinc-900/60">
                        <td className="px-5 py-2.5 font-mono text-zinc-200">
                          {field.name}
                        </td>
                        <td className="px-5 py-2.5">
                          <div className="flex flex-wrap gap-1.5">
                            {field.types.map((t) => (
                              <span
                                key={t}
                                className={`px-2 py-0.5 rounded border text-[11px] font-mono ${
                                  typeBadgeColors[t] ||
                                  'bg-zinc-800 text-zinc-300 border-zinc-700'
                                }`}
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-5 py-2.5 text-right font-mono text-zinc-400">
                          {field.sampleCount}/{schema.sampledDocumentsCount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Sample Documents */}
            <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-zinc-800/80 flex items-center gap-2">
                <FileJson className="w-4 h-4 text-indigo-400" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                  Sample Documents ({schema.sampleDocuments.length})
                </h3>
              </div>
              <div className="p-4 space-y-3 max-h-[380px] overflow-y-auto">
                {schema.sampleDocuments.length === 0 ? (
                  <p className="text-xs text-zinc-500">Collection is empty.</p>
                ) : (
                  schema.sampleDocuments.map((doc, idx) => (
                    <pre
                      key={doc._id || idx}
                      className="rounded-lg border border-zinc-800 bg-zinc-950/80 p-3.5 text-xs font-mono text-zinc-300 overflow-x-auto"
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
