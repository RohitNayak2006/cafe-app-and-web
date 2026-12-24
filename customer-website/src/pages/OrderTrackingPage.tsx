import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChefHat,
  Clock,
  Coffee,
  Lock,
  Radio,
  RefreshCw,
  Utensils,
  XCircle,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { AuthOtpModal } from '../components/AuthOtpModal';
import { BillReceipt } from '../components/BillReceipt';
import { ComplaintForm } from '../components/ComplaintForm';
import { ErrorBanner } from '../components/ErrorBanner';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { toActionableError } from '../lib/errors';
import { isSupabaseConfigured } from '../lib/supabase';
import * as menuService from '../services/menuService';
import * as orderService from '../services/orderService';
import type { ComplaintRow, OrderStatus } from '../types/database';
import {
  DEFAULT_RESTAURANT_ID,
  DEFAULT_TABLE_NUMBER,
  type ActionableError,
  type OrderWithDetails,
} from '../types/domain';

interface TimelineStep {
  key: Exclude<OrderStatus, 'cancelled'>;
  label: string;
  description: string;
  Icon: typeof Clock;
}

const TIMELINE_STEPS: TimelineStep[] = [
  {
    key: 'received',
    label: 'Order Received',
    description: 'Kitchen has received your table order.',
    Icon: Clock,
  },
  {
    key: 'preparing',
    label: 'Preparing',
    description: 'Baristas & chefs are freshly preparing your items.',
    Icon: ChefHat,
  },
  {
    key: 'ready',
    label: 'Ready',
    description: 'Your order is plated and ready for your table.',
    Icon: Coffee,
  },
  {
    key: 'served',
    label: 'Served',
    description: 'Delivered to your table. Enjoy your meal!',
    Icon: Utensils,
  },
];

function getStepIndex(status: OrderStatus): number {
  const index = TIMELINE_STEPS.findIndex((step) => step.key === status);
  return index >= 0 ? index : 0;
}

