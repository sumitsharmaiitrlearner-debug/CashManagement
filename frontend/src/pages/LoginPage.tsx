import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { homeFor, useAuth } from '../context/AuthContext';
import api, { apiError } from '../services/api';

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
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
    <div className="min-h-screen flex items-center justify-center p-6 bg-background">
      <div className="w-full max-w-sm">
        <form onSubmit={submit} className="bg-white rounded-2xl border border-border shadow-sm p-6 space-y-4">
          <div>
            <h1 className="text-xl font-bold text-gray-900">₹ Cash Management</h1>
            <p className="text-sm text-muted mt-1">Sign in to record and approve collections.</p>
          </div>

          <label className="block">
            <span className="text-sm font-medium text-gray-700">Login ID</span>
            <input
              value={loginId}
              onChange={(e) => setLoginId(e.target.value)}
              autoComplete="username"
              autoFocus
              className="mt-1 w-full border border-border rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              placeholder="e.g. staff"
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-gray-700">Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              className="mt-1 w-full border border-border rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              placeholder="••••••••"
            />
          </label>

          {error && (
            <p className="text-sm text-danger bg-red-50 border border-red-100 rounded-xl px-3 py-2">{error}</p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full bg-primary hover:bg-primary-dark text-white font-semibold rounded-xl py-2.5 text-sm transition-colors disabled:opacity-50"
          >
            {busy ? 'Signing in…' : 'Sign in'}
          </button>

          <p className="text-xs text-muted text-center flex items-center justify-center gap-1.5">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                apiUp === null ? 'bg-gray-300' : apiUp ? 'bg-success' : 'bg-danger'
              }`}
            />
            {apiUp === null ? 'Checking service…' : apiUp ? 'Service online' : 'Service unreachable'}
          </p>
        </form>
      </div>
    </div>
  );
}
