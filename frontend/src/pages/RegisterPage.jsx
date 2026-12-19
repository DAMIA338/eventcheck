import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Mail, Sparkles, User, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractApiError } from '../services/api';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('PARTICIPANT');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await register({
        full_name: fullName,
        email,
        password,
        role,
      });
      navigate(user.role === 'ORGANIZER' ? '/dashboard' : '/', { replace: true });
    } catch (err) {
      setError(extractApiError(err, 'Impossible de créer le compte.'));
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
              <UserPlus className="h-6 w-6" />
            </div>
            <div className="mb-2 inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm">
              <Sparkles className="h-3 w-3 text-[#FDE68A]" />
              <span>Inscription rapide</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight">Créer un compte</h1>
            <p className="mt-1.5 text-sm text-white/80">
              Rejoignez EventCheck pour réserver des billets ou organiser vos événements.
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
              <label htmlFor="reg-name" className="mb-1.5 block text-sm font-semibold text-[#1E1B4B]">
                Nom complet
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#701A75]/60" />
                <input
                  id="reg-name"
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Alice Martin"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-3 text-sm font-medium text-[#1E1B4B] placeholder:text-slate-400 transition focus:border-[#701A75] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#701A75]/20"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-email" className="mb-1.5 block text-sm font-semibold text-[#1E1B4B]">
                Adresse e-mail
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#701A75]/60" />
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alice@exemple.fr"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-3 text-sm font-medium text-[#1E1B4B] placeholder:text-slate-400 transition focus:border-[#701A75] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#701A75]/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="reg-password"
                className="mb-1.5 block text-sm font-semibold text-[#1E1B4B]"
              >
                Mot de passe (8 caractères min.)
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#701A75]/60" />
                <input
                  id="reg-password"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-3 text-sm font-medium text-[#1E1B4B] placeholder:text-slate-400 transition focus:border-[#701A75] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#701A75]/20"
                />
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-sm font-semibold text-[#1E1B4B]">
                Type de compte
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { value: 'PARTICIPANT', label: 'Participant', desc: 'Réserver des billets' },
                  { value: 'ORGANIZER', label: 'Organisateur', desc: 'Créer & scanner' },
                ].map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setRole(option.value)}
                    className={`rounded-xl border p-3 text-left transition ${
                      role === option.value
                        ? 'border-[#701A75] bg-[#701A75]/5 text-[#1E1B4B] ring-2 ring-[#701A75]/20'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-sm font-bold">{option.label}</div>
                    <div className="text-xs text-slate-500">{option.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 w-full rounded-xl bg-[#F59E0B] px-4 py-3 text-sm font-bold text-[#1E1B4B] shadow-md transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Création du compte…' : "S'inscrire"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Déjà inscrit ?{' '}
            <Link
              to="/login"
              className="font-bold text-[#701A75] transition hover:text-[#F43F5E]"
            >
              Se connecter
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}