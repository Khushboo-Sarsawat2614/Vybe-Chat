import { useState } from 'react';
import { ArrowRight, AtSign, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { AuthLayout } from '../components/auth/AuthLayout';
import { authApi } from '../services/authApi';
import { useAuthStore } from '../store/authStore';

const signupFormSchema = z.object({
  displayName: z.string().trim().min(2, 'Display name must be at least 2 characters'),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'Username must be at least 3 characters')
    .regex(/^[a-z0-9_]+$/, 'Username may only use lowercase letters, numbers, and underscores'),
  email: z.string().trim().email('Please enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Include at least one uppercase letter')
    .regex(/[a-z]/, 'Include at least one lowercase letter')
    .regex(/[0-9]/, 'Include at least one number'),
});

export function SignupPage() {
  const navigate = useNavigate();
  const setAuthSuccess = useAuthStore((s) => s.setAuthSuccess);

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = signupFormSchema.safeParse({ displayName, username, email, password });
    if (!parsed.success) {
      const firstErr = Object.values(parsed.error.flatten().fieldErrors).flat()[0];
      setError(firstErr || 'Please check your form details.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await authApi.signup({
        ...parsed.data,
        rememberMe,
      });
      setAuthSuccess(data.accessToken, data.user);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="NEW IDENTITY"
      title="Claim your VYBE identity"
      subtitle="Launch your personalized chat universe in seconds."
    >
      {error && (
        <div role="alert" className="vybe-alert-danger mb-5 rounded-xl px-4 py-3 text-xs font-medium">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="displayName"
              className="mb-1.5 block text-xs font-medium text-[var(--vybe-muted)]"
            >
              Display Name
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--vybe-muted)]" />
              <input
                id="displayName"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Nova Star"
                className="vybe-input py-2.5 pl-10 pr-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="username"
              className="mb-1.5 block text-xs font-medium text-[var(--vybe-muted)]"
            >
              Username
            </label>
            <div className="relative">
              <AtSign className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--vybe-muted)]" />
              <input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase())}
                placeholder="nova_star"
                className="vybe-input py-2.5 pl-10 pr-3 text-sm"
              />
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="email" className="mb-1.5 block text-xs font-medium text-[var(--vybe-muted)]">
            Email Address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--vybe-muted)]" />
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nova@vybe.app"
              className="vybe-input py-2.5 pl-10 pr-4 text-sm"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="password"
            className="mb-1.5 block text-xs font-medium text-[var(--vybe-muted)]"
          >
            Password (8+ chars, upper, lower & number)
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--vybe-muted)]" />
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a strong password"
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
          Keep me signed in on this device
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="vybe-btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm disabled:opacity-60"
        >
          {submitting ? 'Creating Universe…' : 'Create Account'}
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-[var(--vybe-muted)]">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-[var(--vybe-accent)] hover:underline">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
