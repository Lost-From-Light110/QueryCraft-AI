import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Terminal,
  Database,
  History,
  Settings,
  X,
  ShieldCheck,
} from 'lucide-react';

const navItems = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/query', label: 'Query Editor', icon: Terminal },
  { to: '/schema', label: 'Schema Explorer', icon: Database },
  { to: '/history', label: 'Query History', icon: History },
  { to: '/settings', label: 'Settings', icon: Settings },
];

function BrandMark() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect
        x="2.5"
        y="3.5"
        width="19"
        height="17"
        rx="3.5"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path
        d="M7 9.5L10 12L7 14.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12.5 14.5H17"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function Sidebar({ isOpen = false, onClose }) {
  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-30 bg-black/50 backdrop-blur-[2px] md:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-60 shrink-0 border-r qc-border flex flex-col transition-transform duration-200 md:static md:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        style={{ backgroundColor: 'var(--bg-surface)' }}
      >
        {/* Brand Header */}
        <div className="h-14 px-4 flex items-center justify-between border-b qc-border">
          <div className="flex items-center gap-2.5">
            <div
              className="h-8 w-8 rounded-lg flex items-center justify-center"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent-text)',
                border: '1px solid var(--accent-border)',
              }}
            >
              <BrandMark />
            </div>
            <div className="leading-none">
              <span className="font-semibold text-[14px] tracking-tight qc-text-primary block">
                QueryCraft
              </span>
              <span className="text-[11px] qc-text-muted font-medium block mt-0.5">
                MongoDB Studio
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="p-1.5 rounded-md qc-text-muted hover:qc-text-primary md:hidden cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <div className="px-3 pt-4 pb-2">
          <p className="px-2.5 text-[10px] font-semibold uppercase tracking-widest qc-text-muted mb-1.5">
            Workspace
          </p>
          <nav className="space-y-0.5">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                onClick={onClose}
                className={({ isActive }) =>
                  `group relative flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors ${
                    isActive
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                      : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/[0.05] hover:text-gray-900 dark:hover:text-gray-100'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-emerald-600 dark:bg-emerald-400" />
                    )}
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Bottom Safety Pill */}
        <div className="mt-auto p-3 border-t qc-border">
          <div className="rounded-lg qc-inset px-3 py-2.5 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-medium qc-text-primary leading-tight">
                Read-Only Guard
              </p>
              <p className="text-[11px] qc-text-muted mt-0.5 leading-snug">
                Allowlist validation &amp; 100-doc cap active
              </p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
