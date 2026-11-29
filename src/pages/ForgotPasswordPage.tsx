import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sentMessage, setSentMessage] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      setSentMessage(res.data.message);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to send reset link.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-md mx-auto px-4 py-14">
      <div className="bg-white border border-[#E7E5E4] rounded-xl p-8">
        <h1 className="font-display text-3xl font-bold text-[#1C1917]">Reset Password</h1>
        <p className="text-sm text-[#57534E] mt-1.5">
          Enter your email address and we will send you an expiring password-reset link.
        </p>

        {error && (
          <div className="mt-5 flex items-start gap-2.5 rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-[#991B1B]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {sentMessage ? (
          <div className="mt-6 rounded-lg bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-900 space-y-2">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              <span>Check your inbox</span>
            </div>
            <p>{sentMessage}</p>
            <Link to="/login" className="inline-block text-xs font-semibold text-[#C83222] hover:underline pt-1">
              Return to Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 mt-6">
            <div>
              <label htmlFor="forgot-email" className="block text-sm font-medium text-[#1C1917] mb-1.5">
                Email Address
              </label>
              <input
                id="forgot-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E5E4] text-sm focus:outline-none focus:ring-2 focus:ring-[#C83222]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-lg bg-[#1C1917] hover:bg-[#C83222] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {submitting ? 'Sending Reset Link...' : 'Send Reset Link'}
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-[#57534E]">
          Remembered your password?{' '}
          <Link to="/login" className="font-semibold text-[#C83222] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