export function OrderTrackingPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const {
    user,
    customer,
    loading: authLoading,
    refreshProfile,
  } = useAuth();
  const { activeTable, restaurant, setRestaurant } = useCart();

  const [details, setDetails] = useState<OrderWithDetails | null>(null);
  const [loadingOrder, setLoadingOrder] = useState(false);
  const [error, setError] = useState<ActionableError | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const userId = user?.id ?? null;
  const restaurantRef = useRef(restaurant);
  useEffect(() => {
    restaurantRef.current = restaurant;
  }, [restaurant]);

  const loadOrder = useCallback(async () => {
    if (!orderId || !isSupabaseConfigured || !userId) return;
    setLoadingOrder(true);
    setError(null);
    try {
      const fetched = await orderService.fetchOrderWithDetails(orderId);
      setDetails(fetched);
      const currentRestaurant = restaurantRef.current;
      if (
        !currentRestaurant ||
        currentRestaurant.id !== fetched.order.restaurant_id
      ) {
        try {
          const rest = await menuService.fetchRestaurantByIdOrSlug(
            fetched.order.restaurant_id
          );
          setRestaurant(rest);
        } catch {
          // Non-blocking fallback
        }
      }
    } catch (err) {
      setError(toActionableError(err, 'loading your order'));
    } finally {
      setLoadingOrder(false);
    }
  }, [orderId, userId, setRestaurant]);

  // Prompt inline AuthOtpModal if unauthenticated on deep link
  useEffect(() => {
    if (!authLoading && !userId && isSupabaseConfigured) {
      setAuthModalOpen(true);
    }
  }, [authLoading, userId]);

  // Fetch order once authenticated
  useEffect(() => {
    if (authLoading || !userId || !orderId) return;
    void loadOrder();
  }, [authLoading, userId, orderId, loadOrder]);

  // Subscribe to live Realtime updates on this order
  useEffect(() => {
    if (!orderId || !userId || !isSupabaseConfigured) return;

    const unsubscribe = orderService.subscribeToOrder(
      orderId,
      (updatedOrder) => {
        setDetails((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            order: updatedOrder,
            bill: prev.bill
              ? {
                  ...prev.bill,
                  payment_method: updatedOrder.payment_method,
                  payment_status: updatedOrder.payment_status,
                }
              : prev.bill,
          };
        });
      }
    );

    return unsubscribe;
  }, [orderId, userId]);

  const handleComplaintSubmitted = (complaint: ComplaintRow) => {
    setDetails((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        complaints: [
          complaint,
          ...prev.complaints.filter((item) => item.id !== complaint.id),
        ],
      };
    });
  };

  const menuLink = details
    ? `/?restaurant=${encodeURIComponent(details.order.restaurant_id)}&table=${encodeURIComponent(details.order.table_number)}`
    : activeTable
      ? `/?restaurant=${encodeURIComponent(activeTable.restaurantId)}&table=${encodeURIComponent(activeTable.tableNumber)}`
      : `/?restaurant=${encodeURIComponent(DEFAULT_RESTAURANT_ID)}&table=${encodeURIComponent(DEFAULT_TABLE_NUMBER)}`;

  const activeStepIndex = details ? getStepIndex(details.order.status) : 0;

  return (
    <div className="min-h-screen bg-[#FAF5EE] pb-16 text-[#2A1B12]">
      <main className="mx-auto w-full max-w-2xl px-4 py-5 sm:px-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <Link
            to={menuLink}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E8DDD0] bg-white px-3.5 text-sm font-semibold text-[#2A1B12] transition hover:bg-[#F3E9DC]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Menu</span>
          </Link>

          {user && orderId ? (
            <button
              type="button"
              onClick={() => void loadOrder()}
              disabled={loadingOrder}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E8DDD0] bg-white px-3.5 text-xs font-semibold text-[#5C3A21] transition hover:bg-[#F3E9DC] disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingOrder ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
          ) : null}
        </div>

        <h1 className="font-serif text-2xl font-bold text-[#2A1B12]">
          Live Order Tracking
        </h1>

        {!isSupabaseConfigured ? (
          <ErrorBanner
            error={toActionableError('SUPABASE_NOT_CONFIGURED')}
            className="mt-4"
          />
        ) : !orderId ? (
          <ErrorBanner
            error={{
              title: 'Order ID Missing',
              whatWentWrong: 'No order ID was found in this tracking link.',
              whatToDoNext:
                'Open your Account page to view recent orders or return to the menu.',
            }}
            actionLabel="View My Orders"
            actionTo="/account"
            className="mt-4"
          />
        ) : authLoading ? (
          <div className="mt-6 rounded-3xl border border-[#E8DDD0] bg-white p-6 text-center shadow-sm">
            <p className="text-sm font-semibold text-[#6E5849]">
              Checking your sign-in session...
            </p>
          </div>
        ) : !user ? (
          <section className="mt-5 rounded-3xl border border-amber-300 bg-amber-50 p-5 shadow-sm">
            <div className="flex items-start gap-3">
              <Lock
                className="mt-0.5 h-6 w-6 shrink-0 text-[#5C3A21]"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-bold text-[#2A1B12]">
                  Sign In to Track This Order
                </h2>
                <p className="mt-1 text-sm text-[#6E5849]">
                  For your privacy, order receipts and live status updates are
                  only visible to the customer who placed the order.
                </p>
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-2xl bg-[#5C3A21] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#492D19]"
                >
                  Verify Email OTP
                </button>
              </div>
            </div>
          </section>
        ) : error ? (
          <ErrorBanner
            error={error}
            onRetry={() => void loadOrder()}
            actionLabel="My Account Orders"
            actionTo="/account"
            className="mt-5"
          />
        ) : loadingOrder && !details ? (
          <div className="mt-6 space-y-4">
            <div className="h-44 animate-pulse rounded-3xl border border-[#E8DDD0] bg-white/80" />
            <div className="h-64 animate-pulse rounded-3xl border border-[#E8DDD0] bg-white/80" />
          </div>
        ) : details ? (
          <div className="mt-5 space-y-5">
            {/* Order Status Card / Timeline */}
            <section
              aria-label="Order Preparation Status"
              className="rounded-3xl border border-[#E8DDD0] bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#F3E9DC] pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-[#5C3A21]">
                      Order #{details.order.order_number}
                    </span>
                    <span className="rounded-full bg-[#FAF5EE] px-2.5 py-0.5 text-xs font-bold text-[#5C3A21]">
                      Table #{details.order.table_number}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#6E5849]">
                    Placed on{' '}
                    {new Intl.DateTimeFormat('en-IN', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    }).format(new Date(details.order.created_at))}
                  </p>
                </div>

                {details.order.status !== 'cancelled' ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                    <Radio
                      className="h-3.5 w-3.5 animate-pulse"
                      aria-hidden="true"
                    />
                    <span>Live Updates</span>
                  </span>
                ) : null}
              </div>

              {details.order.status === 'cancelled' ? (
                <div
                  role="status"
                  className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-950"
                >
                  <div className="flex items-start gap-3">
                    <XCircle
                      className="mt-0.5 h-6 w-6 shrink-0 text-red-600"
                      aria-hidden="true"
                    />
                    <div>
                      <h2 className="text-base font-bold text-red-950">
                        Order Cancelled
                      </h2>
                      <p className="mt-1 text-sm text-red-900">
                        This order has been cancelled and is no longer being
                        prepared in the kitchen.
                      </p>
                      <p className="mt-1.5 text-xs font-medium text-red-800">
                        If you need assistance or want to place a new order, tap
                        Call Waiter above or return to the menu.
                      </p>
                      <Link
                        to={menuLink}
                        className="mt-3 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-red-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-red-800"
                      >
                        Return to Menu
                      </Link>
                    </div>
                  </div>
                </div>
              ) : (
                <ol
                  aria-label="4-step order progress"
                  className="mt-5 space-y-4"
                >
                  {TIMELINE_STEPS.map((step, index) => {
                    const isCompleted = index < activeStepIndex;
                    const isCurrent = index === activeStepIndex;
                    const isDone = isCompleted || (isCurrent && step.key === 'served');
                    const StepIcon = step.Icon;

                    return (
                      <li
                        key={step.key}
                        aria-current={isCurrent ? 'step' : undefined}
                        className="relative flex items-start gap-3.5"
                      >
                        {index < TIMELINE_STEPS.length - 1 ? (
                          <span
                            aria-hidden="true"
                            className={`absolute left-5 top-10 h-6 w-0.5 ${
                              index < activeStepIndex
                                ? 'bg-emerald-500'
                                : 'bg-[#E8DDD0]'
                            }`}
                          />
                        ) : null}

                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border transition ${
                            isDone
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : isCurrent
                                ? 'border-[#5C3A21] bg-[#5C3A21] text-white shadow-sm ring-4 ring-[#5C3A21]/15'
                                : 'border-[#E8DDD0] bg-[#FAF5EE] text-[#9A8577]'
                          }`}
                        >
                          {isDone ? (
                            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                          ) : (
                            <StepIcon className="h-5 w-5" aria-hidden="true" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1 pt-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`text-sm font-bold ${
                                isCurrent || isDone
                                  ? 'text-[#2A1B12]'
                                  : 'text-[#8C7362]'
                              }`}
                            >
                              {step.label}
                            </span>
                            {isCurrent && step.key !== 'served' ? (
                              <span className="rounded-full bg-[#D97706]/15 px-2 py-0.5 text-[11px] font-bold text-[#B45309]">
                                Current Step
                              </span>
                            ) : null}
                            {isCurrent && step.key === 'served' ? (
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                                Completed
                              </span>
                            ) : null}
                          </div>
                          <p
                            className={`mt-0.5 text-xs ${
                              isCurrent || isDone
                                ? 'text-[#6E5849]'
                                : 'text-[#9A8577]'
                            }`}
                          >
                            {step.description}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>

            {/* Payment failed quick recovery hint if viewing a failed order */}
            {details.order.payment_status === 'failed' &&
            details.order.status !== 'cancelled' ? (
              <ErrorBanner
                error={{
                  title: 'Payment Still Pending for This Order',
                  whatWentWrong:
                    details.order.payment_failure_reason ||
                    'Your last online payment attempt failed.',
                  whatToDoNext:
                    'Return to Checkout to retry your payment or switch to Pay by Cash, or pay our waiter at your table.',
                  code: 'PAYMENT_FAILED',
                }}
                actionLabel="Go to Checkout"
                actionTo="/checkout"
              />
            ) : null}

            {/* Itemized Bill Receipt */}
            <BillReceipt
              order={details.order}
              items={details.items}
              bill={details.bill}
              restaurant={restaurant}
            />

            {/* Order-Linked Complaint Form */}
            <ComplaintForm
              orderId={details.order.id}
              restaurantId={details.order.restaurant_id}
              customerId={customer?.id || details.order.customer_id}
              tableNumber={details.order.table_number}
              existingComplaints={details.complaints}
              onSubmitted={handleComplaintSubmitted}
            />
          </div>
        ) : null}
      </main>

      <AuthOtpModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={() => {
          void refreshProfile();
        }}
        initialTab="login"
        title="Sign In to View Your Order"
        subtitle="Verify with your email OTP to load live status and your bill receipt."
      />
    </div>
  );
}

export default OrderTrackingPage;
