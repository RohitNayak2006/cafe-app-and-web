import React, { useState } from 'react';
import { ShieldAlert, Eye, EyeOff, Lock, CheckCircle2, AlertCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const ForcePasswordResetModal: React.FC = () => {
  const { completeMandatoryPasswordReset, restaurant, staff } = useApp();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 8) {
      setError('Your new password must be at least 8 characters long. Please choose a stronger password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Both password fields must match. Re-type your new password carefully and try again.');
      return;
    }

    setSubmitting(true);
    try {
      await completeMandatoryPasswordReset(newPassword);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not update your password. Check your connection and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-[#E8DDCF] overflow-hidden">
        <div
          className="p-5 text-white text-center"
          style={{
            background: `linear-gradient(135deg, ${restaurant.theme_colors.primary}, ${restaurant.theme_colors.secondary})`,
          }}
        >
          <div className="w-12 h-12 mx-auto mb-2.5 rounded-2xl bg-white/15 flex items-center justify-center">
            <ShieldAlert className="w-6 h-6 text-amber-200" />
          </div>
          <h2 className="text-xl font-bold">Set Your Personal Password</h2>
          <p className="text-xs text-white/85 mt-1">
            Welcome{staff?.full_name ? `, ${staff.full_name}` : ''}! For security, replace the predefined setup password before entering the console.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-stone-600 mb-1">
              New Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type={showNew ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
                autoFocus
                className="w-full pl-9 pr-10 py-3 rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-amber-600 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
                aria-label={showNew ? 'Hide password' : 'Show password'}
              >
                {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-stone-600 mb-1">
              Confirm New Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type={showConfirm ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your new password"
                className="w-full pl-9 pr-10 py-3 rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-amber-600 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
                aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
              >
                {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm disabled:opacity-60 transition active:scale-[0.99]"
            style={{ backgroundColor: restaurant.theme_colors.primary }}
          >
            <CheckCircle2 className="w-4 h-4" />
            {submitting ? 'Saving New Password...' : 'Save Password & Continue'}
          </button>

          <p className="text-[11px] text-stone-500 text-center">
            This popup cannot be skipped so your predefined setup password is never left active.
          </p>
        </form>
      </div>
    </div>
  );
};
