import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Activity, Flame, LayoutDashboard, LogOut, Route, Settings, ShieldAlert, User } from 'lucide-react';
import LiveSync from './LiveSync';
import SessionTimer from './SessionTimer';
import { BrandMark, Wordmark } from './BrandMark';
import { ErrorPanel, IconButton, Progress, cx } from './ui';
import { useAuth } from '../lib/auth';
import { useStats } from '../hooks/queries';
import { formatMinutes } from '../lib/format';

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/roadmap', label: 'Roadmap', icon: Route, end: false },
  { to: '/blockers', label: 'Blockers', icon: ShieldAlert, end: false },
  { to: '/activity', label: 'Activity', icon: Activity, end: false },
  { to: '/settings', label: 'Settings', icon: Settings, end: false },
  { to: '/profile', label: 'Profile', icon: User, end: false },
];

type NavItemDef = (typeof NAV)[number];

function NavItem({ item, badge, compact }: { item: NavItemDef; badge?: number; compact?: boolean }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      title={item.label}
      className={({ isActive }) =>
        cx(
          'flex items-center gap-3 rounded-lg text-sm font-medium whitespace-nowrap transition',
          compact ? 'px-3 py-1.5' : 'px-3 py-2',
          isActive ? 'bg-slate-800 text-white' : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100',
        )
      }
    >
      <Icon className="size-4 shrink-0" />
      {item.label}
      {badge ? (
        <span
          className={cx(
            'rounded-full bg-rose-500/20 font-semibold text-rose-300',
            compact ? 'px-1.5 text-[11px]' : 'ml-auto px-2 py-0.5 text-xs',
          )}
        >
          {badge}
        </span>
      ) : null}
    </NavLink>
  );
}

/** The first letters of a name, for the avatar circle. */
function initialsOf(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || '?'
  );
}

export default function Layout() {
  const { data: stats, error } = useStats();
  const { user, signOut } = useAuth();
  const location = useLocation();
  const [home] = NAV;
  if (!home || !user) return null;

  const current =
    NAV.find((item) => (item.end ? location.pathname === item.to : location.pathname.startsWith(item.to))) ?? home;
  const openBlockers = stats?.blockers.open ?? 0;
  const streak = stats?.streak.current ?? 0;

  return (
    <div className="min-h-screen">
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(60%_100%_at_50%_0%,rgba(34,211,238,0.09),transparent)]"
        aria-hidden
      />

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-800 bg-slate-900/50 lg:flex">
        <div className="flex items-center gap-3 px-5 py-5">
          <BrandMark />
          <div className="min-w-0">
            <Wordmark className="block text-base leading-tight" />
            <p className="truncate text-xs text-slate-500" title={stats?.journeyTitle}>
              {stats?.journeyTitle ?? 'DevOps journey tracker'}
            </p>
          </div>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3">
          {NAV.map((item) => (
            <NavItem key={item.to} item={item} badge={item.to === '/blockers' ? openBlockers : undefined} />
          ))}
        </nav>
        <div className="border-t border-slate-800 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Overall progress</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-semibold">{stats?.overall.percent ?? 0}%</span>
            <span className="text-xs text-slate-500">{stats ? `${stats.overall.done}/${stats.overall.total} topics` : 'loading…'}</span>
          </div>
          <Progress value={stats?.overall.percent ?? 0} className="mt-2" />
          <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-400">
            <Flame className={cx('size-3.5', streak > 0 ? 'text-amber-400' : 'text-slate-600')} />
            <span>{stats ? `${streak}-day streak · ${formatMinutes(stats.totals.minutes)} logged` : ' '}</span>
          </div>
        </div>
        {/* Who is signed in */}
        <div className="flex items-center gap-3 border-t border-slate-800 p-4">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-cyan-500/15 text-sm font-semibold text-cyan-200">
            {initialsOf(user.name)}
          </span>
          <div className="min-w-0 flex-1">
            <NavLink to="/profile" className="block truncate text-sm font-medium transition hover:text-white" title="Your profile">
              {user.name}
            </NavLink>
            <p className="truncate text-xs text-slate-500" title={user.email}>
              {user.email}
            </p>
          </div>
          <IconButton label="Sign out" onClick={signOut} className="hover:bg-rose-500/10 hover:text-rose-300">
            <LogOut className="size-4" />
          </IconButton>
        </div>
      </aside>

      <div className="relative flex min-h-screen flex-col lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950/85 backdrop-blur-sm">
          <div className="flex h-14 items-center gap-3 px-4 sm:px-6">
            <h1 className="text-base font-semibold sm:text-lg">{current.label}</h1>
            <div className="ml-auto flex items-center gap-3">
              <LiveSync />
              <SessionTimer />
            </div>
          </div>
          {/* Mobile navigation */}
          <nav className="flex gap-1 overflow-x-auto px-3 pb-2 scrollbar-thin lg:hidden">
            {NAV.map((item) => (
              <NavItem key={item.to} item={item} badge={item.to === '/blockers' ? openBlockers : undefined} compact />
            ))}
          </nav>
        </header>

        {error && (
          <div className="px-4 pt-4 sm:px-6">
            <ErrorPanel message={error.message} />
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6">
          <Outlet />
        </main>

        <footer className="border-t border-slate-800 py-6 text-center text-xs text-slate-500">
          Built with 💖 by{' '}
          <NavLink
            to="https://github.com/Moeen999"
            target="_blank"
            rel="noreferrer"
            className="font-medium text-cyan-300/90 transition hover:text-cyan-200"
          >
            Moeen
          </NavLink>
        </footer>
      </div>
    </div>
  );
}
