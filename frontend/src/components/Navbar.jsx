import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { CalendarDays, LayoutDashboard, LogOut, Menu, QrCode, Ticket, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const ROLE_BADGE_STYLES = {
  ADMIN: 'bg-[#701A75]/10 text-[#701A75] border-[#701A75]/25',
  ORGANIZER: 'bg-[#F43F5E]/10 text-[#F43F5E] border-[#F43F5E]/25',
  PARTICIPANT: 'bg-[#F59E0B]/15 text-[#B45309] border-[#F59E0B]/35',
};

export default function Navbar() {
  const { isAuthenticated, user, role, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/login');
  };

  const navLinkClass = ({ isActive }) =>
    `inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
      isActive
        ? 'bg-gradient-to-r from-[#1E1B4B] to-[#701A75] text-white shadow-sm'
        : 'text-[#1E1B4B]/75 hover:bg-[#701A75]/10 hover:text-[#1E1B4B]'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
       <Link to="/" className="flex items-center">
       <img
         src="/logo.png"
         alt="EventCheck"
         className="h-10 w-auto object-contain mix-blend-multiply"
       />
     </Link>

        <nav className="hidden items-center gap-1.5 md:flex">
          <NavLink to="/" end className={navLinkClass}>
            <CalendarDays className="h-4 w-4" />
            Catalogue
          </NavLink>

          {isAuthenticated && role === 'PARTICIPANT' && (
            <NavLink to="/my-tickets" className={navLinkClass}>
              <Ticket className="h-4 w-4" />
              Mes billets
            </NavLink>
          )}

          {isAuthenticated && (role === 'ORGANIZER' || role === 'ADMIN') && (
            <NavLink to="/dashboard" className={navLinkClass}>
              <LayoutDashboard className="h-4 w-4" />
              Dashboard
            </NavLink>
          )}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {isAuthenticated ? (
            <>
              <div className="flex items-center gap-2 text-sm">
                <span className="font-semibold text-[#1E1B4B]">
                  {user?.full_name || user?.email}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wide ${
                    ROLE_BADGE_STYLES[role] || 'bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  {role}
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-[#1E1B4B] transition hover:border-[#F43F5E]/40 hover:bg-rose-50 hover:text-[#F43F5E]"
              >
                <LogOut className="h-4 w-4" />
                Déconnexion
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-xl px-3.5 py-2 text-sm font-semibold text-[#1E1B4B] transition hover:bg-[#701A75]/10"
              >
                Connexion
              </Link>
              <Link
                to="/register"
                className="rounded-xl bg-[#F59E0B] px-4 py-2 text-sm font-bold text-[#1E1B4B] shadow-sm transition hover:bg-amber-400"
              >
                Inscription
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex items-center justify-center rounded-xl p-2 text-[#1E1B4B] hover:bg-[#701A75]/10 md:hidden"
          aria-label="Ouvrir le menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1.5">
            <NavLink to="/" end className={navLinkClass} onClick={() => setMobileOpen(false)}>
              <CalendarDays className="h-4 w-4" />
              Catalogue
            </NavLink>
            {isAuthenticated && role === 'PARTICIPANT' && (
              <NavLink
                to="/my-tickets"
                className={navLinkClass}
                onClick={() => setMobileOpen(false)}
              >
                <Ticket className="h-4 w-4" />
                Mes billets
              </NavLink>
            )}
            {isAuthenticated && (role === 'ORGANIZER' || role === 'ADMIN') && (
              <NavLink
                to="/dashboard"
                className={navLinkClass}
                onClick={() => setMobileOpen(false)}
              >
                <LayoutDashboard className="h-4 w-4" />
                Dashboard
              </NavLink>
            )}
          </div>

          <div className="mt-3 border-t border-slate-100 pt-3">
            {isAuthenticated ? (
              <div className="flex items-center justify-between">
                <div className="text-sm">
                  <div className="font-semibold text-[#1E1B4B]">
                    {user?.full_name || user?.email}
                  </div>
                  <div className="text-xs font-medium text-[#701A75]">{role}</div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-sm font-semibold text-[#F43F5E]"
                >
                  <LogOut className="h-4 w-4" />
                  Déconnexion
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-center text-sm font-semibold text-[#1E1B4B]"
                >
                  Connexion
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-xl bg-[#F59E0B] px-3 py-2 text-center text-sm font-bold text-[#1E1B4B]"
                >
                  Inscription
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}