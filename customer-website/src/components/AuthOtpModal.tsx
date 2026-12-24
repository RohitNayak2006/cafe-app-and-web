import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Gift,
  KeyRound,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { toActionableError } from '../lib/errors';
import { normalizePhone } from '../lib/phone';
import { isSupabaseConfigured } from '../lib/supabase';
import * as authService from '../services/authService';
import {
  fetchPrivacyPolicy,
  recordPrivacyConsent,
} from '../services/offersService';
import type { PrivacyPolicyRow } from '../types/database';
import { DEFAULT_RESTAURANT_ID, type ActionableError } from '../types/domain';
import { ErrorBanner } from './ErrorBanner';

export interface AuthOtpModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  initialTab?: 'register' | 'login';
  title?: string;
  subtitle?: string;
}

type ModalTab = 'register' | 'login';
type ModalStep = 'form' | 'otp' | 'complete_profile';

export function AuthOtpModal({
  isOpen,
  onClose,
  onSuccess,
  initialTab = 'register',
  title = 'Verify Your Table Order',
  subtitle = 'Quick email OTP verification — no passwords to remember.',
}: AuthOtpModalProps) {
  const { user, customer, refreshProfile } = useAuth();
  const { activeTable } = useCart();

  const [tab, setTab] = useState<ModalTab>(initialTab);
  const [step, setStep] = useState<ModalStep>('form');

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [otpToken, setOtpToken] = useState('');
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [whatsappOptIn, setWhatsappOptIn] = useState(true);
  const [policy, setPolicy] = useState<PrivacyPolicyRow | null>(null);
  const [showPolicyViewer, setShowPolicyViewer] = useState(false);

  const [busy, setBusy] = useState(false);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [error, setError] = useState<ActionableError | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;
    if (!justOpened) return;

    setError(null);
    setInfoMessage(null);
    setOtpToken('');
    setShowPolicyViewer(false);

    if (isSupabaseConfigured) {
      const restId = activeTable?.restaurantId || DEFAULT_RESTAURANT_ID;
      void fetchPrivacyPolicy(restId).then((loaded) => {
        if (loaded) setPolicy(loaded);
      });
    }

    if (user && !customer) {
      setTab('register');
      setStep('complete_profile');
      if (user.email) {
        setEmail((prev) => prev || user.email || '');
      }
    } else {
      setTab(initialTab);
      setStep('form');
    }
  }, [isOpen, initialTab, user, customer]);

  if (!isOpen) {
    return null;
  }

  const handleTabSwitch = (nextTab: ModalTab) => {
    setTab(nextTab);
    setStep('form');
    setOtpToken('');
    setError(null);
    setInfoMessage(null);
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError({
        title: 'Valid Email Required',
        whatWentWrong: 'Please enter a valid email address.',
        whatToDoNext: 'Enter your email address so we can send a 6-digit OTP code.',
      });
      return;
    }

    if (tab === 'register') {
      if (!name.trim()) {
        setError({
          title: 'Name Required',
          whatWentWrong: 'Please enter your full name.',
          whatToDoNext: 'Type your name so our staff knows who to call for your order.',
        });
        return;
      }

      if (!acceptedPrivacy) {
        setError({
          title: 'Privacy Policy Agreement Required',
          whatWentWrong: 'Please accept the store Privacy Policy before registering.',
          whatToDoNext:
            'Tick the Privacy Policy checkbox below (tap "View Privacy Policy" to read it) and try again.',
        });
        return;
      }

      try {
        const normalizedPhone = normalizePhone(phone);
        if (!normalizedPhone) {
          throw new Error('INVALID_PHONE');
        }
        if (whatsappNumber.trim()) {
          normalizePhone(whatsappNumber);
        }
      } catch (err) {
        setError(toActionableError(err));
        return;
      }
    }

    setBusy(true);
    try {
      await authService.sendEmailOtp(cleanEmail, tab === 'register');
      setStep('otp');
      setInfoMessage(
        `We sent a verification code to ${cleanEmail}. Check your inbox or spam folder.`
      );
    } catch (err) {
      setError(toActionableError(err, 'sending verification OTP'));
    } finally {
      setBusy(false);
    }
  };

  const handleResendOtp = async () => {
    setError(null);
    setInfoMessage(null);
    setBusy(true);
    try {
      await authService.sendEmailOtp(email.trim().toLowerCase(), tab === 'register');
      setInfoMessage(`A fresh verification code was sent to ${email.trim().toLowerCase()}.`);
    } catch (err) {
      setError(toActionableError(err, 'resending verification OTP'));
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setBusy(true);

    const cleanEmail = email.trim().toLowerCase();

    try {
      await authService.verifyEmailOtp(cleanEmail, otpToken, 'email');
    } catch (err) {
      setError(toActionableError(err, 'verifying OTP'));
      setBusy(false);
      return;
    }

    if (tab === 'login') {
      try {
        const snapshot = await authService.fetchCustomerProfileAndCoupon();
        await refreshProfile();
        if (snapshot.customer) {
          onSuccess?.();
          onClose();
        } else {
          setStep('complete_profile');
          setInfoMessage(
            'Your email is verified! Add your name and phone number once to finish setting up your profile.'
          );
        }
      } catch (err) {
        setError(toActionableError(err, 'loading your profile'));
      } finally {
        setBusy(false);
      }
      return;
    }

    try {
      await authService.completeRegistration(
        name,
        phone,
        cleanEmail,
        whatsappNumber.trim() || null
      );
      await recordPrivacyConsent(
        policy?.version || '1.0',
        Boolean(whatsappNumber.trim() && whatsappOptIn)
      ).catch(() => undefined);
      await refreshProfile();
      onSuccess?.();
      onClose();
    } catch (err) {
      // Partial-failure recovery: OTP is already verified, keep user on profile step
      // so they can edit/clear WhatsApp without re-verifying OTP.
      setStep('complete_profile');
      setInfoMessage(
        'Your email OTP is already verified. Fix the highlighted detail below and save to continue — no second OTP needed.'
      );
      setError(toActionableError(err, 'completing registration'));
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);

    try {
      const activeEmail = (email || user?.email || '').trim().toLowerCase();
      if (whatsappNumber.trim()) {
        normalizePhone(whatsappNumber);
      }
      await authService.completeRegistration(
        name,
        phone,
        activeEmail,
        whatsappNumber.trim() || null
      );
      await recordPrivacyConsent(
        policy?.version || '1.0',
        Boolean(whatsappNumber.trim() && whatsappOptIn)
      ).catch(() => undefined);
      await refreshProfile();
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(toActionableError(err, 'saving your profile'));
    } finally {
      setBusy(false);
    }
  };

  const isWhatsappDuplicateError = error?.code === 'WHATSAPP_ALREADY_USED';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-otp-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-[#FAF5EE] p-5 shadow-2xl sm:rounded-3xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2
              id="auth-otp-modal-title"
              className="text-lg font-bold text-[#2A1B12]"
            >
              {title}
            </h2>
            <p className="mt-0.5 text-xs text-[#6E5849]">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#E8DDD0] bg-white text-[#2A1B12] hover:bg-[#F3E9DC]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {!isSupabaseConfigured ? (
          <ErrorBanner
            error={toActionableError('SUPABASE_NOT_CONFIGURED')}
            className="mb-4"
          />
        ) : null}

        {step !== 'complete_profile' ? (
          <div
            className="mb-4 grid grid-cols-2 gap-1.5 rounded-2xl border border-[#E8DDD0] bg-white p-1"
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'register'}
              onClick={() => handleTabSwitch('register')}
              className={`min-h-[44px] rounded-xl px-3 text-sm font-bold transition ${
                tab === 'register'
                  ? 'bg-[#5C3A21] text-white shadow-sm'
                  : 'text-[#6E5849] hover:text-[#2A1B12]'
              }`}
            >
              Register
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'login'}
              onClick={() => handleTabSwitch('login')}
              className={`min-h-[44px] rounded-xl px-3 text-sm font-bold transition ${
                tab === 'login'
                  ? 'bg-[#5C3A21] text-white shadow-sm'
                  : 'text-[#6E5849] hover:text-[#2A1B12]'
              }`}
            >
              Login
            </button>
          </div>
        ) : null}

        {tab === 'register' && step !== 'otp' ? (
          <div className="mb-4 flex items-start gap-3 rounded-2xl border border-amber-300/80 bg-amber-50 p-3.5 text-amber-950">
            <Gift className="mt-0.5 h-5 w-5 shrink-0 text-[#D97706]" aria-hidden="true" />
            <div className="text-xs leading-relaxed">
              <span className="font-bold">15% First-Order Welcome Offer:</span>{' '}
              Add an optional WhatsApp number below to unlock a one-time 15%
              welcome coupon on your first order.
            </div>
          </div>
        ) : null}

        {infoMessage ? (
          <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-900">
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            <span>{infoMessage}</span>
          </div>
        ) : null}

        {error ? (
          <ErrorBanner
            error={error}
            actionLabel={
              error.code === 'ACCOUNT_NOT_FOUND'
                ? 'Switch to Register'
                : isWhatsappDuplicateError
                  ? 'Clear WhatsApp Field'
                  : undefined
            }
            onAction={
              error.code === 'ACCOUNT_NOT_FOUND'
                ? () => handleTabSwitch('register')
                : isWhatsappDuplicateError
                  ? () => {
                      setWhatsappNumber('');
                      setError(null);
                    }
                  : undefined
            }
            onDismiss={() => setError(null)}
            className="mb-4"
          />
        ) : null}

        {step === 'form' ? (
          <form onSubmit={handleSendOtp} className="space-y-3.5">
            {tab === 'register' ? (
              <>
                <div>
                  <label
                    htmlFor="auth-name"
                    className="mb-1 block text-xs font-semibold text-[#6E5849]"
                  >
                    Full Name *
                  </label>
                  <div className="relative">
                    <User
                      className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#8C7362]"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Aarav Patnaik"
                      className="min-h-[44px] w-full rounded-xl border border-[#E8DDD0] bg-white py-2.5 pl-10 pr-3.5 text-sm text-[#2A1B12] placeholder:text-[#9A8577] focus:border-[#5C3A21] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="auth-phone"
                    className="mb-1 block text-xs font-semibold text-[#6E5849]"
                  >
                    Mobile Phone *
                  </label>
                  <div className="relative">
                    <Phone
                      className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#8C7362]"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="9876543210"
                      className="min-h-[44px] w-full rounded-xl border border-[#E8DDD0] bg-white py-2.5 pl-10 pr-3.5 text-sm text-[#2A1B12] placeholder:text-[#9A8577] focus:border-[#5C3A21] focus:outline-none"
                    />
                  </div>
                </div>
              </>
            ) : null}

            <div>
              <label
                htmlFor="auth-email"
                className="mb-1 block text-xs font-semibold text-[#6E5849]"
              >
                Email / Gmail Address *
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#8C7362]"
                  aria-hidden="true"
                />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@gmail.com"
                  className="min-h-[44px] w-full rounded-xl border border-[#E8DDD0] bg-white py-2.5 pl-10 pr-3.5 text-sm text-[#2A1B12] placeholder:text-[#9A8577] focus:border-[#5C3A21] focus:outline-none"
                />
              </div>
            </div>

            {tab === 'register' ? (
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="auth-whatsapp"
                    className="mb-1 block text-xs font-semibold text-[#6E5849]"
                  >
                    WhatsApp Number (Optional — 15% Welcome Coupon)
                  </label>
                  <div className="relative">
                    <Sparkles
                      className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#D97706]"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-whatsapp"
                      type="tel"
                      value={whatsappNumber}
                      onChange={(e) => setWhatsappNumber(e.target.value)}
                      placeholder="Optional e.g. 9876543210"
                      className="min-h-[44px] w-full rounded-xl border border-[#E8DDD0] bg-white py-2.5 pl-10 pr-3.5 text-sm text-[#2A1B12] placeholder:text-[#9A8577] focus:border-[#5C3A21] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-2 rounded-2xl border border-[#E8DDD0] bg-white p-3 text-xs text-[#2A1B12]">
                  <label className="flex cursor-pointer items-start gap-2.5">
                    <input
                      id="auth-privacy-checkbox"
                      type="checkbox"
                      checked={acceptedPrivacy}
                      onChange={(e) => setAcceptedPrivacy(e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-[#5C3A21]"
                    />
                    <span className="leading-snug">
                      I agree to the{' '}
                      <button
                        type="button"
                        onClick={() => setShowPolicyViewer(true)}
                        className="font-bold text-[#5C3A21] underline"
                      >
                        Privacy Policy{policy ? ` (v${policy.version})` : ''}
                      </button>{' '}
                      for table orders, Email OTP verification, and digital bills. *
                    </span>
                  </label>

                  <label className="flex cursor-pointer items-start gap-2.5 text-[#6E5849]">
                    <input
                      id="auth-whatsapp-optin"
                      type="checkbox"
                      checked={whatsappOptIn}
                      onChange={(e) => setWhatsappOptIn(e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-[#5C3A21]"
                    />
                    <span className="leading-snug">
                      Optional: Send me cafe offers &amp; polite visit reminders on WhatsApp. I can opt out anytime.
                    </span>
                  </label>
                </div>
              </div>
            ) : null}

            <button
              type="submit"
              disabled={busy || !isSupabaseConfigured}
              className="inline-flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-[#5C3A21] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#492D19] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy
                ? 'Sending OTP...'
                : tab === 'register'
                  ? 'Send Email OTP & Continue'
                  : 'Send Login OTP'}
            </button>
          </form>
        ) : step === 'otp' ? (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div>
              <label
                htmlFor="auth-otp-code"
                className="mb-1 block text-xs font-semibold text-[#6E5849]"
              >
                Email OTP Code (6–8 digits)
              </label>
              <div className="relative">
                <KeyRound
                  className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#8C7362]"
                  aria-hidden="true"
                />
                <input
                  id="auth-otp-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={8}
                  required
                  value={otpToken}
                  onChange={(e) => setOtpToken(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter OTP code"
                  className="min-h-[48px] w-full rounded-xl border border-[#E8DDD0] bg-white py-2.5 pl-10 pr-3.5 text-base font-bold tracking-[0.25em] text-[#2A1B12] placeholder:tracking-normal placeholder:font-normal placeholder:text-[#9A8577] focus:border-[#5C3A21] focus:outline-none"
                />
              </div>
              <p className="mt-1.5 text-[11px] leading-snug text-[#6E5849]">
                Received a sign-in link instead of digits? Ask the cafe admin to set Supabase Email Templates (<em>Magic Link</em> &amp; <em>Confirm Signup</em>) to display <code className="rounded bg-[#EFE5D8] px-1">{'{{ .Token }}'}</code>.
              </p>
            </div>

            <button
              type="submit"
              disabled={busy || !isSupabaseConfigured}
              className="inline-flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-[#5C3A21] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#492D19] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? 'Verifying...' : 'Verify OTP & Continue'}
            </button>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setStep('form');
                  setError(null);
                  setInfoMessage(null);
                }}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#E8DDD0] bg-white px-3.5 text-xs font-semibold text-[#2A1B12] hover:bg-[#F3E9DC]"
              >
                Edit Details
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleResendOtp}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#E8DDD0] bg-white px-3.5 text-xs font-semibold text-[#5C3A21] hover:bg-[#F3E9DC]"
              >
                Resend OTP
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleCompleteProfile} className="space-y-3.5">
            <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-xs">
              <span className="font-semibold text-emerald-800">
                Verified Email: {email || user?.email}
              </span>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800">
                OTP Verified
              </span>
            </div>

            <div>
              <label
                htmlFor="complete-name"
                className="mb-1 block text-xs font-semibold text-[#6E5849]"
              >
                Full Name *
              </label>
              <input
                id="complete-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aarav Patnaik"
                className="min-h-[44px] w-full rounded-xl border border-[#E8DDD0] bg-white px-3.5 py-2.5 text-sm text-[#2A1B12] focus:border-[#5C3A21] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="complete-phone"
                className="mb-1 block text-xs font-semibold text-[#6E5849]"
              >
                Mobile Phone *
              </label>
              <input
                id="complete-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9876543210"
                className="min-h-[44px] w-full rounded-xl border border-[#E8DDD0] bg-white px-3.5 py-2.5 text-sm text-[#2A1B12] focus:border-[#5C3A21] focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label
                  htmlFor="complete-whatsapp"
                  className="block text-xs font-semibold text-[#6E5849]"
                >
                  WhatsApp Number (Optional)
                </label>
                {whatsappNumber.trim() ? (
                  <button
                    type="button"
                    onClick={() => {
                      setWhatsappNumber('');
                      setError(null);
                    }}
                    className="min-h-[44px] px-2 text-xs font-semibold text-[#B85D3B] underline"
                  >
                    Clear WhatsApp
                  </button>
                ) : null}
              </div>
              <input
                id="complete-whatsapp"
                type="tel"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="Leave blank to continue without coupon"
                className="min-h-[44px] w-full rounded-xl border border-[#E8DDD0] bg-white px-3.5 py-2.5 text-sm text-[#2A1B12] focus:border-[#5C3A21] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={busy || !isSupabaseConfigured}
              className="inline-flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-[#5C3A21] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#492D19] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? 'Saving Profile...' : 'Save Profile & Continue'}
            </button>
          </form>
        )}
      </div>

      {showPolicyViewer ? (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Privacy Policy"
        >
          <div className="flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E8DDD0] bg-[#FAF5EE] px-5 py-3.5">
              <div className="flex items-center gap-2 text-sm font-extrabold text-[#2A1B12]">
                <ShieldCheck className="h-4 w-4 text-[#5C3A21]" aria-hidden="true" />
                <span>{policy?.title || 'Privacy Policy'}</span>
              </div>
              <button
                type="button"
                onClick={() => setShowPolicyViewer(false)}
                aria-label="Close privacy policy"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E8DDD0] bg-white text-[#2A1B12]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto whitespace-pre-wrap p-5 text-xs leading-relaxed text-[#4B382B]">
              {policy?.content_markdown ||
                'We collect only your name, phone, verified email, optional WhatsApp number, and order history to serve your table orders, provide digital bills, and send optional offers if you consent. We never sell your data or store card/UPI PIN details. Reply STOP on WhatsApp or update your Account settings anytime to opt out.'}
            </div>
            <div className="border-t border-[#E8DDD0] p-4">
              <button
                type="button"
                onClick={() => {
                  setAcceptedPrivacy(true);
                  setShowPolicyViewer(false);
                }}
                className="min-h-[44px] w-full rounded-2xl bg-[#5C3A21] px-4 py-2.5 text-sm font-bold text-white"
              >
                Accept &amp; Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
