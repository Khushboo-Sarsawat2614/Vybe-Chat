import { useState } from 'react';
import { ArrowLeft, Mail, Send } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AuthLayout } from '../components/auth/AuthLayout';
import { authApi } from '../services/authApi';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);
    setSubmitting(true);
    try {
      const msg = await authApi.forgotPassword(email.trim());
      setStatusMessage(msg);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="ACCOUNT RECOVERY"
      title="Recover your access"
      subtitle="Enter your email and we will send a secure one-time reset link."
    >
      {error && (
        <div role="alert" className="vybe-alert-danger mb-4 rounded-xl px-4 py-3 text-xs font-medium">
          {error}
        </div>
      )}
      {statusMessage && (
        <div className="vybe-alert-success mb-4 rounded-xl px-4 py-3 text-xs font-medium">
          {statusMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="recovery-email"
            className="mb-1.5 block text-xs font-medium text-[var(--vybe-muted)]"
          >
            Account Email
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--vybe-muted)]" />
            <input
              id="recovery-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nova@vybe.app"
              className="vybe-input py-2.5 pl-10 pr-4 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="vybe-btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm disabled:opacity-60"
        >
          <Send className="h-4 w-4" />
          {submitting ? 'Sending…' : 'Send Reset Link'}
        </button>
      </form>

      <Link
        to="/login"
        className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--vybe-muted)] transition hover:text-[var(--vybe-text)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
      </Link>
    </AuthLayout>
  );
}
