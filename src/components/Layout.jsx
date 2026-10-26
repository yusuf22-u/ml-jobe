import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, CalendarDays, CalendarCheck, Users, Clock, CalendarOff,
  Repeat, FileText, LogOut, Zap, Menu, X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ROLE_LABEL } from '../utils/format';

const MANAGEMENT = ['SUPERVISOR', 'HR_ADMIN', 'PLANT_MANAGER'];

const NAV = [
  { to: '/',            label: 'Dashboard',   icon: LayoutDashboard, end: true },
  { to: '/my-roster',   label: 'My roster',   icon: CalendarCheck },
  { to: '/roster',      label: 'Duty roster', icon: CalendarDays, roles: MANAGEMENT },
  { to: '/employees',   label: 'Employees',   icon: Users,        roles: MANAGEMENT },
  { to: '/attendance',  label: 'Attendance',  icon: Clock },
  { to: '/leave',       label: 'Leave',       icon: CalendarOff },
  { to: '/swaps',       label: 'Shift swaps', icon: Repeat },
  { to: '/reports',     label: 'Reports',     icon: FileText,     roles: MANAGEMENT },
];

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <div className="grid h-10 w-10 place-items-center rounded-lg bg-gold text-ink-950">
        <Zap size={22} strokeWidth={2.5} />
      </div>
      <div className="leading-tight">
        <p className="font-display text-lg font-semibold text-white">NAWEC</p>
        <p className="text-xs text-ink-100/70">Shift and duty management</p>
      </div>
    </div>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const items = NAV.filter((n) => !n.roles || n.roles.includes(user.role));

  // Close the mobile drawer after navigating
  const [lastPath, setLastPath] = useState(location.pathname);
  if (lastPath !== location.pathname) { setLastPath(location.pathname); setOpen(false); }

  return (
    <div className="min-h-screen">
      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between bg-ink-900 px-4 py-3 lg:hidden">
        <Brand />
        <button
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          className="rounded-md p-2 text-white hover:bg-ink-800"
        >
          <Menu size={22} />
        </button>
      </header>

      {open && (
        <div className="fixed inset-0 z-40 bg-ink-950/60 lg:hidden" onClick={() => setOpen(false)} aria-hidden />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-ink-900 transition-transform duration-200
          ${open ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}
      >
        <div className="flex items-center justify-between px-5 pt-6 pb-8">
          <Brand />
          <button
            onClick={() => setOpen(false)}
            aria-label="Close menu"
            className="rounded-md p-1.5 text-ink-100 hover:bg-ink-800 lg:hidden"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3" aria-label="Main">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `relative flex items-center gap-3 rounded-md px-3 py-2.5 text-[15px] font-medium transition-colors
                 ${isActive ? 'bg-ink-800 text-white' : 'text-ink-100/75 hover:bg-ink-800/60 hover:text-white'}`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-gold" />}
                  <Icon size={19} strokeWidth={isActive ? 2.3 : 1.9} />
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-white/10 p-4">
          <p className="truncate text-sm font-semibold text-white">{user.name}</p>
          <p className="text-xs text-ink-100/70">{ROLE_LABEL[user.role]}</p>
          <button
            onClick={logout}
            className="mt-3 flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-ink-100/80
                       hover:bg-ink-800 hover:text-white"
          >
            <LogOut size={17} /> Sign out
          </button>
        </div>
      </aside>

      <main className="lg:pl-64">
        <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8 lg:py-10">
          <Outlet />
        </div>
      </main>
    </div>
  );
}