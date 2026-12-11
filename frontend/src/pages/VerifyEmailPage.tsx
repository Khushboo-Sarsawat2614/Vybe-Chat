import { useEffect, useState } from 'react';
import { CheckCircle2, ShieldAlert } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { AuthLayout } from '../components/auth/AuthLayout';
import { authApi } from '../services/authApi';

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Verifying your VYBE email token…');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Verification token is missing from the URL.');
      return;
    }

    authApi
      .verifyEmail(token)
      .then((msg) => {
        setStatus('success');
        setMessage(msg);
      })
      .catch((err: Error) => {
        setStatus('error');
        setMessage(err.message);
      });
  }, [token]);

  return (
    <AuthLayout
      eyebrow="EMAIL VERIFICATION"
      title={
        status === 'success'
          ? 'Email Verified'
          : status === 'error'
            ? 'Verification Issue'
            : 'Verifying Token…'
      }
      subtitle="Securing your account recovery & trust status."
    >
      <div className="py-4 text-center">
        {status === 'loading' && (
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-2 border-[var(--vybe-accent)] border-t-transparent" />
        )}
        {status === 'success' && (
          <CheckCircle2 className="mx-auto mb-4 h-11 w-11 text-emerald-400" />
        )}
        {status === 'error' && <ShieldAlert className="mx-auto mb-4 h-11 w-11 text-rose-400" />}

        <p className="text-sm text-[var(--vybe-muted)]">{message}</p>

        <div className="mt-6">
          <Link
            to="/dashboard"
            className="vybe-btn-primary inline-block rounded-xl px-6 py-2.5 text-sm"
          >
            Continue to Dashboard
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}
