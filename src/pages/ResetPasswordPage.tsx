import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import { useToast } from '../contexts/ToastContext';

export default function ResetPasswordPage() {
  const { token } = useParams<{ token: string }>();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const { showToast } = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8 || !/\d/.test(password)) {
      setError('Password must be at least 8 characters and include at least one number.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/auth/reset-password', { token, password, confirmPassword });
      showToast(res.data.message || 'Password updated!', 'success');
      navigate('/login', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid or expired reset link.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-md mx-auto px-4 py-14">
      <div className="bg-white border border-[#E7E5E4] rounded-xl p-8">
        <h1 className="font-display text-3xl font-bold text-[#1C1917]">Choose New Password</h1>
        <p className="text-sm text-[#57534E] mt-1.5">
          Set a strong password with at least 8 characters and 1 number.
        </p>

        {error && (
          <div className="mt-5 flex items-start gap-2.5 rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-[#991B1B]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 mt-6">
          <div>
            <label htmlFor="reset-pass" className="block text-sm font-medium text-[#1C1917] mb-1.5">
              New Password
            </label>
            <input
              id="reset-pass"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E5E4] text-sm focus:outline-none focus:ring-2 focus:ring-[#C83222]"
            />
          </div>

          <div>
            <label htmlFor="reset-confirm" className="block text-sm font-medium text-[#1C1917] mb-1.5">
              Confirm New Password
            </label>
            <input
              id="reset-confirm"
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E5E4] text-sm focus:outline-none focus:ring-2 focus:ring-[#C83222]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 px-4 rounded-lg bg-[#C83222] hover:bg-[#A62618] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {submitting ? 'Updating Password...' : 'Update Password'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#57534E]">
          <Link to="/login" className="font-semibold text-[#C83222] hover:underline">
            Back to Sign In
          </Link>
        </p>
      </div>
    </main>
  );
}
