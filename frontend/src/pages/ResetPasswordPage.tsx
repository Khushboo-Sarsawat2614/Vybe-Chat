import { useState } from 'react';
import { CheckCircle2, Lock } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { AuthLayout } from '../components/auth/AuthLayout';
import { authApi } from '../services/authApi';

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!token) {
      setError('Missing reset token in URL.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const msg = await authApi.resetPassword(token, password);
      setDone(msg);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="PASSWORD ROTATION"
      title="Set a new password"
      subtitle="All active sessions will be safely rotated when your password updates."
    >
      {error && (
        <div role="alert" className="vybe-alert-danger mb-4 rounded-xl px-4 py-3 text-xs font-medium">
          {error}
        </div>
      )}

      {done ? (
        <div className="space-y-4">
          <div className="vybe-alert-success flex items-center gap-2 rounded-xl px-4 py-3 text-xs font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{done}</span>
          </div>
          <Link
            to="/login"
            className="vybe-btn-primary block w-full rounded-xl py-3 text-center text-sm"
          >
            Sign in with new password
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--vybe-muted)]" />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="New strong password"
              className="vybe-input py-2.5 pl-10 pr-4 text-sm"
            />
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--vybe-muted)]" />
            <input
              type="password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Confirm new password"
              className="vybe-input py-2.5 pl-10 pr-4 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="vybe-btn-primary w-full rounded-xl py-3 text-sm disabled:opacity-60"
          >
            {submitting ? 'Updating…' : 'Update Password'}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
