import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Gift,
  KeyRound,
  LogOut,
  Mail,
  Phone,
  Receipt,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  User,
  UserRound,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { AuthOtpModal } from '../components/AuthOtpModal';
import { BillReceipt } from '../components/BillReceipt';
import { ErrorBanner } from '../components/ErrorBanner';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatCurrency } from '../lib/currency';
import { toActionableError } from '../lib/errors';
import { normalizePhone } from '../lib/phone';
import { isSupabaseConfigured } from '../lib/supabase';
import * as authService from '../services/authService';
import * as orderService from '../services/orderService';
import type { OrderStatus, PaymentStatus } from '../types/database';
import {
  DEFAULT_RESTAURANT_ID,
  DEFAULT_TABLE_NUMBER,
  type ActionableError,
  type OrderWithDetails,
} from '../types/domain';

interface PendingOtpChallenge {
  otpType: 'email' | 'email_change';
  targetEmail: string;
  nextName: string;
  syncEmail: boolean;
  nextEmail?: string;
  nextWhatsapp: string | null;
  clearWhatsapp: boolean;
  whatsappChanged: boolean;
}

function getOrderStatusBadge(status: OrderStatus): {
  label: string;
  classes: string;
} {
  switch (status) {
    case 'received':
      return {
        label: 'Received',
        classes: 'border-amber-200 bg-amber-50 text-amber-900',
      };
    case 'preparing':
      return {
        label: 'Preparing',
        classes: 'border-orange-200 bg-orange-50 text-orange-900',
      };
    case 'ready':
      return {
        label: 'Ready',
        classes: 'border-emerald-200 bg-emerald-50 text-emerald-800',
      };
    case 'served':
      return {
        label: 'Served',
        classes: 'border-emerald-300 bg-emerald-100 text-emerald-900',
      };
    case 'cancelled':
      return {
        label: 'Cancelled',
        classes: 'border-red-200 bg-red-50 text-red-800',
      };
  }
}

function getPaymentBadge(status: PaymentStatus): {
  label: string;
  classes: string;
} {
  switch (status) {
    case 'paid':
      return {
        label: 'Paid',
        classes: 'border-emerald-200 bg-emerald-50 text-emerald-800',
      };
    case 'failed':
      return {
        label: 'Payment Failed',
        classes: 'border-red-200 bg-red-50 text-red-800',
      };
    case 'payment_pending':
    default:
      return {
        label: 'Payment Pending',
        classes: 'border-amber-200 bg-amber-50 text-amber-900',
      };
  }
}

function formatOrderDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function AccountPage() {
  const {
    user,
    customer,
    coupon,
    loading: authLoading,
    refreshProfile,
    signOut,
  } = useAuth();
  const { activeTable, restaurant } = useCart();

  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Profile form state
  const [nameInput, setNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [whatsappInput, setWhatsappInput] = useState('');
  const [syncedCustomerKey, setSyncedCustomerKey] = useState<string | null>(null);
  const [verifiedAuthEmail, setVerifiedAuthEmail] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [profileError, setProfileError] = useState<ActionableError | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);

  // Fresh OTP verification state for email or WhatsApp changes
  const [pendingOtp, setPendingOtp] = useState<PendingOtpChallenge | null>(null);
  const [otpToken, setOtpToken] = useState('');
  const [verifyingOtp, setVerifyingOtp] = useState(false);

  // Past orders & bills state
  const [orders, setOrders] = useState<OrderWithDetails[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [ordersError, setOrdersError] = useState<ActionableError | null>(null);
  const [expandedBills, setExpandedBills] = useState<Record<string, boolean>>({});

  // Sync form inputs whenever persisted customer profile changes
  useEffect(() => {
    if (!customer) {
      setSyncedCustomerKey(null);
      setVerifiedAuthEmail(null);
      return;
    }
    const nextKey = `${customer.id}:${customer.updated_at}:${customer.name}:${customer.email}:${customer.whatsapp_number ?? ''}`;
    if (nextKey !== syncedCustomerKey) {
      setSyncedCustomerKey(nextKey);
      setNameInput(customer.name || '');
      setEmailInput(customer.email || '');
      setWhatsappInput(customer.whatsapp_number || '');
    }
  }, [customer, syncedCustomerKey]);

  const loadOrders = useCallback(async () => {
    if (!isSupabaseConfigured || !user || !customer) {
      setOrders([]);
      return;
    }

    setLoadingOrders(true);
    setOrdersError(null);
    try {
      const list = await orderService.fetchCustomerOrdersAndBills();
      setOrders(list);
    } catch (err) {
      setOrdersError(toActionableError(err, 'loading your past orders'));
    } finally {
      setLoadingOrders(false);
    }
  }, [user, customer]);

  useEffect(() => {
    if (!authLoading && user && customer) {
      void loadOrders();
    } else if (!user) {
      setOrders([]);
    }
  }, [authLoading, user, customer, loadOrders]);

  const menuLink = activeTable
    ? `/?restaurant=${encodeURIComponent(activeTable.restaurantId)}&table=${encodeURIComponent(activeTable.tableNumber)}`
    : `/?restaurant=${encodeURIComponent(DEFAULT_RESTAURANT_ID)}&table=${encodeURIComponent(DEFAULT_TABLE_NUMBER)}`;

  const currency = restaurant?.currency || 'INR';

  const handleSignOut = async () => {
    setProfileError(null);
    setSigningOut(true);
    try {
      await signOut();
      setPendingOtp(null);
      setOtpToken('');
      setVerifiedAuthEmail(null);
      setSyncedCustomerKey(null);
      setProfileSuccess(null);
      setOrders([]);
    } catch (err) {
      setProfileError(toActionableError(err, 'signing out'));
    } finally {
      setSigningOut(false);
    }
  };

  const handleSaveProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer) return;

    setProfileError(null);
    setProfileSuccess(null);

    const trimmedName = nameInput.trim();
    if (!trimmedName) {
      setProfileError({
        title: 'Name Required',
        whatWentWrong: 'Your display name cannot be empty.',
        whatToDoNext: 'Enter your full name and tap Save Profile.',
      });
      return;
    }

    const trimmedEmail = emailInput.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setProfileError({
        title: 'Valid Email Required',
        whatWentWrong: 'Please enter a valid email address.',
        whatToDoNext: 'Enter your email address (e.g., name@gmail.com).',
      });
      return;
    }

    let normalizedNextWhatsapp: string | null = null;
    if (whatsappInput.trim()) {
      try {
        normalizedNextWhatsapp = normalizePhone(whatsappInput);
        if (!normalizedNextWhatsapp) {
          throw new Error(
            'INVALID_PHONE: Enter a valid 10-digit mobile number or include a country code.'
          );
        }
      } catch (err) {
        setProfileError(toActionableError(err));
        return;
      }
    }

    let normalizedCurrentWhatsapp: string | null = null;
    try {
      normalizedCurrentWhatsapp = customer.whatsapp_number
        ? normalizePhone(customer.whatsapp_number)
        : null;
    } catch {
      normalizedCurrentWhatsapp = customer.whatsapp_number || null;
    }

    const currentCustomerEmail = customer.email.trim().toLowerCase();
    const currentAuthEmail = (
      verifiedAuthEmail ||
      user?.email ||
      currentCustomerEmail
    )
      .trim()
      .toLowerCase();

    const nameChanged = trimmedName !== customer.name.trim();
    const customerEmailNeedsSync = trimmedEmail !== currentCustomerEmail;
    const needsEmailChangeOtp =
      customerEmailNeedsSync && trimmedEmail !== currentAuthEmail;
    const whatsappChanged = normalizedNextWhatsapp !== normalizedCurrentWhatsapp;
    const clearWhatsapp =
      normalizedNextWhatsapp === null && normalizedCurrentWhatsapp !== null;

    if (!nameChanged && !customerEmailNeedsSync && !whatsappChanged) {
      setProfileSuccess('Your profile details are already up to date.');
      return;
    }

    setSavingProfile(true);
    try {
      // If neither a new unverified email nor a WhatsApp change is requested, save directly
      if (!needsEmailChangeOtp && !whatsappChanged) {
        await authService.updateProfile({
          name: trimmedName,
          email: customerEmailNeedsSync ? trimmedEmail : undefined,
        });
        await refreshProfile();
        setProfileSuccess(
          customerEmailNeedsSync
            ? 'Your verified email and profile details have been updated.'
            : 'Your name has been updated.'
        );
        return;
      }

      // Changing to an unverified email (with or without WhatsApp change) requires email_change OTP
      if (needsEmailChangeOtp) {
        await authService.requestEmailChange(trimmedEmail);
        setOtpToken('');
        setPendingOtp({
          otpType: 'email_change',
          targetEmail: trimmedEmail,
          nextName: trimmedName,
          syncEmail: true,
          nextEmail: trimmedEmail,
          nextWhatsapp: normalizedNextWhatsapp,
          clearWhatsapp,
          whatsappChanged,
        });
        return;
      }

      // Changing or clearing WhatsApp without an unverified email change requires fresh email OTP on currentAuthEmail
      await authService.sendEmailOtp(currentAuthEmail, false);
      setOtpToken('');
      setPendingOtp({
        otpType: 'email',
        targetEmail: currentAuthEmail,
        nextName: trimmedName,
        syncEmail: customerEmailNeedsSync,
        nextEmail: customerEmailNeedsSync ? trimmedEmail : undefined,
        nextWhatsapp: normalizedNextWhatsapp,
        clearWhatsapp,
        whatsappChanged: true,
      });
    } catch (err) {
      setProfileError(toActionableError(err, 'updating your profile'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleVerifyProfileOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingOtp) return;

    setProfileError(null);
    setProfileSuccess(null);
    setVerifyingOtp(true);

    try {
      await authService.verifyEmailOtp(
        pendingOtp.targetEmail,
        otpToken,
        pendingOtp.otpType
      );
      if (pendingOtp.otpType === 'email_change') {
        setVerifiedAuthEmail(pendingOtp.targetEmail);
      }
    } catch (err) {
      setProfileError(toActionableError(err, 'verifying email OTP'));
      setVerifyingOtp(false);
      return;
    }

    try {
      await authService.updateProfile({
        name: pendingOtp.nextName,
        email: pendingOtp.syncEmail ? pendingOtp.nextEmail : undefined,
        whatsappNumber: pendingOtp.clearWhatsapp ? null : pendingOtp.nextWhatsapp,
        clearWhatsapp: pendingOtp.clearWhatsapp,
      });
      await refreshProfile();
      setPendingOtp(null);
      setOtpToken('');
      setProfileSuccess(
        pendingOtp.syncEmail
          ? 'Your verified email and profile details have been updated.'
          : pendingOtp.clearWhatsapp
            ? 'WhatsApp number cleared and profile updated.'
            : 'WhatsApp number verified and updated. (Welcome coupon rules remain one per customer.)'
      );
    } catch (err) {
      // OTP succeeded (and auth.users.email may now be updated); refresh auth session
      // without clobbering edited form inputs, and exit OTP step so user can fix e.g. WHATSAPP_ALREADY_USED.
      await refreshProfile().catch(() => {});
      setPendingOtp(null);
      setOtpToken('');
      setProfileError(toActionableError(err, 'saving updated profile'));
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleResendProfileOtp = async () => {
    if (!pendingOtp) return;
    setProfileError(null);
    setVerifyingOtp(true);
    try {
      if (pendingOtp.otpType === 'email_change') {
        await authService.requestEmailChange(pendingOtp.targetEmail);
      } else {
        await authService.sendEmailOtp(pendingOtp.targetEmail, false);
      }
      setProfileSuccess(
        `A fresh 6-digit verification code was sent to ${pendingOtp.targetEmail}.`
      );
    } catch (err) {
      setProfileError(toActionableError(err, 'resending verification OTP'));
    } finally {
      setVerifyingOtp(false);
    }
  };

  const toggleBillPreview = (orderId: string) => {
    setExpandedBills((prev) => ({
      ...prev,
      [orderId]: !prev[orderId],
    }));
  };

  return (
    <main className="mx-auto w-full max-w-2xl space-y-5 px-4 py-5 pb-16 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to={menuLink}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E8DDD0] bg-white px-3.5 text-sm font-semibold text-[#2A1B12] transition hover:bg-[#F3E9DC]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Menu</span>
        </Link>

        {activeTable ? (
          <span className="inline-flex items-center rounded-full bg-[#5C3A21]/10 px-3 py-1 text-xs font-bold text-[#5C3A21]">
            Table #{activeTable.tableNumber}
          </span>
        ) : null}
      </div>

      <h1 className="font-serif text-2xl font-bold text-[#2A1B12]">
        Customer Account &amp; Orders
      </h1>

      {authLoading ? (
        <div className="space-y-4">
          <div className="h-40 animate-pulse rounded-3xl border border-[#E8DDD0] bg-white" />
          <div className="h-56 animate-pulse rounded-3xl border border-[#E8DDD0] bg-white" />
        </div>
      ) : !user || !customer ? (
        <section
          aria-label="Sign in to view account"
          className="rounded-3xl border border-[#E8DDD0] bg-white p-6 shadow-sm"
        >
          <div className="flex items-start gap-3.5">
            <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#5C3A21]/10 text-[#5C3A21]">
              <UserRound className="h-6 w-6" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 space-y-2">
              <h2 className="text-lg font-bold text-[#2A1B12]">
                {user && !customer
                  ? 'Finish Setting Up Your Cafe Profile'
                  : 'Sign In to View Orders & Profile'}
              </h2>
              <p className="text-sm leading-relaxed text-[#6E5849]">
                {user && !customer
                  ? 'Your email is verified! Add your name and phone number to access past orders, bills, and profile settings.'
                  : 'Verify with a quick 6-digit Email OTP to check past bills, manage your WhatsApp welcome offer, or track orders — your active table and cart stay saved.'}
              </p>

              <div className="flex flex-wrap gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={!isSupabaseConfigured}
                  onClick={() => setAuthModalOpen(true)}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-2xl bg-[#5C3A21] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#492D19] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {user && !customer
                    ? 'Complete Profile'
                    : 'Sign In / Register with Email OTP'}
                </button>
                <Link
                  to={menuLink}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-2xl border border-[#E8DDD0] bg-[#FAF5EE] px-4 py-3 text-sm font-semibold text-[#2A1B12] transition hover:bg-[#F3E9DC]"
                >
                  Return to Table Menu
                </Link>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <>
          {/* Profile Summary & 15% Welcome Coupon Card */}
          <section
            aria-label="Customer profile summary"
            className="rounded-3xl border border-[#E8DDD0] bg-white p-5 shadow-sm"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-extrabold text-[#2A1B12]">
                    {customer.name}
                  </h2>
                  {coupon && !coupon.used ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                      <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>15% Welcome Coupon Ready · {coupon.code}</span>
                    </span>
                  ) : coupon && coupon.used ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#E8DDD0] bg-[#FAF5EE] px-2.5 py-0.5 text-xs font-bold text-[#6E5849]">
                      <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>15% Welcome Coupon Used ({coupon.code})</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Welcome Coupon Not Claimed</span>
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-[#6E5849]">
                  <span className="inline-flex items-center gap-1">
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{customer.email}</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{customer.phone}</span>
                  </span>
                  {customer.whatsapp_number ? (
                    <span className="inline-flex items-center gap-1 font-medium text-[#5C3A21]">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>WhatsApp: {customer.whatsapp_number}</span>
                    </span>
                  ) : null}
                </div>
              </div>

              <button
                type="button"
                disabled={signingOut}
                onClick={() => void handleSignOut()}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#E8DDD0] bg-[#FAF5EE] px-4 text-xs font-bold text-[#2A1B12] transition hover:bg-[#F3E9DC] disabled:opacity-60"
              >
                <LogOut className="h-4 w-4 text-[#B85D3B]" aria-hidden="true" />
                <span>{signingOut ? 'Signing Out...' : 'Sign Out'}</span>
              </button>
            </div>
          </section>

          {/* Edit Profile Form */}
          <section
            aria-label="Edit profile"
            className="rounded-3xl border border-[#E8DDD0] bg-white p-5 shadow-sm"
          >
            <h2 className="text-base font-extrabold text-[#2A1B12]">
              Edit Profile Details
            </h2>

            <div className="mt-3 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950">
              <ShieldAlert
                className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]"
                aria-hidden="true"
              />
              <p>
                Changing your email or WhatsApp number requires a fresh email OTP
                verification. Updating your WhatsApp number never grants a second
                welcome coupon.
              </p>
            </div>

            {profileSuccess ? (
              <div
                role="status"
                className="mt-4 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-900"
              >
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
                <span>{profileSuccess}</span>
              </div>
            ) : null}

            {profileError ? (
              <ErrorBanner
                error={profileError}
                actionLabel={
                  profileError.code === 'WHATSAPP_ALREADY_USED'
                    ? 'Clear WhatsApp Field'
                    : undefined
                }
                onAction={
                  profileError.code === 'WHATSAPP_ALREADY_USED'
                    ? () => {
                        setWhatsappInput('');
                        setProfileError(null);
                      }
                    : undefined
                }
                onDismiss={() => setProfileError(null)}
                className="mt-4"
              />
            ) : null}

            {pendingOtp ? (
              <form onSubmit={handleVerifyProfileOtp} className="mt-4 space-y-4">
                <div className="rounded-2xl border border-[#E8DDD0] bg-[#FAF5EE] p-3.5 text-xs text-[#2A1B12]">
                  <p className="font-bold">
                    Verify Email OTP to Save Changes
                  </p>
                  <p className="mt-1 text-[#6E5849]">
                    Enter the verification code sent to{' '}
                    <span className="font-semibold text-[#2A1B12]">
                      {pendingOtp.targetEmail}
                    </span>
                    .
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="profile-otp-input"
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
                      id="profile-otp-input"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={8}
                      required
                      value={otpToken}
                      onChange={(e) => setOtpToken(e.target.value.replace(/\D/g, ''))}
                      placeholder="Enter OTP code"
                      className="min-h-[48px] w-full rounded-xl border border-[#E8DDD0] bg-white py-2.5 pl-10 pr-3.5 text-base font-bold tracking-[0.25em] text-[#2A1B12] placeholder:font-normal placeholder:tracking-normal placeholder:text-[#9A8577] focus:border-[#5C3A21] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="submit"
                    disabled={verifyingOtp}
                    className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-2xl bg-[#5C3A21] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#492D19] disabled:opacity-60"
                  >
                    {verifyingOtp ? 'Verifying...' : 'Verify OTP & Save Profile'}
                  </button>
                  <button
                    type="button"
                    disabled={verifyingOtp}
                    onClick={() => void handleResendProfileOtp()}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-2xl border border-[#E8DDD0] bg-white px-4 text-xs font-bold text-[#5C3A21] hover:bg-[#FAF5EE]"
                  >
                    Resend OTP
                  </button>
                  <button
                    type="button"
                    disabled={verifyingOtp}
                    onClick={() => {
                      setPendingOtp(null);
                      setOtpToken('');
                      setProfileError(null);
                    }}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-2xl border border-[#E8DDD0] bg-white px-4 text-xs font-semibold text-[#6E5849] hover:bg-[#FAF5EE]"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleSaveProfileSubmit} className="mt-4 space-y-3.5">
                <div>
                  <label
                    htmlFor="account-name"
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
                      id="account-name"
                      type="text"
                      required
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-[#E8DDD0] bg-white py-2.5 pl-10 pr-3.5 text-sm text-[#2A1B12] focus:border-[#5C3A21] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="account-email"
                    className="mb-1 block text-xs font-semibold text-[#6E5849]"
                  >
                    Email Address *
                  </label>
                  <div className="relative">
                    <Mail
                      className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#8C7362]"
                      aria-hidden="true"
                    />
                    <input
                      id="account-email"
                      type="email"
                      required
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-[#E8DDD0] bg-white py-2.5 pl-10 pr-3.5 text-sm text-[#2A1B12] focus:border-[#5C3A21] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label
                      htmlFor="account-whatsapp"
                      className="block text-xs font-semibold text-[#6E5849]"
                    >
                      WhatsApp Number
                    </label>
                    {whatsappInput.trim() ? (
                      <button
                        type="button"
                        onClick={() => setWhatsappInput('')}
                        className="inline-flex min-h-[44px] items-center px-2 text-xs font-bold text-[#B85D3B] underline"
                      >
                        Clear WhatsApp
                      </button>
                    ) : null}
                  </div>
                  <div className="relative">
                    <Sparkles
                      className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#D97706]"
                      aria-hidden="true"
                    />
                    <input
                      id="account-whatsapp"
                      type="tel"
                      value={whatsappInput}
                      onChange={(e) => setWhatsappInput(e.target.value)}
                      placeholder="Optional e.g. 9876543210"
                      className="min-h-[44px] w-full rounded-xl border border-[#E8DDD0] bg-white py-2.5 pl-10 pr-3.5 text-sm text-[#2A1B12] placeholder:text-[#9A8577] focus:border-[#5C3A21] focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-[#5C3A21] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#492D19] disabled:opacity-60"
                >
                  {savingProfile ? 'Preparing Verification...' : 'Save Profile'}
                </button>
              </form>
            )}
          </section>

          {/* Past Orders & Bills */}
          <section
            aria-label="Past orders and bills"
            className="space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Receipt className="h-5 w-5 text-[#5C3A21]" aria-hidden="true" />
                <h2 className="text-lg font-extrabold text-[#2A1B12]">
                  Past Orders &amp; Bills
                </h2>
              </div>

              <button
                type="button"
                disabled={loadingOrders}
                onClick={() => void loadOrders()}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E8DDD0] bg-white px-3.5 text-xs font-bold text-[#5C3A21] hover:bg-[#F3E9DC] disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadingOrders ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Refresh</span>
              </button>
            </div>

            {ordersError ? (
              <ErrorBanner
                error={ordersError}
                onRetry={() => void loadOrders()}
              />
            ) : null}

            {loadingOrders && orders.length === 0 ? (
              <div className="space-y-3">
                <div className="h-32 animate-pulse rounded-3xl border border-[#E8DDD0] bg-white" />
                <div className="h-32 animate-pulse rounded-3xl border border-[#E8DDD0] bg-white" />
              </div>
            ) : orders.length === 0 ? (
              <div className="rounded-3xl border border-[#E8DDD0] bg-white p-6 text-center shadow-sm">
                <p className="text-sm font-bold text-[#2A1B12]">
                  No past orders yet
                </p>
                <p className="mt-1 text-xs text-[#6E5849]">
                  Once you place your first table order, your live status and
                  digital bill receipts will appear here.
                </p>
                <Link
                  to={menuLink}
                  className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#5C3A21] px-5 text-xs font-bold text-white hover:bg-[#492D19]"
                >
                  Browse Menu
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {orders.map((entry) => {
                  const { order, items, bill } = entry;
                  const statusBadge = getOrderStatusBadge(order.status);
                  const paymentBadge = getPaymentBadge(order.payment_status);
                  const isBillOpen = Boolean(expandedBills[order.id]);

                  return (
                    <article
                      key={order.id}
                      data-testid={`account-order-card-${order.order_number}`}
                      className="rounded-3xl border border-[#E8DDD0] bg-white p-4 shadow-sm sm:p-5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-sm font-extrabold text-[#2A1B12]">
                              #{order.order_number}
                            </span>
                            <span className="rounded-full bg-[#FAF5EE] px-2.5 py-0.5 text-xs font-bold text-[#5C3A21]">
                              Table #{order.table_number}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[#6E5849]">
                            {formatOrderDate(order.created_at)}
                          </p>
                        </div>

                        <div className="flex flex-col items-end gap-1.5">
                          <div className="flex flex-wrap justify-end gap-1.5">
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusBadge.classes}`}
                            >
                              {statusBadge.label}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${paymentBadge.classes}`}
                            >
                              {paymentBadge.label}
                            </span>
                          </div>
                          <span className="text-base font-extrabold text-[#5C3A21]">
                            {formatCurrency(order.total, currency)}
                          </span>
                        </div>
                      </div>

                      {items.length > 0 ? (
                        <p className="mt-2.5 text-xs text-[#6E5849]">
                          {items
                            .map((item) => `${item.item_name} x ${item.quantity}`)
                            .join(', ')}
                        </p>
                      ) : null}

                      <div className="mt-3.5 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => toggleBillPreview(order.id)}
                          aria-expanded={isBillOpen}
                          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E8DDD0] bg-[#FAF5EE] px-3.5 text-xs font-bold text-[#2A1B12] transition hover:bg-[#F3E9DC]"
                        >
                          <Receipt className="h-4 w-4 text-[#5C3A21]" aria-hidden="true" />
                          <span>{isBillOpen ? 'Hide Bill' : 'View Bill'}</span>
                          {isBillOpen ? (
                            <ChevronUp className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>

                        <Link
                          to={`/orders/${order.id}`}
                          className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[#5C3A21] px-3.5 text-xs font-bold text-white transition hover:bg-[#492D19]"
                        >
                          Track / Help
                        </Link>
                      </div>

                      {isBillOpen ? (
                        <div className="mt-4">
                          <BillReceipt
                            order={order}
                            items={items}
                            bill={bill}
                            restaurant={restaurant}
                          />
                        </div>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      <AuthOtpModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={() => {
          void refreshProfile().then(() => loadOrders());
        }}
        initialTab="login"
        title="Sign In or Register"
        subtitle="Verify with a 6-digit Email OTP — your active table stays saved."
      />
    </main>
  );
}

export default AccountPage;
