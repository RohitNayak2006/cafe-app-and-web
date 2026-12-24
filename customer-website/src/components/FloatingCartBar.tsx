import { ShoppingBag, ArrowRight } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { formatCurrency } from '../lib/currency';

export interface FloatingCartBarProps {
  onViewCart: () => void;
  currency?: string;
  className?: string;
}

export function FloatingCartBar({
  onViewCart,
  currency = 'INR',
  className = '',
}: FloatingCartBarProps) {
  const { itemCount, subtotal, activeTable } = useCart();

  if (itemCount <= 0) {
    return null;
  }

  const countLabel = `${itemCount} ${itemCount === 1 ? 'item' : 'items'}`;
  const formattedSubtotal = formatCurrency(subtotal, currency);

  return (
    <div
      data-testid="floating-cart-bar"
      className={`pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 sm:px-5 ${className}`}
    >
      <div className="pointer-events-auto mx-auto flex w-full max-w-4xl items-center justify-between gap-3 rounded-2xl border border-[#5C3A21]/20 bg-[#2A1B12] p-2.5 pl-4 text-white shadow-2xl">
        <div className="flex min-w-0 items-center gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#D97706] text-white">
            <ShoppingBag className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-medium text-white/80">
              <span>{countLabel}</span>
              {activeTable ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">Table #{activeTable.tableNumber}</span>
                </>
              ) : null}
            </div>
            <div className="text-base font-extrabold tracking-tight text-white">
              {formattedSubtotal}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onViewCart}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#D97706] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#B45309] active:scale-[0.98]"
        >
          <span>View Cart / Order</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export default FloatingCartBar;
