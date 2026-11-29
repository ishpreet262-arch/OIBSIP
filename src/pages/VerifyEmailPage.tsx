import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import { useAuth } from '../contexts/AuthContext';

export default function VerifyEmailPage() {
  const { token } = useParams<{ token: string }>();
  const { refreshSession } = useAuth();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Verifying your email address...');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Verification token missing.');
      return;
    }

    api
      .get(`/auth/verify-email/${token}`)
      .then((res) => {
        setStatus('success');
        setMessage(res.data.message || 'Email verified successfully!');
        refreshSession();
      })
      .catch((err) => {
        setStatus('error');
        setMessage(getApiErrorMessage(err, 'Verification link is invalid or expired.'));
      });
  }, [token, refreshSession]);

  return (
    <main className="max-w-md mx-auto px-4 py-16">
      <div className="bg-white border border-[#E7E5E4] rounded-xl p-8 text-center space-y-4">
        {status === 'loading' && (
          <div className="w-8 h-8 border-2 border-[#C83222] border-t-transparent rounded-full animate-spin mx-auto" />
        )}
        {status === 'success' && (
          <CheckCircle2 className="w-10 h-10 text-emerald-700 mx-auto" aria-hidden="true" />
        )}
        {status === 'error' && (
          <AlertCircle className="w-10 h-10 text-[#B91C1C] mx-auto" aria-hidden="true" />
        )}

        <h1 className="font-display text-2xl font-bold text-[#1C1917]">
          {status === 'success'
            ? 'Email Verified'
            : status === 'error'
            ? 'Verification Failed'
            : 'Verifying...'}
        </h1>
        <p className="text-sm text-[#57534E]">{message}</p>

        <div className="pt-2">
          <Link
            to="/dashboard"
            className="inline-block px-6 py-2.5 rounded-lg bg-[#C83222] text-white text-sm font-semibold"
          >
            Go to Dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}
