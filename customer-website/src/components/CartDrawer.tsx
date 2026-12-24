import {
  ArrowRight,
  Gift,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatCurrency } from '../lib/currency';

const FALLBACK_DISH_IMAGE = '/assets/fallback-dish.svg';

export interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onPlaceOrder: () => void;
  currency?: string;
}

export function CartDrawer({
  isOpen,
  onClose,
  onPlaceOrder,
  currency = 'INR',
}: CartDrawerProps) {
  const {
    cart,
    activeTable,
    itemCount,
    subtotal,
    setItemQuantity,
    decrementItem,
    setKitchenNote,
    clearCart,
  } = useCart();
  const { user, customer, activeCoupon } = useAuth();

  if (!isOpen) {
    return null;
  }

  const discountEstimate = activeCoupon
    ? Math.round((subtotal * Number(activeCoupon.percent)) / 100)
    : 0;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-title"
      data-testid="cart-drawer"
    >
      <div
        className="fixed inset-0"
        aria-hidden="true"
        onClick={onClose}
      />

      <div className="relative z-10 flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-[#FAF5EE] shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between gap-3 border-b border-[#E8DDD0] bg-white px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#5C3A21]/10 text-[#5C3A21]">
              <ShoppingBag className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="cart-drawer-title"
                className="truncate text-lg font-bold text-[#2A1B12]"
              >
                Your Table Cart
              </h2>
              <p className="truncate text-xs text-[#6E5849]">
                {activeTable
                  ? `Table #${activeTable.tableNumber}${
                      activeTable.tableLabel ? ` · ${activeTable.tableLabel}` : ''
                    }`
                  : 'Ready for table checkout'}{' '}
                · {itemCount} {itemCount === 1 ? 'item' : 'items'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {cart.items.length > 0 ? (
              <button
                type="button"
                onClick={clearCart}
                aria-label="Clear cart"
                className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#E8DDD0] bg-white px-3 text-xs font-semibold text-[#6E5849] transition hover:bg-red-50 hover:text-red-700"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close cart drawer"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#E8DDD0] bg-white text-[#2A1B12] hover:bg-[#F3E9DC]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {cart.items.length === 0 ? (
            <div className="rounded-2xl border border-[#E8DDD0] bg-white p-6 text-center">
              <p className="text-sm font-semibold text-[#2A1B12]">
                Your table cart is empty.
              </p>
              <p className="mt-1 text-xs text-[#6E5849]">
                Tap + Add on any dish from the menu to start your order.
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {cart.items.map((entry) => (
                <li
                  key={entry.itemId}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[#E8DDD0] bg-white p-3"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <img
                      src={entry.photoUrl?.trim() || FALLBACK_DISH_IMAGE}
                      alt={entry.name}
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        const target = e.currentTarget;
                        if (!target.src.endsWith(FALLBACK_DISH_IMAGE)) {
                          target.src = FALLBACK_DISH_IMAGE;
                        }
                      }}
                      className="h-14 w-14 shrink-0 rounded-xl border border-[#E8DDD0] bg-[#FAF5EE] object-cover"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-block h-2 w-2 shrink-0 rounded-full ${
                            entry.isVeg ? 'bg-emerald-600' : 'bg-rose-600'
                          }`}
                          aria-label={entry.isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
                        />
                        <h3 className="truncate text-sm font-bold text-[#2A1B12]">
                          {entry.name}
                        </h3>
                      </div>
                      <p className="mt-0.5 text-xs text-[#6E5849]">
                        {formatCurrency(entry.price, currency)} each
                      </p>
                      <p className="mt-0.5 text-xs font-bold text-[#5C3A21]">
                        {formatCurrency(entry.price * entry.quantity, currency)}
                      </p>
                    </div>
                  </div>

                  <div
                    className="inline-flex shrink-0 items-center overflow-hidden rounded-xl border border-[#5C3A21] bg-[#FAF5EE]"
                    role="group"
                    aria-label={`Quantity controls for ${entry.name}`}
                  >
                    <button
                      type="button"
                      onClick={() => decrementItem(entry.itemId)}
                      aria-label={`Decrease ${entry.name} quantity`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-[#5C3A21] hover:bg-[#F3E9DC]"
                    >
                      <Minus className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <span className="min-w-[1.75rem] text-center text-sm font-extrabold text-[#2A1B12]">
                      {entry.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setItemQuantity(entry.itemId, entry.quantity + 1)
                      }
                      aria-label={`Increase ${entry.name} quantity`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center bg-[#5C3A21] text-white hover:bg-[#492D19]"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="space-y-1.5 rounded-2xl border border-[#E8DDD0] bg-white p-3.5">
            <label
              htmlFor="cart-kitchen-note"
              className="block text-xs font-bold uppercase tracking-wide text-[#6E5849]"
            >
              Kitchen Note (Optional)
            </label>
            <textarea
              id="cart-kitchen-note"
              rows={2}
              value={cart.kitchenNote}
              onChange={(e) => setKitchenNote(e.target.value)}
              placeholder="e.g., Less spicy, no onions, extra hot coffee..."
              className="w-full rounded-xl border border-[#E8DDD0] bg-[#FAF5EE]/60 px-3 py-2 text-sm text-[#2A1B12] placeholder:text-[#9A8577] focus:border-[#5C3A21] focus:bg-white focus:outline-none"
            />
          </div>

          {activeCoupon ? (
            <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-emerald-950">
              <Sparkles
                className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700"
                aria-hidden="true"
              />
              <div className="text-xs leading-relaxed">
                <span className="font-bold">
                  15% Welcome Coupon ({activeCoupon.code}) Ready!
                </span>{' '}
                You&apos;ll save approximately{' '}
                <span className="font-bold">
                  {formatCurrency(discountEstimate, currency)}
                </span>{' '}
                at checkout.
              </div>
            </div>
          ) : !user || !customer ? (
            <div className="flex items-start gap-3 rounded-2xl border border-amber-300/80 bg-amber-50 p-3.5 text-amber-950">
              <Gift
                className="mt-0.5 h-5 w-5 shrink-0 text-[#D97706]"
                aria-hidden="true"
              />
              <div className="text-xs leading-relaxed">
                <span className="font-bold">
                  Get 15% off your first order!
                </span>{' '}
                Add an optional WhatsApp number during quick Email OTP sign-up
                when placing your order.
              </div>
            </div>
          ) : null}
        </div>

        <div className="border-t border-[#E8DDD0] bg-white px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="mb-3 flex items-center justify-between text-sm">
            <span className="font-semibold text-[#6E5849]">Subtotal</span>
            <span className="text-lg font-extrabold text-[#2A1B12]">
              {formatCurrency(subtotal, currency)}
            </span>
          </div>

          <button
            type="button"
            disabled={cart.items.length === 0}
            onClick={onPlaceOrder}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#5C3A21] px-5 py-3 text-base font-bold text-white shadow-sm transition hover:bg-[#492D19] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span>Place Order</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default CartDrawer;
