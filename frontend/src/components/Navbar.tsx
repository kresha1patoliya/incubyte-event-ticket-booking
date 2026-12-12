import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Compass,
  LogIn,
  LogOut,
  Menu,
  ShieldCheck,
  Ticket,
  UserPlus,
  X,
} from 'lucide-react';
import { useAuth } from '../context/useAuth';

function getInitials(name?: string): string {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
}

export function Navbar() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    setMobileMenuOpen(false);
    navigate('/login');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-all ${
      isActive
        ? 'bg-gradient-to-r from-indigo-50 to-purple-50 text-indigo-700 ring-1 ring-indigo-200/80 shadow-2xs'
        : 'text-slate-600 hover:bg-indigo-50/60 hover:text-indigo-700'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-indigo-100/90 bg-white/95 shadow-xs backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          to={isAuthenticated ? '/' : '/login'}
          className="group flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-900"
        >
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-purple-600 to-violet-600 text-white shadow-md shadow-indigo-500/25 transition-transform group-hover:scale-105">
            <Ticket className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="bg-gradient-to-r from-slate-900 via-indigo-900 to-purple-800 bg-clip-text text-xl font-extrabold tracking-tight text-transparent">
            EventPass
          </span>
        </Link>

        <nav className="hidden items-center gap-1.5 md:flex" aria-label="Primary navigation">
          {isAuthenticated ? (
            <>
              <NavLink to="/" end className={navLinkClass}>
                <Compass className="h-4 w-4" aria-hidden="true" />
                <span>Events</span>
              </NavLink>
              <NavLink to="/bookings" className={navLinkClass}>
                <Ticket className="h-4 w-4" aria-hidden="true" />
                <span>My Bookings</span>
              </NavLink>
              {isAdmin && (
                <NavLink to="/admin" className={navLinkClass}>
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Admin Dashboard</span>
                </NavLink>
              )}

              <div className="ml-3 flex items-center gap-3 border-l border-indigo-100 pl-4">
                <div className="flex items-center gap-2.5">
                  <div
                    data-testid="user-avatar"
                    aria-hidden="true"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-purple-600 text-xs font-bold text-white shadow-sm ring-2 ring-indigo-100"
                  >
                    {getInitials(user?.name)}
                  </div>
                  <div className="leading-tight">
                    <p className="text-sm font-semibold text-slate-900">{user?.name}</p>
                    <p className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
                      {user?.role}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>Logout</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <NavLink to="/login" className={navLinkClass}>
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>Login</span>
              </NavLink>
              <NavLink
                to="/register"
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-indigo-500/20 transition-all hover:from-indigo-700 hover:to-purple-700"
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                <span>Register</span>
              </NavLink>
            </>
          )}
        </nav>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileMenuOpen}
          className="inline-flex items-center justify-center rounded-xl border border-indigo-100 bg-white p-2 text-slate-700 transition-colors hover:bg-indigo-50 hover:text-indigo-700 md:hidden"
        >
          {mobileMenuOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-indigo-100 bg-white px-4 py-3 shadow-lg md:hidden">
          <div className="flex flex-col gap-1.5">
            {isAuthenticated ? (
              <>
                <div className="mb-2 flex items-center gap-3 rounded-xl bg-indigo-50/70 px-3 py-2.5">
                  <div
                    aria-hidden="true"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-purple-600 text-xs font-bold text-white"
                  >
                    {getInitials(user?.name)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {user?.name}
                    </p>
                    <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                      {user?.role}
                    </p>
                  </div>
                </div>
                <NavLink
                  to="/"
                  end
                  onClick={() => setMobileMenuOpen(false)}
                  className={navLinkClass}
                >
                  <Compass className="h-4 w-4" aria-hidden="true" />
                  <span>Events</span>
                </NavLink>
                <NavLink
                  to="/bookings"
                  onClick={() => setMobileMenuOpen(false)}
                  className={navLinkClass}
                >
                  <Ticket className="h-4 w-4" aria-hidden="true" />
                  <span>My Bookings</span>
                </NavLink>
                {isAdmin && (
                  <NavLink
                    to="/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className={navLinkClass}
                  >
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    <span>Admin Dashboard</span>
                  </NavLink>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-1 inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50/60 px-3.5 py-2 text-left text-sm font-semibold text-rose-700 hover:bg-rose-100"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>Logout</span>
                </button>
              </>
            ) : (
              <>
                <NavLink
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className={navLinkClass}
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  <span>Login</span>
                </NavLink>
                <NavLink
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className={navLinkClass}
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  <span>Register</span>
                </NavLink>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
