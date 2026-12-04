import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  TerminalSquare,
  Database,
  History,
  Settings,
  Sparkles,
} from 'lucide-react';

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/query', label: 'Query Editor', icon: TerminalSquare },
  { to: '/schema', label: 'Schema Explorer', icon: Database },
  { to: '/history', label: 'Query History', icon: History },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function Sidebar() {
  return (
    <aside className="w-64 shrink-0 border-r border-zinc-800/80 bg-zinc-950 flex flex-col">
      {/* Brand Logo */}
      <div className="h-16 px-5 flex items-center gap-3 border-b border-zinc-800/80">
        <div className="h-9 w-9 rounded-lg bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
          <Sparkles className="w-5 h-5" />
        </div>
        <div>
          <span className="font-semibold text-zinc-100 tracking-tight block leading-tight">
            QueryCraft AI
          </span>
          <span className="text-[11px] text-zinc-500 font-medium tracking-wide uppercase">
            MongoDB Engine
          </span>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/70 border border-transparent'
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Footer Info */}
      <div className="p-4 border-t border-zinc-800/80">
        <div className="rounded-lg bg-zinc-900/60 border border-zinc-800/80 px-3 py-2.5">
          <p className="text-xs font-medium text-zinc-300">Milestone 1</p>
          <p className="text-[11px] text-zinc-500 mt-0.5">
            Core Shell &amp; Session Infra
          </p>
        </div>
      </div>
    </aside>
  );
}
