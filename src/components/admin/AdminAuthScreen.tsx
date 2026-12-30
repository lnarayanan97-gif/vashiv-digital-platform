import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { BrandMark } from '../BrandMark.tsx';
import type { AdminAuthState } from '../../types.ts';

interface AdminAuthScreenProps {
  authState: AdminAuthState | null;
  onAuthenticated: (token: string, email: string) => void;
}

export const AdminAuthScreen: React.FC<AdminAuthScreenProps> = ({
  authState,
  onAuthenticated,
}) => {
  const needsSetup = !authState?.configured;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (needsSetup) {
      if (email.trim().length < 3) {
        setError('Please enter an administrator email or username.');
        return;
      }
      if (password.length < 10) {
        setError('Password must be at least 10 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    } else if (!password) {
      setError('Please enter your administrator password.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = needsSetup ? '/api/admin/setup' : '/api/admin/login';
      const payload = needsSetup
        ? { email: email.trim(), password, confirmPassword }
        : { email: email.trim(), password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        token?: string;
        adminEmail?: string;
        error?: string;
      };
      if (!res.ok || !data.token) {
        throw new Error(data.error || 'Authentication failed.');
      }
      onAuthenticated(data.token, data.adminEmail || email.trim() || 'admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to authenticate.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16 sm:py-24">
      <div className="rounded-2xl border border-white/[0.08] bg-[#0D1B2A] p-7 sm:p-8 shadow-2xl">
        <div className="flex items-center gap-3">
          <BrandMark className="h-9 w-9 shrink-0" />
          <div>
            <h1 className="font-display text-2xl font-bold text-white">
              {needsSetup ? 'Admin Account Setup' : 'Admin Sign In'}
            </h1>
            <p className="text-xs text-[#A7B3C5]">Vashiv Digital Management Portal</p>
          </div>
        </div>

        <p className="mt-4 text-sm text-[#A7B3C5] leading-relaxed">
          {needsSetup
            ? 'No administrator credentials are configured yet. Create your email or username and a strong password (10+ characters) to lock /admin, or set ADMIN_EMAIL and ADMIN_PASSWORD in server environment secrets.'
            : authState?.envOverride
              ? authState.envEmailRequired
                ? 'Sign in with your configured server ADMIN_EMAIL and ADMIN_PASSWORD credentials.'
                : 'Enter your administrator email or username and server-configured ADMIN_PASSWORD.'
              : 'Sign in with your registered administrator email or username and password.'}
        </p>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4" noValidate>
          <div>
            <label htmlFor="admin-email" className="block text-xs font-medium text-white mb-1.5">
              Administrator Email or Username
            </label>
            <input
              id="admin-email"
              type="text"
              required={needsSetup || Boolean(authState?.envEmailRequired)}
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@vashivdigital.online"
              className="w-full rounded-lg border border-white/10 bg-[#071426] px-3.5 py-2.5 text-sm text-white placeholder:text-[#A7B3C5]/50 focus:border-emerald-400 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-pw" className="block text-xs font-medium text-white mb-1.5">
              {needsSetup ? 'Create Password (10+ characters)' : 'Password'}
            </label>
            <input
              id="admin-pw"
              type="password"
              required
              autoComplete={needsSetup ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#071426] px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
            />
          </div>

          {needsSetup && (
            <div>
              <label htmlFor="admin-pw-confirm" className="block text-xs font-medium text-white mb-1.5">
                Confirm Password
              </label>
              <input
                id="admin-pw-confirm"
                type="password"
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#071426] px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
              />
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-lg border border-red-400/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-[#05121F] transition-colors hover:bg-emerald-400 disabled:opacity-60 cursor-pointer"
          >
            <Lock className="h-4 w-4" />
            {submitting
              ? 'Verifying...'
              : needsSetup
                ? 'Create & Lock Admin Account'
                : 'Sign In to Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
};
