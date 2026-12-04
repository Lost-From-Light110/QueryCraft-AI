import { TerminalSquare } from 'lucide-react';

export default function QueryEditor() {
  return (
    <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-8 text-center">
      <div className="h-11 w-11 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mx-auto">
        <TerminalSquare className="w-5 h-5" />
      </div>
      <h2 className="text-lg font-semibold text-zinc-100 mt-4">
        Natural Language Query Editor
      </h2>
      <p className="text-sm text-zinc-400 mt-1.5 max-w-md mx-auto">
        Two-panel query generation, validation preview, and explicit execution controls will be implemented in Milestones 3–5.
      </p>
    </div>
  );
}
