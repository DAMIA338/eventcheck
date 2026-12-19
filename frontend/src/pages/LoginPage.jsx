import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogIn, Mail, Lock, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractApiError } from '../services/api';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password);
      const fallback = user.role === 'ORGANIZER' || user.role === 'ADMIN' ? '/dashboard' : '/';
      const destination = location.state?.from?.pathname || fallback;
      navigate(destination, { replace: true });
    } catch (err) {
      setError(extractApiError(err, 'Identifiants invalides.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-8">
      <div className="overflow-hidden rounded-3xl bg-white shadow-xl ring-1 ring-slate-200/80">
        {/* En-tête Festival Sunset & Violet Royal */}
        <div className="relative overflow-hidden bg-gradient-to-br from-[#1E1B4B] via-[#701A75] to-[#F43F5E] px-6 py-8 text-center text-white sm:px-8">
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[#F59E0B]/30 blur-2xl" />
          <div className="relative">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 text-white ring-1 ring-white/25 backdrop-blur-sm">
              <LogIn className="h-6 w-6" />
            </div>
            <div className="mb-2 inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm">
              <Sparkles className="h-3 w-3 text-[#FDE68A]" />
              <span>Espace membre</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight">Connexion à EventCheck</h1>
            <p className="mt-1.5 text-sm text-white/80">
              Accédez à vos billets QR Code ou à votre espace organisateur.
            </p>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          {error && (
            <div className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-sm font-semibold text-[#1E1B4B]"
              >
                Adresse e-mail
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#701A75]/60" />
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="vous@exemple.fr"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-3 text-sm font-medium text-[#1E1B4B] placeholder:text-slate-400 transition focus:border-[#701A75] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#701A75]/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-sm font-semibold text-[#1E1B4B]"
              >
                Mot de passe
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#701A75]/60" />
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-3 text-sm font-medium text-[#1E1B4B] placeholder:text-slate-400 transition focus:border-[#701A75] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#701A75]/20"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 w-full rounded-xl bg-[#F59E0B] px-4 py-3 text-sm font-bold text-[#1E1B4B] shadow-md transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Connexion en cours…' : 'Se connecter'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Pas encore de compte ?{' '}
            <Link
              to="/register"
              className="font-bold text-[#701A75] transition hover:text-[#F43F5E]"
            >
              Créer un compte
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}