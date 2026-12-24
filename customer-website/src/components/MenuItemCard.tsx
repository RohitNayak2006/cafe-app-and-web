import { useEffect, useState } from 'react';
import { Minus, Plus, Sparkles } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { formatCurrency } from '../lib/currency';
import type { MenuItemRow } from '../types/database';

const FALLBACK_DISH_IMAGE = '/assets/fallback-dish.svg';

export interface MenuItemCardProps {
  item: MenuItemRow;
  currency?: string;
  compact?: boolean;
  className?: string;
}

export function MenuItemCard({
  item,
  currency = 'INR',
  compact = false,
  className = '',
}: MenuItemCardProps) {
  const { getItemQuantity, addItem, decrementItem } = useCart();
  const [imgSrc, setImgSrc] = useState<string>(
    item.photo_url?.trim() || FALLBACK_DISH_IMAGE
  );

  useEffect(() => {
    setImgSrc(item.photo_url?.trim() || FALLBACK_DISH_IMAGE);
  }, [item.photo_url]);

  const quantity = getItemQuantity(item.id);
  const isSoldOut = item.available === false;
  const formattedPrice = formatCurrency(item.price, currency);

  const handleAdd = () => {
    if (isSoldOut) return;
    addItem(item);
  };

  return (
    <article
      data-testid={`menu-item-card-${item.id}`}
      data-available={String(item.available)}
      className={`group flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E8DDD0] bg-white shadow-xs transition ${
        isSoldOut ? 'opacity-60 grayscale' : 'hover:border-[#D5C3B0] hover:shadow-sm'
      } ${compact ? 'w-[272px] shrink-0 sm:w-[290px]' : 'w-full'} ${className}`}
    >
      <div className="flex gap-3.5 p-3.5 sm:gap-4 sm:p-4">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                item.is_veg
                  ? 'border-emerald-600/40 bg-emerald-50 text-emerald-800'
                  : 'border-rose-600/40 bg-rose-50 text-rose-800'
              }`}
              aria-label={item.is_veg ? 'Vegetarian' : 'Non-Vegetarian'}
            >
              <span
                className={`inline-block h-2 w-2 rounded-full ${
                  item.is_veg ? 'bg-emerald-600' : 'bg-rose-600'
                }`}
                aria-hidden="true"
              />
              {item.is_veg ? 'Veg' : 'Non-Veg'}
            </span>

            {item.todays_special ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                <Sparkles className="h-3 w-3 text-[#D97706]" aria-hidden="true" />
                Today&apos;s Special
              </span>
            ) : null}

            {isSoldOut ? (
              <span className="inline-flex items-center rounded-full bg-stone-800 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                Sold Out
              </span>
            ) : null}
          </div>

          <div>
            <h3 className="text-base font-bold leading-snug text-[#2A1B12]">
              {item.name}
            </h3>
            {item.description ? (
              <p
                className={`mt-1 text-xs leading-relaxed text-[#6E5849] ${
                  compact ? 'line-clamp-2' : 'line-clamp-3'
                }`}
              >
                {item.description}
              </p>
            ) : null}
          </div>
        </div>

        <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-[#E8DDD0] bg-[#FAF5EE] sm:h-28 sm:w-28">
          <img
            src={imgSrc}
            alt={item.name}
            loading="lazy"
            decoding="async"
            onError={() => {
              if (imgSrc !== FALLBACK_DISH_IMAGE) {
                setImgSrc(FALLBACK_DISH_IMAGE);
              }
            }}
            className="h-full w-full object-cover"
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-[#F3E9DC] bg-[#FAF5EE]/50 px-3.5 py-2.5 sm:px-4">
        <div className="text-base font-extrabold text-[#2A1B12]">
          {formattedPrice}
        </div>

        {isSoldOut ? (
          <button
            type="button"
            disabled
            aria-disabled="true"
            className="inline-flex min-h-[44px] cursor-not-allowed items-center justify-center rounded-xl border border-stone-300 bg-stone-200 px-4 py-2 text-xs font-bold uppercase tracking-wide text-stone-600"
          >
            Sold Out
          </button>
        ) : quantity > 0 ? (
          <div
            className="inline-flex items-center overflow-hidden rounded-xl border border-[#5C3A21] bg-white shadow-xs"
            role="group"
            aria-label={`Quantity controls for ${item.name}`}
          >
            <button
              type="button"
              onClick={() => decrementItem(item.id)}
              aria-label={`Decrease ${item.name} quantity`}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-[#5C3A21] transition hover:bg-[#FAF5EE] active:bg-[#F3E9DC]"
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <span
              className="min-w-[2rem] text-center text-sm font-extrabold text-[#2A1B12]"
              aria-live="polite"
            >
              {quantity}
            </span>
            <button
              type="button"
              onClick={handleAdd}
              aria-label={`Increase ${item.name} quantity`}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center bg-[#5C3A21] text-white transition hover:bg-[#492D19] active:bg-[#3A2313]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleAdd}
            aria-label={`Add ${item.name} to cart`}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#5C3A21] px-4 py-2 text-sm font-bold text-white shadow-xs transition hover:bg-[#492D19] active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add</span>
          </button>
        )}
      </div>
    </article>
  );
}

export default MenuItemCard;
