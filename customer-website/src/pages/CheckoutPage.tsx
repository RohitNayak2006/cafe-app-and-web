import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  CheckCircle2,
  CreditCard,
  Gift,
  Lock,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tag,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { AuthOtpModal } from '../components/AuthOtpModal';
import { BillReceipt } from '../components/BillReceipt';
import { ErrorBanner } from '../components/ErrorBanner';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatCurrency } from '../lib/currency';
import { toActionableError } from '../lib/errors';
import { isSupabaseConfigured } from '../lib/supabase';
import * as menuService from '../services/menuService';
import * as offersService from '../services/offersService';
import * as orderService from '../services/orderService';
import { placeholderPaymentAdapter } from '../services/payment';
import type { OfferRow, PaymentMethod } from '../types/database';
import {
  DEFAULT_RESTAURANT_ID,
  DEFAULT_TABLE_NUMBER,
  type ActionableError,
  type OrderWithDetails,
} from '../types/domain';

export function getPendingOrderStorageKey(
  restaurantId: string,
  tableNumber: string
): string {
  return `bocca_pending_order:${restaurantId}:${tableNumber}`;
}

function readPendingOrderId(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const val = window.sessionStorage.getItem(key);
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

function savePendingOrderId(key: string, orderId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(key, orderId);
  } catch {
    // Ignore storage quota errors
  }
}

function clearPendingOrderId(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Ignore storage quota errors
  }
}

