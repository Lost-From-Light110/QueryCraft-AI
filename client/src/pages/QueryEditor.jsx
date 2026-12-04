import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Sparkles,
  Copy,
  Check,
  AlertCircle,
  HelpCircle,
  Loader2,
  Database,
  Plug,
  Play,
  ShieldCheck,
  ShieldX,
  Code2,
} from 'lucide-react';
import { useConnection } from '../context/ConnectionContext';
import { generateQuery, executeQueryApi, validateQueryApi } from '../services/api';
import ResultsDashboard from '../components/ResultsDashboard';

const EXAMPLE_PROMPTS = [
  'Find all users older than 25.',
  'Show the five most recent orders.',
  'Find customers who have spent more than 10000.',
  'Count the number of users in each city.',
  'Find products with stock below 10.',
  'Show the average order value.',
  'Find users who registered in the last 7 days.',
];

export default function QueryEditor() {
  const location = useLocation();
  const { dbStatus, collections, openConnectModal } = useConnection();
  const isConnected = dbStatus?.targetDb?.connected;

  const [prompt, setPrompt] = useState('');
  const [selectedCollections, setSelectedCollections] = useState([]);
  const [loading, setLoading] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [error, setError] = useState(null);
  const [execError, setExecError] = useState(null);
  const [result, setResult] = useState(null);
  const [execResult, setExecResult] = useState(null);
  const [pageSize, setPageSize] = useState(20);
  const [copied, setCopied] = useState(false);

  // Handle navigation state from Dashboard or Query History
  useEffect(() => {
    const state = location.state;
    if (!state) return;

    if (state.initialPrompt) {
      setPrompt(state.initialPrompt);
    } else if (state.reuseEntry) {
      const entry = state.reuseEntry;
      setPrompt(entry.prompt || '');
      setExecResult(null);
      setExecError(null);
      if (entry.generatedQuery) {
        const previewBase = {
          prompt: entry.prompt || '',
          needsClarification: false,
          clarificationQuestion: null,
          query: entry.generatedQuery,
          explanation: entry.explanation || 'Reused from Query History.',
          validation: { valid: false, validatedQuery: null, error: 'Validating against current DB...' },
        };
        setResult(previewBase);
        if (isConnected) {
          validateQueryApi(entry.generatedQuery)
            .then((valRes) => {
              setResult((prev) =>
                prev
                  ? {
                      ...prev,
                      validation: {
                        valid: true,
                        validatedQuery: valRes?.data?.validatedQuery,
                        error: null,
                      },
                    }
                  : prev
              );
            })
            .catch((err) => {
              setResult((prev) =>
                prev
                  ? {
                      ...prev,
                      validation: { valid: false, validatedQuery: null, error: err.message },
                    }
                  : prev
              );
            });
        }
      }
    }
  }, [location.state, isConnected]);

  function toggleCollection(name) {
    setSelectedCollections((prev) =>
      prev.includes(name) ? prev.filter((c) => c !== name) : [...prev, name]
    );
  }

  async function handleGenerate(e) {
    e?.preventDefault();
    if (!prompt.trim() || loading) return;

    setLoading(true);
    setError(null);
    setExecError(null);
    setExecResult(null);
    setCopied(false);

    try {
      const res = await generateQuery(prompt.trim(), selectedCollections);
      setResult(res?.data || null);
    } catch (err) {
      setError(err.message);
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  async function runExecution(targetPage = 1, targetPageSize = pageSize, skipHistory = false) {
    if (!result?.query || !result?.validation?.valid || executing) return;

    setExecuting(true);
    setExecError(null);
    try {
      const res = await executeQueryApi(result.query, {
        page: targetPage,
        pageSize: targetPageSize,
        prompt: result.prompt,
        explanation: result.explanation,
        skipHistory,
      });
      setExecResult(res?.data || null);
    } catch (err) {
      setExecError(err.message);
      setExecResult(null);
    } finally {
      setExecuting(false);
    }
  }

  async function handleCopyQuery() {
    if (!result?.query) return;
    await navigator.clipboard.writeText(JSON.stringify(result.query, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  if (!isConnected) {
    return (
      <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-10 text-center">
        <div className="h-12 w-12 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mx-auto">
          <Database className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-semibold text-zinc-100 mt-4">
          Connect a Database to Generate Queries
        </h2>
        <p className="text-sm text-zinc-400 mt-1.5 max-w-md mx-auto">
          QueryCraft AI inspects your collection names and field types to generate accurate, schema-aware MongoDB queries.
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

  const isValidated = Boolean(result?.validation?.valid);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Panel: Natural Language Input & Explanation */}
        <div className="lg:col-span-6 space-y-4">
          <form
            onSubmit={handleGenerate}
            className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-zinc-300 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-400" />
                Natural Language Request
              </label>
              <span className="text-[11px] text-zinc-500">
                DB: <code className="text-zinc-300">{dbStatus.targetDb.databaseName}</code>
              </span>
            </div>

            <textarea
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. Show me all customers who registered in the last 30 days..."
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950/80 px-3.5 py-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500 resize-none"
            />

            {collections.length > 0 && (
              <div>
                <p className="text-[11px] text-zinc-500 mb-1.5">
                  Scope to collections (optional — defaults to all):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {collections.map((col) => {
                    const active = selectedCollections.includes(col.name);
                    return (
                      <button
                        key={col.name}
                        type="button"
                        onClick={() => toggleCollection(col.name)}
                        className={`px-2.5 py-1 rounded-md text-xs font-mono border transition-colors cursor-pointer ${
                          active
                            ? 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30'
                            : 'bg-zinc-950/60 text-zinc-400 border-zinc-800 hover:text-zinc-200'
                        }`}
                      >
                        {col.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-zinc-500">
                {prompt.length}/1000 chars
              </span>
              <button
                type="submit"
                disabled={loading || !prompt.trim()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-medium transition-colors cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                {loading ? 'Generating...' : 'Generate Query'}
              </button>
            </div>
          </form>

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {result?.needsClarification && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                <HelpCircle className="w-4 h-4" />
                Clarification Needed
              </div>
              <p className="text-xs text-amber-200/90 leading-relaxed">
                {result.clarificationQuestion}
              </p>
            </div>
          )}

          {result?.explanation && (
            <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4 space-y-1.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                AI Explanation
              </h3>
              <p className="text-sm text-zinc-200 leading-relaxed">
                {result.explanation}
              </p>
            </div>
          )}

          <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-4 space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Example Prompts
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {EXAMPLE_PROMPTS.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => setPrompt(ex)}
                  className="text-left px-2.5 py-1.5 rounded-lg border border-zinc-800 bg-zinc-950/60 hover:bg-zinc-800/70 text-xs text-zinc-300 transition-colors cursor-pointer"
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Panel: Query Preview & Execution Controls */}
        <div className="lg:col-span-6 rounded-xl border border-zinc-800/80 bg-zinc-900/40 flex flex-col overflow-hidden">
          <div className="px-5 py-3.5 border-b border-zinc-800/80 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Code2 className="w-4 h-4 text-indigo-400" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                Query Preview
              </h3>
            </div>
            {result?.query && (
              <button
                type="button"
                onClick={handleCopyQuery}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs text-zinc-300 hover:text-zinc-100 bg-zinc-950 border border-zinc-800 transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy JSON
                  </>
                )}
              </button>
            )}
          </div>

          <div className="p-5 flex-1 flex flex-col space-y-4">
            {!result || result.needsClarification ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-12">
                <p className="text-sm text-zinc-400">
                  {result?.needsClarification
                    ? 'Refine your prompt on the left to generate a query.'
                    : 'Enter a natural-language question and click Generate Query to preview and validate.'}
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 text-xs">
                  <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                    <span className="text-zinc-500 block">Collection</span>
                    <span className="font-mono font-semibold text-zinc-100 mt-0.5 block truncate">
                      {result.query.collection}
                    </span>
                  </div>
                  <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                    <span className="text-zinc-500 block">Operation</span>
                    <span className="font-mono font-semibold text-indigo-300 mt-0.5 block">
                      {result.query.operation}
                    </span>
                  </div>
                  <div
                    className={`rounded-lg border p-3 ${
                      isValidated
                        ? 'border-emerald-500/25 bg-emerald-500/10'
                        : 'border-red-500/25 bg-red-500/10'
                    }`}
                  >
                    <span
                      className={`block ${
                        isValidated ? 'text-emerald-400/80' : 'text-red-400/80'
                      }`}
                    >
                      Validation
                    </span>
                    <span
                      className={`font-medium mt-0.5 flex items-center gap-1 ${
                        isValidated ? 'text-emerald-300' : 'text-red-300'
                      }`}
                    >
                      {isValidated ? (
                        <>
                          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                          Passed
                        </>
                      ) : (
                        <>
                          <ShieldX className="w-3.5 h-3.5 shrink-0" />
                          Rejected
                        </>
                      )}
                    </span>
                  </div>
                </div>

                {!isValidated && result?.validation?.error && (
                  <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
                    {result.validation.error}
                  </div>
                )}

                <div className="text-xs">
                  <span className="text-zinc-500 block mb-1">Original Request</span>
                  <p className="rounded-lg border border-zinc-800 bg-zinc-950/50 px-3 py-2 text-zinc-300">
                    {result.prompt}
                  </p>
                </div>

                <div className="flex-1 flex flex-col">
                  <span className="text-xs text-zinc-500 block mb-1.5">
                    Generated MongoDB Query
                  </span>
                  <pre className="flex-1 rounded-lg border border-zinc-800 bg-zinc-950/90 p-4 text-xs font-mono text-emerald-300 overflow-x-auto max-h-[300px]">
                    {JSON.stringify(result.query, null, 2)}
                  </pre>
                </div>

                <div className="pt-2 flex flex-wrap items-center justify-between gap-2.5 border-t border-zinc-800/80">
                  <span className="text-[11px] text-zinc-500">
                    Max 100 docs · 5000ms timeout
                  </span>
                  <button
                    type="button"
                    disabled={!isValidated || executing}
                    onClick={() => runExecution(1, pageSize, false)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-medium transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    {executing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Play className="w-3.5 h-3.5" />
                    )}
                    {executing ? 'Executing...' : 'Execute Query'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Section: Results Dashboard */}
      {execError && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300 flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
          <span>Execution failed: {execError}</span>
        </div>
      )}

      <ResultsDashboard
        execResult={execResult}
        generatedQuery={result?.query}
        explanation={result?.explanation}
        loading={executing}
        onPageChange={(newPage) => runExecution(newPage, pageSize, true)}
        onPageSizeChange={(newSize) => {
          setPageSize(newSize);
          runExecution(1, newSize, true);
        }}
      />
    </div>
  );
}
