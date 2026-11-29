import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Shield } from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';

export default function AdminLoginPage() {
  const [needsSetup, setNeedsSetup] = useState<boolean | null>(null);
  const [fullName, setFullName] = useState('Head Kitchen Administrator');
  const [email, setEmail] = useState('admin@fornacepizza.com');
  const [phone, setPhone] = useState('+91 9876543210');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const { user, adminLogin, bootstrapAdmin } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (user?.role === 'admin') {
      navigate('/admin', { replace: true });
      return;
    }
    api
      .get('/admin/bootstrap-status')
      .then((res) => setNeedsSetup(Boolean(res.data.needsSetup)))
      .catch(() => setNeedsSetup(false));
  }, [user, navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await adminLogin(email, password);
      showToast('Signed in to Kitchen Operations.', 'success');
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid administrator credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleBootstrap = async (e: React.FormEvent) => {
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
      await bootstrapAdmin({ fullName, email, phone, password, confirmPassword });
      showToast('Administrator account initialized!', 'success');
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to initialize administrator.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#141210] text-[#FAF8F5] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-[#1C1917] border border-[#292524] rounded-xl p-8">
        <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold">
          <Shield className="w-4 h-4" aria-hidden="true" />
          <span>Fornace Kitchen Operations</span>
        </div>

        {needsSetup === null ? (
          <div className="py-12 flex justify-center">
            <div className="w-6 h-6 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : needsSetup ? (
          <>
            <h1 className="font-display text-2xl font-bold mt-2">
              Initialize First Administrator
            </h1>
            <p className="text-sm text-[#A8A29E] mt-1.5">
              No administrator account exists yet. Set up the first secure admin account below; this
              setup locks permanently once claimed.
            </p>

            {error && (
              <div className="mt-4 flex items-start gap-2 rounded-lg bg-red-950/60 border border-red-800 p-3 text-sm text-red-200">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleBootstrap} className="space-y-4 mt-6">
              <div>
                <label htmlFor="admin-setup-name" className="block text-xs font-medium text-[#D6D3D1] mb-1">
                  Administrator Name
                </label>
                <input
                  id="admin-setup-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#141210] border border-[#44403C] text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label htmlFor="admin-setup-email" className="block text-xs font-medium text-[#D6D3D1] mb-1">
                  Administrator Email
                </label>
                <input
                  id="admin-setup-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#141210] border border-[#44403C] text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label htmlFor="admin-setup-phone" className="block text-xs font-medium text-[#D6D3D1] mb-1">
                  Phone Number
                </label>
                <input
                  id="admin-setup-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#141210] border border-[#44403C] text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label htmlFor="admin-setup-pass" className="block text-xs font-medium text-[#D6D3D1] mb-1">
                  Password (8+ chars, 1 number)
                </label>
                <input
                  id="admin-setup-pass"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#141210] border border-[#44403C] text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label htmlFor="admin-setup-confirm" className="block text-xs font-medium text-[#D6D3D1] mb-1">
                  Confirm Password
                </label>
                <input
                  id="admin-setup-confirm"
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#141210] border border-[#44403C] text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-4 rounded-lg bg-[#C83222] hover:bg-[#A62618] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {submitting ? 'Creating Admin...' : 'Initialize Administrator'}
              </button>
            </form>
          </>
        ) : (
          <>
            <h1 className="font-display text-2xl font-bold mt-2">Administrator Sign In</h1>
            <p className="text-sm text-[#A8A29E] mt-1.5">
              Restricted to authorized kitchen managers and inventory supervisors.
            </p>

            {error && (
              <div className="mt-4 flex items-start gap-2 rounded-lg bg-red-950/60 border border-red-800 p-3 text-sm text-red-200">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4 mt-6">
              <div>
                <label htmlFor="admin-login-email" className="block text-xs font-medium text-[#D6D3D1] mb-1">
                  Admin Email
                </label>
                <input
                  id="admin-login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#141210] border border-[#44403C] text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label htmlFor="admin-login-pass" className="block text-xs font-medium text-[#D6D3D1] mb-1">
                  Password
                </label>
                <input
                  id="admin-login-pass"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#141210] border border-[#44403C] text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-4 rounded-lg bg-[#C83222] hover:bg-[#A62618] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {submitting ? 'Authenticating...' : 'Sign In to Admin'}
              </button>
            </form>
          </>
        )}

        <div className="mt-6 pt-5 border-t border-[#292524] text-center">
          <Link to="/" className="text-xs text-[#A8A29E] hover:text-white transition-colors">
            ← Return to Customer Storefront
          </Link>
        </div>
      </div>
    </main>
  );
}