export function CheckoutPage() {
  const {
    activeTable,
    restaurant,
    setRestaurant,
    cart,
    setKitchenNote,
    clearCart,
    subtotal,
  } = useCart();
  const {
    user,
    customer,
    activeCoupon,
    loading: authLoading,
    refreshProfile,
  } = useAuth();

  const restaurantId =
    activeTable?.restaurantId || cart.restaurantId || DEFAULT_RESTAURANT_ID;
  const tableNumber =
    activeTable?.tableNumber || cart.tableNumber || DEFAULT_TABLE_NUMBER;
  const tableId = activeTable?.tableId || cart.tableId || '';
  const pendingStorageKey = getPendingOrderStorageKey(restaurantId, tableNumber);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('upi');
  const [simulatorOutcome, setSimulatorOutcome] = useState<'handoff' | 'fail'>(
    'handoff'
  );

  const [restoringPending, setRestoringPending] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<ActionableError | null>(null);
  const [paymentFailureBanner, setPaymentFailureBanner] =
    useState<ActionableError | null>(null);

  const [preservedOrder, setPreservedOrder] =
    useState<OrderWithDetails | null>(null);
  const [completedOrder, setCompletedOrder] =
    useState<OrderWithDetails | null>(null);
  const [completionMessage, setCompletionMessage] = useState<string | null>(
    null
  );

  // Promo / Coupon code state
  const [availableOffers, setAvailableOffers] = useState<OfferRow[]>([]);
  const [promoInput, setPromoInput] = useState('');
  const [appliedOffer, setAppliedOffer] = useState<OfferRow | null>(null);
  const [appliedWelcomeCode, setAppliedWelcomeCode] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    void offersService.fetchActiveOffers(restaurantId).then((rows) => {
      if (active) setAvailableOffers(rows);
    });
    return () => {
      active = false;
    };
  }, [restaurantId]);

  // Ensure restaurant branding is loaded even on direct /checkout reload
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    if (restaurant && restaurant.id === restaurantId) return;

    let cancelled = false;
    void (async () => {
      try {
        const fetched =
          await menuService.fetchRestaurantByIdOrSlug(restaurantId);
        if (!cancelled) {
          setRestaurant(fetched);
        }
      } catch {
        // Non-blocking fallback to default Bocca Cafe header/receipt info
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [restaurant, restaurantId, setRestaurant]);

  // Restore preserved pending/failed order from sessionStorage on reload
  useEffect(() => {
    if (!isSupabaseConfigured || !user || !customer) return;
    if (preservedOrder || completedOrder) return;

    const savedOrderId = readPendingOrderId(pendingStorageKey);
    if (!savedOrderId) return;

    let cancelled = false;
    setRestoringPending(true);

    void (async () => {
      try {
        const details = await orderService.fetchOrderWithDetails(savedOrderId);
        if (cancelled) return;

        if (
          details.order.status === 'cancelled' ||
          details.order.payment_status === 'paid'
        ) {
          clearPendingOrderId(pendingStorageKey);
          if (details.order.payment_status === 'paid') {
            setCompletedOrder(details);
            setCompletionMessage('Your payment has been confirmed.');
          }
          return;
        }

        setPreservedOrder(details);
        if (
          details.order.payment_method === 'upi' ||
          details.order.payment_method === 'card'
        ) {
          setSelectedMethod(details.order.payment_method);
        }

        if (details.order.payment_status === 'failed') {
          setPaymentFailureBanner({
            title: 'Payment Not Completed — Order Preserved',
            whatWentWrong:
              details.order.payment_failure_reason ||
              'Your previous online payment attempt did not go through.',
            whatToDoNext:
              'Your order is safely saved. Retry the payment below or choose Pay by Cash Instead.',
            code: 'PAYMENT_FAILED',
          });
        }
      } catch {
        // If order no longer exists or belongs to another customer, clear stale pointer
        if (!cancelled) {
          clearPendingOrderId(pendingStorageKey);
        }
      } finally {
        if (!cancelled) {
          setRestoringPending(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    user,
    customer,
    pendingStorageKey,
    preservedOrder,
    completedOrder,
  ]);

  const currency = restaurant?.currency || 'INR';

  const effectiveOffer = useMemo(() => {
    if (!appliedOffer) return null;
    if (subtotal < appliedOffer.min_order_amount) return null;
    return appliedOffer;
  }, [appliedOffer, subtotal]);

  const effectiveWelcomeCoupon = useMemo(() => {
    if (effectiveOffer) return null;
    if (appliedWelcomeCode && activeCoupon) return activeCoupon;
    if (!appliedOffer && activeCoupon) return activeCoupon;
    return null;
  }, [effectiveOffer, appliedWelcomeCode, activeCoupon, appliedOffer]);

  const discountPreview = useMemo(() => {
    if (subtotal <= 0) return 0;
    if (effectiveOffer) {
      return Math.round(subtotal * Number(effectiveOffer.discount_percent)) / 100;
    }
    if (effectiveWelcomeCoupon) {
      return Math.round(subtotal * Number(effectiveWelcomeCoupon.percent)) / 100;
    }
    return 0;
  }, [effectiveOffer, effectiveWelcomeCoupon, subtotal]);

  const appliedCodeLabel = effectiveOffer
    ? effectiveOffer.coupon_code
    : effectiveWelcomeCoupon
      ? effectiveWelcomeCoupon.code
      : null;

  const handleApplyPromo = (rawCode?: string) => {
    setPromoError(null);
    const code = (rawCode ?? promoInput).trim().toUpperCase();
    if (!code) {
      setPromoError('Enter a coupon code from the Offers section first.');
      return;
    }

    const matchOffer = availableOffers.find(
      (o) => o.coupon_code.toUpperCase() === code
    );
    if (matchOffer) {
      if (subtotal < matchOffer.min_order_amount) {
        setPromoError(
          `Code ${code} requires a minimum order of ${formatCurrency(matchOffer.min_order_amount, currency)}. Add ${formatCurrency(matchOffer.min_order_amount - subtotal, currency)} more to apply.`
        );
        return;
      }
      setAppliedOffer(matchOffer);
      setAppliedWelcomeCode(false);
      setPromoInput(matchOffer.coupon_code);
      return;
    }

    if (activeCoupon && activeCoupon.code.toUpperCase() === code) {
      setAppliedOffer(null);
      setAppliedWelcomeCode(true);
      setPromoInput(activeCoupon.code);
      return;
    }

    setPromoError(
      `Code "${code}" is invalid, expired, or already used. Tap the Offers button at the top to see active codes.`
    );
  };

  const handleRemovePromo = () => {
    setAppliedOffer(null);
    setAppliedWelcomeCode(false);
    setPromoInput('');
    setPromoError(null);
  };

  const payablePreview = useMemo(
    () => Math.max(0, Number((subtotal - discountPreview).toFixed(2))),
    [subtotal, discountPreview]
  );

  const menuUrl = `/?restaurant=${encodeURIComponent(restaurantId)}&table=${encodeURIComponent(tableNumber)}`;

  const finalizeSuccessfulPlacement = async (
    details: OrderWithDetails,
    message: string
  ) => {
    clearPendingOrderId(pendingStorageKey);
    clearCart();
    setPreservedOrder(null);
    setPaymentFailureBanner(null);
    setError(null);
    setCompletedOrder(details);
    setCompletionMessage(message);
    await refreshProfile();
  };

  const runPaymentOnPreservedOrder = async (
    details: OrderWithDetails,
    method: 'upi' | 'card' | 'cash',
    outcome: 'handoff' | 'fail'
  ) => {
    const result = await placeholderPaymentAdapter.processPayment({
      order: details.order,
      method,
      outcome,
      failureReason:
        outcome === 'fail'
          ? `${method.toUpperCase()} authorization was declined in the gateway simulator.`
          : undefined,
    });

    if (result.kind === 'failed') {
      savePendingOrderId(pendingStorageKey, result.order.id);
      const updatedDetails: OrderWithDetails = {
        ...details,
        order: result.order,
        bill: details.bill
          ? {
              ...details.bill,
              payment_method: result.order.payment_method,
              payment_status: 'failed',
            }
          : null,
      };
      setPreservedOrder(updatedDetails);
      setPaymentFailureBanner({
        title: `${method.toUpperCase()} Payment Failed — Order Saved`,
        whatWentWrong: result.reason,
        whatToDoNext:
          'Your order is still preserved (no duplicate order was created). Tap "Retry Payment" or switch to "Pay by Cash Instead".',
        code: 'PAYMENT_FAILED',
      });
      return;
    }

    const syncedDetails: OrderWithDetails = {
      ...details,
      order: {
        ...result.order,
        payment_method: method,
        payment_status: 'payment_pending',
        payment_failure_reason: null,
      },
      bill: details.bill
        ? {
            ...details.bill,
            payment_method: method,
            payment_status: 'payment_pending',
          }
        : null,
    };

    await finalizeSuccessfulPlacement(syncedDetails, result.message);
  };

  const handlePlaceOrder = async () => {
    setError(null);
    setPaymentFailureBanner(null);

    if (!isSupabaseConfigured) {
      setError(toActionableError('SUPABASE_NOT_CONFIGURED'));
      return;
    }

    if (!user || !customer) {
      setAuthModalOpen(true);
      return;
    }

    // If an order is already preserved, never call placeOrder a second time
    if (preservedOrder) {
      await handleRetryPayment();
      return;
    }

    if (!tableId) {
      setError(toActionableError('INVALID_TABLE'));
      return;
    }

    if (cart.items.length === 0) {
      setError({
        title: 'Your Cart Is Empty',
        whatWentWrong: 'There are no items in your cart to place an order.',
        whatToDoNext: 'Return to the menu and add at least one dish or drink.',
        code: 'EMPTY_CART',
      });
      return;
    }

    setSubmitting(true);
    try {
      const createdOrder = await orderService.placeOrder({
        restaurantId,
        tableId,
        items: cart.items.map((item) => ({
          item_id: item.itemId,
          quantity: item.quantity,
        })),
        paymentMethod: selectedMethod,
        kitchenNote: cart.kitchenNote,
        applyCoupon: !effectiveOffer,
        promoCode: effectiveOffer ? effectiveOffer.coupon_code : effectiveWelcomeCoupon?.code ?? null,
      });

      // Preserve order ID immediately in sessionStorage before payment step
      savePendingOrderId(pendingStorageKey, createdOrder.id);

      let details: OrderWithDetails;
      try {
        details = await orderService.fetchOrderWithDetails(createdOrder.id);
      } catch {
        details = {
          order: createdOrder,
          items: cart.items.map((item, idx) => ({
            id: `temp-${idx}-${item.itemId}`,
            order_id: createdOrder.id,
            item_id: item.itemId,
            item_name: item.name,
            quantity: item.quantity,
            price: item.price,
            created_at: createdOrder.created_at,
          })),
          bill: null,
          complaints: [],
        };
      }

      await runPaymentOnPreservedOrder(
        details,
        selectedMethod,
        selectedMethod === 'cash' ? 'handoff' : simulatorOutcome
      );
    } catch (err) {
      setError(toActionableError(err, 'placing your order'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetryPayment = async () => {
    if (!preservedOrder) return;
    setError(null);
    setPaymentFailureBanner(null);

    if (selectedMethod === 'cash') {
      await handleSwitchToCash();
      return;
    }

    setSubmitting(true);
    try {
      await runPaymentOnPreservedOrder(
        preservedOrder,
        selectedMethod,
        simulatorOutcome
      );
    } catch (err) {
      setError(toActionableError(err, 'retrying payment'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSwitchToCash = async () => {
    if (!preservedOrder) return;
    setError(null);
    setPaymentFailureBanner(null);
    setSubmitting(true);

    try {
      const updatedOrder = await placeholderPaymentAdapter.fallbackToCash(
        preservedOrder.order.id
      );

      let refreshedDetails: OrderWithDetails;
      try {
        refreshedDetails = await orderService.fetchOrderWithDetails(
          updatedOrder.id
        );
      } catch {
        refreshedDetails = {
          ...preservedOrder,
          order: updatedOrder,
          bill: preservedOrder.bill
            ? {
                ...preservedOrder.bill,
                payment_method: 'cash',
                payment_status: 'payment_pending',
              }
            : null,
        };
      }

      await finalizeSuccessfulPlacement(
        refreshedDetails,
        'Switched to Pay by Cash. Please settle at your table or the counter when served.'
      );
    } catch (err) {
      setError(toActionableError(err, 'switching payment to cash'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF5EE] pb-16 text-[#2A1B12]">
      <main className="mx-auto w-full max-w-2xl px-4 py-5 sm:px-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <Link
            to={menuUrl}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E8DDD0] bg-white px-3.5 text-sm font-semibold text-[#2A1B12] transition hover:bg-[#F3E9DC]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Menu</span>
          </Link>

          <span className="inline-flex items-center rounded-full bg-[#5C3A21]/10 px-3 py-1 text-xs font-bold text-[#5C3A21]">
            Table #{tableNumber}
          </span>
        </div>

        <h1 className="font-serif text-2xl font-bold text-[#2A1B12]">
          {completedOrder ? 'Order Confirmed & Receipt' : 'Checkout & Payment'}
        </h1>

        {!isSupabaseConfigured ? (
          <ErrorBanner
            error={toActionableError('SUPABASE_NOT_CONFIGURED')}
            className="mt-4"
          />
        ) : null}

        {error ? (
          <ErrorBanner
            error={error}
            actionLabel={
              error.code === 'ITEM_SOLD_OUT' || error.code === 'EMPTY_CART'
                ? 'Back to Menu'
                : error.code === 'INVALID_TABLE'
                  ? 'Select Table (QR)'
                  : undefined
            }
            actionTo={
              error.code === 'ITEM_SOLD_OUT' || error.code === 'EMPTY_CART'
                ? menuUrl
                : error.code === 'INVALID_TABLE'
                  ? '/qr'
                  : undefined
            }
            onDismiss={() => setError(null)}
            className="mt-4"
          />
        ) : null}

        {restoringPending ? (
          <div className="mt-6 rounded-3xl border border-[#E8DDD0] bg-white p-6 text-center shadow-sm">
            <p className="text-sm font-semibold text-[#6E5849]">
              Checking your pending table order...
            </p>
          </div>
        ) : completedOrder ? (
          /* ================================================================
             Completed Order + Saved BillReceipt + Route to Live Tracking
             ================================================================ */
          <div className="mt-5 space-y-5">
            <div
              role="status"
              className="rounded-3xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950 shadow-sm"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-bold">
                    Order #{completedOrder.order.order_number} Sent to Kitchen!
                  </h2>
                  {completionMessage ? (
                    <p className="mt-1 text-sm text-emerald-900">
                      {completionMessage}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <Link
                  to={`/orders/${completedOrder.order.id}`}
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#5C3A21] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#492D19]"
                >
                  <span>Track Live Order Status</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to={menuUrl}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-2xl border border-emerald-300 bg-white px-4 py-3 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-100"
                >
                  Order More
                </Link>
              </div>
            </div>

            <BillReceipt
              order={completedOrder.order}
              items={completedOrder.items}
              bill={completedOrder.bill}
              restaurant={restaurant}
            />
          </div>
        ) : preservedOrder ? (
          /* ================================================================
             Preserved Order Recovery Flow (Failed UPI/Card -> Retry or Cash)
             ================================================================ */
          <div className="mt-5 space-y-5">
            {paymentFailureBanner ? (
              <ErrorBanner error={paymentFailureBanner} />
            ) : null}

            <section className="rounded-3xl border border-[#E8DDD0] bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3E9DC] pb-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#B85D3B]">
                    Preserved Order
                  </span>
                  <h2 className="text-lg font-bold text-[#2A1B12]">
                    Order #{preservedOrder.order.order_number}
                  </h2>
                </div>
                <span className="rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-bold text-red-800">
                  {preservedOrder.order.payment_status === 'failed'
                    ? 'Payment Failed'
                    : 'Payment Pending'}
                </span>
              </div>

              <ul className="divide-y divide-[#F3E9DC] py-3">
                {preservedOrder.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 py-2 text-sm"
                  >
                    <span className="font-medium text-[#2A1B12]">
                      {item.item_name}{' '}
                      <span className="font-bold text-[#5C3A21]">
                        x {item.quantity}
                      </span>
                    </span>
                    <span className="font-semibold">
                      {formatCurrency(
                        Number(item.price) * item.quantity,
                        currency
                      )}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="space-y-1.5 border-t border-[#F3E9DC] pt-3 text-sm">
                <div className="flex justify-between text-[#6E5849]">
                  <span>Subtotal</span>
                  <span>
                    {formatCurrency(preservedOrder.order.subtotal, currency)}
                  </span>
                </div>
                {preservedOrder.order.discount_amount > 0 ? (
                  <div className="flex justify-between font-medium text-emerald-700">
                    <span>15% Welcome Coupon Discount</span>
                    <span>
                      -
                      {formatCurrency(
                        preservedOrder.order.discount_amount,
                        currency
                      )}
                    </span>
                  </div>
                ) : null}
                <div className="flex justify-between pt-1 text-base font-bold text-[#2A1B12]">
                  <span>Amount Payable</span>
                  <span className="text-lg text-[#5C3A21]">
                    {formatCurrency(preservedOrder.order.total, currency)}
                  </span>
                </div>
              </div>
            </section>

            {/* Retry Method & Placeholder Simulator */}
            <section className="rounded-3xl border border-[#E8DDD0] bg-white p-5 shadow-sm">
              <h2 className="text-base font-bold text-[#2A1B12]">
                Retry Online Payment or Switch to Cash
              </h2>
              <p className="mt-0.5 text-xs text-[#6E5849]">
                Your order #{preservedOrder.order.order_number} is already saved
                and will not be duplicated.
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedMethod('upi')}
                  className={`flex min-h-[52px] items-center gap-2.5 rounded-2xl border p-3 text-left transition ${
                    selectedMethod === 'upi'
                      ? 'border-[#5C3A21] bg-[#FAF5EE] ring-2 ring-[#5C3A21]/20'
                      : 'border-[#E8DDD0] bg-white hover:bg-[#FAF5EE]/60'
                  }`}
                >
                  <Smartphone
                    className="h-5 w-5 shrink-0 text-[#5C3A21]"
                    aria-hidden="true"
                  />
                  <div>
                    <div className="text-sm font-bold">UPI</div>
                    <div className="text-[11px] text-[#6E5849]">
                      GPay / PhonePe
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedMethod('card')}
                  className={`flex min-h-[52px] items-center gap-2.5 rounded-2xl border p-3 text-left transition ${
                    selectedMethod === 'card'
                      ? 'border-[#5C3A21] bg-[#FAF5EE] ring-2 ring-[#5C3A21]/20'
                      : 'border-[#E8DDD0] bg-white hover:bg-[#FAF5EE]/60'
                  }`}
                >
                  <CreditCard
                    className="h-5 w-5 shrink-0 text-[#5C3A21]"
                    aria-hidden="true"
                  />
                  <div>
                    <div className="text-sm font-bold">Card</div>
                    <div className="text-[11px] text-[#6E5849]">
                      Credit / Debit
                    </div>
                  </div>
                </button>
              </div>

              <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/75 p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-950">
                  <ShieldCheck
                    className="h-4 w-4 shrink-0 text-[#D97706]"
                    aria-hidden="true"
                  />
                  <span>{placeholderPaymentAdapter.providerLabel}</span>
                </div>
                <p className="mt-1 text-xs text-amber-900">
                  Choose the placeholder outcome for retrying this online
                  payment:
                </p>
                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setSimulatorOutcome('handoff')}
                    aria-pressed={simulatorOutcome === 'handoff'}
                    className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-bold transition ${
                      simulatorOutcome === 'handoff'
                        ? 'border-[#5C3A21] bg-[#5C3A21] text-white'
                        : 'border-amber-300 bg-white text-amber-950 hover:bg-amber-100'
                    }`}
                  >
                    Simulate Gateway Handoff (Pending)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimulatorOutcome('fail')}
                    aria-pressed={simulatorOutcome === 'fail'}
                    className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-bold transition ${
                      simulatorOutcome === 'fail'
                        ? 'border-red-700 bg-red-700 text-white'
                        : 'border-amber-300 bg-white text-amber-950 hover:bg-amber-100'
                    }`}
                  >
                    Simulate Payment Failure
                  </button>
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleRetryPayment}
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#5C3A21] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#492D19] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>{submitting ? 'Processing...' : 'Retry Payment'}</span>
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSwitchToCash}
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl border-2 border-[#5C3A21] bg-white px-5 py-3 text-sm font-bold text-[#5C3A21] transition hover:bg-[#FAF5EE] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Banknote className="h-4 w-4" aria-hidden="true" />
                  <span>Pay by Cash Instead</span>
                </button>
              </div>
            </section>
          </div>
        ) : cart.items.length === 0 ? (
          /* ================================================================
             Empty Cart State
             ================================================================ */
          <section className="mt-6 rounded-3xl border border-[#E8DDD0] bg-white p-6 text-center shadow-sm">
            <UtensilsCrossed
              className="mx-auto h-10 w-10 text-[#B85D3B]"
              aria-hidden="true"
            />
            <h2 className="mt-3 text-lg font-bold text-[#2A1B12]">
              Your cart is empty
            </h2>
            <p className="mt-1 text-sm text-[#6E5849]">
              Browse our freshly brewed coffee, sourdough toasts, and mains to
              start your order for Table #{tableNumber}.
            </p>
            <Link
              to={menuUrl}
              className="mt-5 inline-flex min-h-[48px] items-center justify-center rounded-2xl bg-[#5C3A21] px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#492D19]"
            >
              Explore Menu
            </Link>
          </section>
        ) : (
          /* ================================================================
             Active Cart Summary, Inline OTP Gate & Payment Selection
             ================================================================ */
          <div className="mt-5 space-y-5">
            {/* Inline Auth Gate Banner when not signed in */}
            {!authLoading && (!user || !customer) ? (
              <section className="rounded-3xl border border-amber-300 bg-amber-50 p-4 shadow-sm">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <Lock
                      className="mt-0.5 h-5 w-5 shrink-0 text-[#5C3A21]"
                      aria-hidden="true"
                    />
                    <div>
                      <h2 className="text-sm font-bold text-[#2A1B12]">
                        Quick Email OTP Needed to Place Order
                      </h2>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#6E5849]">
                        Your cart for Table #{tableNumber} is saved. Verify your
                        email to send your order to the kitchen — add WhatsApp
                        for a 15% first-order discount!
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-2xl bg-[#5C3A21] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#492D19]"
                  >
                    {user && !customer
                      ? 'Complete Profile'
                      : 'Sign In / Register'}
                  </button>
                </div>
              </section>
            ) : null}

            {/* Order Summary */}
            <section className="rounded-3xl border border-[#E8DDD0] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2 border-b border-[#F3E9DC] pb-3">
                <h2 className="text-base font-bold text-[#2A1B12]">
                  Order Summary ({cart.items.reduce((s, i) => s + i.quantity, 0)}{' '}
                  items)
                </h2>
                <span className="text-xs font-semibold text-[#6E5849]">
                  Table #{tableNumber}
                </span>
              </div>

              <ul className="divide-y divide-[#F3E9DC] py-2">
                {cart.items.map((item) => (
                  <li
                    key={item.itemId}
                    className="flex items-start justify-between gap-3 py-2.5 text-sm"
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span
                        aria-label={item.isVeg ? 'Vegetarian' : 'Non-vegetarian'}
                        className={`mt-1.5 inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-sm border ${
                          item.isVeg ? 'border-emerald-700' : 'border-red-700'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            item.isVeg ? 'bg-emerald-700' : 'bg-red-700'
                          }`}
                        />
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-[#2A1B12]">
                          {item.name}{' '}
                          <span className="font-bold text-[#5C3A21]">
                            x {item.quantity}
                          </span>
                        </p>
                        <p className="text-xs text-[#6E5849]">
                          {formatCurrency(item.price, currency)} each
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 font-semibold text-[#2A1B12]">
                      {formatCurrency(item.price * item.quantity, currency)}
                    </span>
                  </li>
                ))}
              </ul>

              {/* Kitchen Note */}
              <div className="mt-2 border-t border-[#F3E9DC] pt-3">
                <label
                  htmlFor="checkout-kitchen-note"
                  className="mb-1 block text-xs font-semibold text-[#6E5849]"
                >
                  Kitchen Note (Optional)
                </label>
                <input
                  id="checkout-kitchen-note"
                  type="text"
                  value={cart.kitchenNote}
                  onChange={(e) => setKitchenNote(e.target.value)}
                  placeholder="e.g. Less sugar, extra hot, no ice..."
                  className="min-h-[44px] w-full rounded-xl border border-[#E8DDD0] bg-[#FAF5EE] px-3.5 py-2 text-sm text-[#2A1B12] placeholder:text-[#9A8577] focus:border-[#5C3A21] focus:bg-white focus:outline-none"
                />
              </div>

              {/* Apply Coupon / Offer Code Section */}
              <div className="mt-4 border-t border-dashed border-[#E8DDD0] pt-4">
                <label
                  htmlFor="checkout-promo-code"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#2A1B12]"
                >
                  <Tag className="h-3.5 w-3.5 text-[#B85D3B]" aria-hidden="true" />
                  <span>Have a Coupon / Offer Code?</span>
                </label>

                <div className="flex gap-2">
                  <input
                    id="checkout-promo-code"
                    type="text"
                    value={promoInput}
                    onChange={(e) => {
                      setPromoInput(e.target.value.toUpperCase());
                      if (promoError) setPromoError(null);
                    }}
                    placeholder="Enter code e.g. BOCCAEVE15"
                    className="min-h-[44px] flex-1 rounded-xl border border-[#E8DDD0] bg-[#FAF5EE] px-3.5 py-2 font-mono text-sm font-bold uppercase text-[#2A1B12] placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:text-[#9A8577] focus:border-[#5C3A21] focus:bg-white focus:outline-none"
                  />
                  {appliedOffer ? (
                    <button
                      type="button"
                      onClick={handleRemovePromo}
                      className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl border border-[#E8DDD0] bg-white px-3.5 text-xs font-bold text-[#B85D3B] hover:bg-red-50"
                    >
                      <X className="h-4 w-4" />
                      <span>Remove</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleApplyPromo()}
                      className="min-h-[44px] shrink-0 rounded-xl bg-[#5C3A21] px-4 text-xs font-bold text-white transition hover:bg-[#492D19]"
                    >
                      Apply
                    </button>
                  )}
                </div>

                {promoError ? (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">
                    {promoError}
                  </p>
                ) : null}

                {availableOffers.length > 0 && !appliedOffer ? (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {availableOffers.map((offer) => (
                      <button
                        key={offer.id}
                        type="button"
                        onClick={() => handleApplyPromo(offer.coupon_code)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 text-[11px] font-bold text-amber-950 transition hover:bg-amber-100"
                      >
                        <Gift className="h-3 w-3 text-[#B85D3B]" />
                        <span>{offer.coupon_code}</span>
                        <span className="opacity-75">({offer.discount_percent}% off)</span>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              {/* Coupon & Payable Breakdown */}
              <div className="mt-4 space-y-2 border-t border-dashed border-[#E8DDD0] pt-4 text-sm">
                <div className="flex items-center justify-between text-[#6E5849]">
                  <span>Subtotal</span>
                  <span className="font-medium text-[#2A1B12]">
                    {formatCurrency(subtotal, currency)}
                  </span>
                </div>

                {appliedCodeLabel && discountPreview > 0 ? (
                  <div className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-900">
                    <div className="flex min-w-0 items-center gap-2">
                      <Gift
                        className="h-4 w-4 shrink-0 text-emerald-700"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 text-xs">
                        <span className="font-bold">
                          {effectiveOffer
                            ? `${effectiveOffer.discount_percent}% Offer Applied (${effectiveOffer.title})`
                            : `${effectiveWelcomeCoupon?.percent}% WhatsApp Welcome Coupon`}
                        </span>
                        <span className="ml-1.5 inline-block rounded-md bg-white px-1.5 py-0.5 font-mono text-[11px] font-bold text-emerald-800">
                          {appliedCodeLabel}
                        </span>
                      </div>
                    </div>
                    <span className="shrink-0 font-bold text-emerald-700">
                      -{formatCurrency(discountPreview, currency)}
                    </span>
                  </div>
                ) : !user ? (
                  <div className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-950">
                    <Sparkles
                      className="h-4 w-4 shrink-0 text-[#D97706]"
                      aria-hidden="true"
                    />
                    <span>
                      New here? Add a WhatsApp number during sign-up to unlock{' '}
                      <strong>15% off</strong> this order automatically.
                    </span>
                  </div>
                ) : null}

                <div className="flex items-center justify-between pt-1 text-base font-bold text-[#2A1B12]">
                  <span>Payable Total</span>
                  <span className="text-xl text-[#5C3A21]">
                    {formatCurrency(payablePreview, currency)}
                  </span>
                </div>
              </div>
            </section>

            {/* Payment Method Selector */}
            <section className="rounded-3xl border border-[#E8DDD0] bg-white p-5 shadow-sm">
              <h2 className="text-base font-bold text-[#2A1B12]">
                Choose Payment Method
              </h2>
              <p className="mt-0.5 text-xs text-[#6E5849]">
                Select how you would like to pay for this order.
              </p>

              <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => setSelectedMethod('upi')}
                  aria-pressed={selectedMethod === 'upi'}
                  className={`flex min-h-[56px] items-center gap-3 rounded-2xl border p-3.5 text-left transition ${
                    selectedMethod === 'upi'
                      ? 'border-[#5C3A21] bg-[#FAF5EE] ring-2 ring-[#5C3A21]/20'
                      : 'border-[#E8DDD0] bg-white hover:bg-[#FAF5EE]/60'
                  }`}
                >
                  <Smartphone
                    className="h-5 w-5 shrink-0 text-[#5C3A21]"
                    aria-hidden="true"
                  />
                  <div>
                    <div className="text-sm font-bold text-[#2A1B12]">UPI</div>
                    <div className="text-xs text-[#6E5849]">
                      GPay, PhonePe, Paytm
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedMethod('card')}
                  aria-pressed={selectedMethod === 'card'}
                  className={`flex min-h-[56px] items-center gap-3 rounded-2xl border p-3.5 text-left transition ${
                    selectedMethod === 'card'
                      ? 'border-[#5C3A21] bg-[#FAF5EE] ring-2 ring-[#5C3A21]/20'
                      : 'border-[#E8DDD0] bg-white hover:bg-[#FAF5EE]/60'
                  }`}
                >
                  <CreditCard
                    className="h-5 w-5 shrink-0 text-[#5C3A21]"
                    aria-hidden="true"
                  />
                  <div>
                    <div className="text-sm font-bold text-[#2A1B12]">Card</div>
                    <div className="text-xs text-[#6E5849]">
                      Credit or Debit Card
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedMethod('cash')}
                  aria-pressed={selectedMethod === 'cash'}
                  className={`flex min-h-[56px] items-center gap-3 rounded-2xl border p-3.5 text-left transition ${
                    selectedMethod === 'cash'
                      ? 'border-[#5C3A21] bg-[#FAF5EE] ring-2 ring-[#5C3A21]/20'
                      : 'border-[#E8DDD0] bg-white hover:bg-[#FAF5EE]/60'
                  }`}
                >
                  <Banknote
                    className="h-5 w-5 shrink-0 text-[#5C3A21]"
                    aria-hidden="true"
                  />
                  <div>
                    <div className="text-sm font-bold text-[#2A1B12]">Cash</div>
                    <div className="text-xs text-[#6E5849]">
                      Pay at table / counter
                    </div>
                  </div>
                </button>
              </div>

              {selectedMethod === 'upi' || selectedMethod === 'card' ? (
                <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/80 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-950">
                    <ShieldCheck
                      className="h-4 w-4 shrink-0 text-[#D97706]"
                      aria-hidden="true"
                    />
                    <span>{placeholderPaymentAdapter.providerLabel}</span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-amber-900">
                    Live online gateway integration is deferred. Select a
                    simulated gateway behavior to test handoff or failure
                    recovery:
                  </p>
                  <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setSimulatorOutcome('handoff')}
                      aria-pressed={simulatorOutcome === 'handoff'}
                      className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-bold transition ${
                        simulatorOutcome === 'handoff'
                          ? 'border-[#5C3A21] bg-[#5C3A21] text-white'
                          : 'border-amber-300 bg-white text-amber-950 hover:bg-amber-100'
                      }`}
                    >
                      Simulate Gateway Handoff (Pending)
                    </button>
                    <button
                      type="button"
                      onClick={() => setSimulatorOutcome('fail')}
                      aria-pressed={simulatorOutcome === 'fail'}
                      className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-bold transition ${
                        simulatorOutcome === 'fail'
                          ? 'border-red-700 bg-red-700 text-white'
                          : 'border-amber-300 bg-white text-amber-950 hover:bg-amber-100'
                      }`}
                    >
                      Simulate Payment Failure
                    </button>
                  </div>
                </div>
              ) : (
                <p className="mt-3 rounded-2xl bg-[#FAF5EE] px-3.5 py-2.5 text-xs text-[#6E5849]">
                  Your order will go straight to the kitchen with{' '}
                  <strong className="text-[#2A1B12]">Payment Pending</strong>.
                  Our staff will collect cash when serving or at the counter.
                </p>
              )}

              <button
                type="button"
                disabled={submitting || !isSupabaseConfigured}
                onClick={handlePlaceOrder}
                className="mt-5 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#5C3A21] px-6 py-3.5 text-base font-bold text-white shadow-sm transition hover:bg-[#492D19] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span>
                  {submitting
                    ? 'Placing Order...'
                    : !user || !customer
                      ? `Verify Email & Place Order (${formatCurrency(payablePreview, currency)})`
                      : `Place Order • ${formatCurrency(payablePreview, currency)}`}
                </span>
              </button>
            </section>
          </div>
        )}
      </main>

      <AuthOtpModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={() => {
          setError(null);
          void refreshProfile();
        }}
        title="Sign In to Place Your Order"
        subtitle="Verify with a 6-digit email OTP — your cart and table stay saved."
      />
    </div>
  );
}

export default CheckoutPage;
