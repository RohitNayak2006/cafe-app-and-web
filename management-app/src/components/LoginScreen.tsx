import React, { useState } from 'react';
import { Coffee, ChefHat, Crown, ConciergeBell, Lock, Mail, AlertCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { StaffRole } from '../types';

const ROLE_CARDS: { role: StaffRole; title: string; desc: string; icon: React.ReactNode }[] = [
  {
    role: 'owner',
    title: 'Owner',
    desc: 'Full access: live orders, menu, QR codes, payments, sales & appearance.',
    icon: <Crown className="h-5 w-5" />,
  },
  {
    role: 'kitchen',
    title: 'Kitchen',
    desc: 'Live order queue with audio alerts & received → preparing → ready controls.',
    icon: <ChefHat className="h-5 w-5" />,
  },
  {
    role: 'waiter',
    title: 'Waiter',
    desc: 'Tables, waiter call alerts, order serving, complaints & cash/card settlement.',
    icon: <ConciergeBell className="h-5 w-5" />,
  },
];

export const LoginScreen: React.FC = () => {
  const { isDemoMode, restaurant, signInWithPassword, signInDemoRole, error, clearError, loading } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearError();
    if (!email.trim() || !password.trim()) {
      setLocalError('Enter both your staff email and password to continue.');
      return;
    }
    try {
      await signInWithPassword(email.trim(), password);
    } catch {
      // Error surfaced via context
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#FAF5EE]">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-[#E8DDCF] overflow-hidden">
        <div
          className="p-6 text-white text-center"
          style={{ background: `linear-gradient(135deg, ${restaurant.theme_colors.primary}, ${restaurant.theme_colors.secondary})` }}
        >
          <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-white/15 backdrop-blur flex items-center justify-center">
            <Coffee className="w-8 h-8 text-amber-200" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">{restaurant.name}</h1>
          <p className="text-sm text-white/85 mt-1">Staff Management App · Owner, Kitchen & Waiter</p>
        </div>

        <div className="p-6 space-y-5">
          {(localError || error) && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{localError || error}</span>
            </div>
          )}

          {isDemoMode && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs leading-relaxed">
              <strong>Local Preview Mode:</strong> Add your shared Supabase URL and public anon key in{' '}
              <code className="bg-amber-100 px-1 rounded">.env</code> when ready. You can preview every role right now below.
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-stone-600 mb-1">
                Staff Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@boccacafe.in"
                  className="w-full pl-9 pr-3 py-3 rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-amber-600 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-stone-600 mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3 py-3 rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-amber-600 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl text-white font-semibold text-sm shadow-sm transition active:scale-[0.99] disabled:opacity-60"
              style={{ backgroundColor: restaurant.theme_colors.primary }}
            >
              {loading ? 'Signing in...' : 'Sign In with Email & Password'}
            </button>
          </form>

          {isDemoMode && (
            <div className="pt-3 border-t border-stone-200 space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-stone-500 text-center">
                Quick Role Preview (Test Each Role)
              </p>
              <div className="space-y-2">
                {ROLE_CARDS.map((card) => (
                  <button
                    key={card.role}
                    type="button"
                    onClick={() => signInDemoRole(card.role)}
                    className="w-full flex items-center gap-3 p-3 rounded-2xl border border-stone-200 hover:border-amber-600 hover:bg-amber-50/50 text-left transition"
                  >
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: restaurant.theme_colors.secondary }}
                    >
                      {card.icon}
                    </div>
                    <div>
                      <div className="font-semibold text-sm text-stone-900">Enter as {card.title}</div>
                      <div className="text-xs text-stone-500">{card.desc}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
