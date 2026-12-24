import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Camera,
  Eye,
  EyeOff,
  IndianRupee,
  Loader2,
  Lock,
  MapPin,
  ShieldCheck,
  User,
  type LucideIcon,
} from 'lucide-react';
import { homeFor, useAuth } from '../context/AuthContext';
import api, { apiError } from '../services/api';

const HIGHLIGHTS: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: Camera,
    title: 'Photo-backed entries',
    text: 'Every collection is recorded with a cash photo, category and exact map location.',
  },
  {
    icon: ShieldCheck,
    title: 'Role-based approvals',
    text: 'Cash Collectors record, Managers verify and Admins approve — hierarchy enforced.',
  },
  {
    icon: BarChart3,
    title: 'Live oversight',
    text: 'Approved, pending and rejected totals updated in real time for Admins.',
  },
];

const inputCls =
  'w-full border border-border rounded-xl pl-10 pr-3 py-2.5 text-sm bg-gray-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition';

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [apiUp, setApiUp] = useState<boolean | null>(null);

  useEffect(() => {
    api
      .get('/health')
      .then(() => setApiUp(true))
      .catch(() => setApiUp(false));
  }, []);

  useEffect(() => {
    if (user) navigate(homeFor(user.role), { replace: true });
  }, [user, navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginId.trim() || !password) {
      setError('Enter your login ID and password.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const logged = await login(loginId, password);
      navigate(homeFor(logged.role), { replace: true });
    } catch (err) {
      setError(apiError(err, 'Login failed. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[1.05fr_1fr] bg-background">
      {/* Brand panel (desktop) */}
      <aside className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#1e1b4b] via-[#312e81] to-primary p-10 xl:p-14 text-white">
        <div className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-primary-light/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-20 w-[28rem] h-[28rem] rounded-full bg-accent/20 blur-3xl" />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage: 'radial-gradient(circle at 1px 1px, #fff 1px, transparent 0)',
            backgroundSize: '26px 26px',
          }}
        />

        <div className="relative flex items-center gap-3">
          <span className="flex items-center justify-center w-11 h-11 rounded-2xl bg-white/10 ring-1 ring-white/20 backdrop-blur">
            <IndianRupee className="w-6 h-6" />
          </span>
          <div>
            <p className="font-bold text-lg leading-tight">Cash Management</p>
            <p className="text-xs text-indigo-200">Cash collection &amp; approvals</p>
          </div>
        </div>

        <div className="relative max-w-lg">
          <p className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-200 bg-white/10 ring-1 ring-white/15 rounded-full px-3 py-1 mb-5">
            <MapPin className="w-3.5 h-3.5" /> Photo · GPS · Category
          </p>
          <h2 className="text-3xl xl:text-4xl font-bold tracking-tight leading-tight">
            Every rupee accounted for.{' '}
            <span className="text-primary-light">Every step approved.</span>
          </h2>
          <p className="mt-3 text-sm xl:text-base text-indigo-100/80 leading-relaxed">
            Record field cash collections with proof and location, then route them to the right approver
            automatically.
          </p>

          <ul className="mt-8 space-y-4">
            {HIGHLIGHTS.map((h) => (
              <li key={h.title} className="flex gap-3.5">
                <span className="shrink-0 flex items-center justify-center w-9 h-9 rounded-xl bg-white/10 ring-1 ring-white/15">
                  <h.icon className="w-4 h-4" />
                </span>
                <div>
                  <p className="font-semibold text-sm">{h.title}</p>
                  <p className="text-xs xl:text-sm text-indigo-100/70 leading-relaxed">{h.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-indigo-200/70">
          Secure access · Role-based permissions · Independent cash database
        </p>
      </aside>

      {/* Sign-in side */}
      <div className="relative flex flex-col justify-center px-5 py-10 sm:px-8 lg:px-12">
        {/* Brand (mobile) */}
        <div className="lg:hidden flex items-center gap-2.5 mb-8 mx-auto w-full max-w-md">
          <span className="flex items-center justify-center w-10 h-10 rounded-xl bg-primary text-white shadow-sm">
            <IndianRupee className="w-5 h-5" />
          </span>
          <div>
            <p className="font-bold text-gray-900 leading-tight">Cash Management</p>
            <p className="text-xs text-muted">Cash collection &amp; approvals</p>
          </div>
        </div>

        <div className="w-full max-w-md mx-auto">
          <div className="bg-white rounded-3xl border border-border shadow-xl shadow-slate-200/60 p-6 sm:p-8">
            <div className="mb-6">
              <h1 className="text-2xl font-bold tracking-tight text-gray-900">Welcome back</h1>
              <p className="text-sm text-muted mt-1">Sign in with your login ID to continue.</p>
            </div>

            <form onSubmit={submit} className="space-y-4" noValidate>
              <label className="block" htmlFor="login-id">
                <span className="text-sm font-medium text-gray-700">Login ID</span>
                <div className="relative mt-1.5">
                  <User className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
                  <input
                    id="login-id"
                    value={loginId}
                    onChange={(e) => setLoginId(e.target.value)}
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    autoFocus
                    className={inputCls}
                    placeholder="e.g. staff"
                  />
                </div>
              </label>

              <label className="block" htmlFor="password">
                <span className="text-sm font-medium text-gray-700">Password</span>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
                  <input
                    id="password"
                    type={showPw ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    className={`${inputCls} pr-11`}
                    placeholder="Enter your password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-muted hover:text-gray-700 hover:bg-gray-100 transition"
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    title={showPw ? 'Hide password' : 'Show password'}
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </label>

              {error && (
                <p
                  role="alert"
                  className="flex items-start gap-2 text-sm text-danger bg-red-50 border border-red-100 rounded-xl px-3 py-2.5"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{error}</span>
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="group w-full flex items-center justify-center gap-2 bg-primary hover:bg-primary-dark text-white font-semibold rounded-xl py-3 text-sm shadow-lg shadow-primary/25 transition-all disabled:opacity-60 disabled:cursor-not-allowed active:scale-[0.99] mt-1"
              >
                {busy ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Signing in…
                  </>
                ) : (
                  <>
                    Sign in
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-border flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5 text-xs text-muted">
                <span className="relative flex w-2 h-2">
                  {apiUp && (
                    <span className="absolute inline-flex h-full w-full rounded-full bg-success opacity-60 animate-ping" />
                  )}
                  <span
                    className={`relative inline-flex w-2 h-2 rounded-full ${
                      apiUp === null ? 'bg-gray-300' : apiUp ? 'bg-success' : 'bg-danger'
                    }`}
                  />
                </span>
                {apiUp === null ? 'Checking service…' : apiUp ? 'Service online' : 'Service unreachable'}
              </span>
              <span className="flex items-center gap-1 text-[11px] text-muted">
                <BadgeCheck className="w-3.5 h-3.5" /> Secure session
              </span>
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-muted">
            Need an account or forgot your password? Contact your Admin or Manager.
          </p>
        </div>
      </div>
    </div>
  );
}
