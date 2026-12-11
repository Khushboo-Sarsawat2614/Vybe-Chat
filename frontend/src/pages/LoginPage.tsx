import { useEffect, useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, Mail, Sparkles } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../components/auth/AuthLayout';
import { authApi } from '../services/authApi';
import { useAuthStore } from '../store/authStore';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const setAuthSuccess = useAuthStore((s) => s.setAuthSuccess);

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const redirectTo = (location.state as { from?: string } | null)?.from || '/dashboard';

  useEffect(() => {
    authApi
      .getProviders()
      .then((p) => setGoogleEnabled(p.google))
      .catch(() => setGoogleEnabled(false));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!identifier.trim() || !password) {
      setError('Please enter your email/username and password.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await authApi.login({ identifier: identifier.trim(), password, rememberMe });
      setAuthSuccess(data.accessToken, data.user);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:4000/api/v1';

  return (
    <AuthLayout
      eyebrow="SIGN IN"
      title="Welcome back"
      subtitle="Authenticate to sync your mood, channels, and universe."
    >
      {error && (
        <div role="alert" className="vybe-alert-danger mb-5 rounded-xl px-4 py-3 text-xs font-medium">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="identifier"
            className="mb-1.5 block text-xs font-medium text-[var(--vybe-muted)]"
          >
            Email or Username
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--vybe-muted)]" />
            <input
              id="identifier"
              type="text"
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="nova@vybe.app or nova_star"
              className="vybe-input py-2.5 pl-10 pr-4 text-sm"
            />
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="password" className="text-xs font-medium text-[var(--vybe-muted)]">
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-[var(--vybe-accent)] hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--vybe-muted)]" />
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="vybe-input py-2.5 pl-10 pr-11 text-sm"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--vybe-muted)] transition hover:text-[var(--vybe-text)]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[var(--vybe-muted)]">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="h-4 w-4 rounded border-[var(--vybe-border)] accent-[var(--vybe-primary)]"
          />
          Remember this device for 30 days
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="vybe-btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm disabled:opacity-60"
        >
          {submitting ? 'Authenticating…' : 'Sign In to VYBE'}
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>

      <div className="my-5 flex items-center gap-3 text-[11px] font-mono text-[var(--vybe-muted)]">
        <div className="h-px flex-1 bg-[var(--vybe-border)]" />
        <span>OR</span>
        <div className="h-px flex-1 bg-[var(--vybe-border)]" />
      </div>

      {googleEnabled ? (
        <a
          href={`${apiBase}/auth/google`}
          className="vybe-inset vybe-glass-hover flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-medium"
        >
          <Sparkles className="h-4 w-4 text-[var(--vybe-accent)]" />
          Continue with Google
        </a>
      ) : (
        <div className="rounded-xl border border-dashed border-[var(--vybe-border)] px-4 py-2.5 text-center text-xs text-[var(--vybe-muted)]">
          Google OAuth ready — configure <code className="font-mono">GOOGLE_CLIENT_ID</code> in{' '}
          <code className="font-mono">.env</code> to enable.
        </div>
      )}

      <p className="mt-6 text-center text-xs text-[var(--vybe-muted)]">
        New to VYBE?{' '}
        <Link to="/signup" className="font-semibold text-[var(--vybe-accent)] hover:underline">
          Create your account
        </Link>
      </p>
    </AuthLayout>
  );
}
