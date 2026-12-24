import { useState } from 'react';
import { CalendarClock, Check, Copy, Gift, Sparkles, X } from 'lucide-react';
import { formatCurrency } from '../lib/currency';
import type { OfferRow } from '../types/database';

export function formatOfferDeadline(validUntil: string | null): string {
  if (!validUntil) return 'Limited time offer';
  const end = new Date(validUntil).getTime();
  const diffMs = end - Date.now();
  if (diffMs <= 0) return 'Expired';
  const hours = Math.floor(diffMs / 3600000);
  if (hours < 24) return `Ends in ${Math.max(1, hours)} hr${hours === 1 ? '' : 's'}`;
  const days = Math.ceil(diffMs / 86400000);
  const dateStr = new Date(validUntil).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return `Valid until ${dateStr} (${days}d left)`;
}

export interface OffersDrawerModalProps {
  isOpen: boolean;
  onClose: () => void;
  offers: OfferRow[];
  unseenIds: string[];
  currency: string;
}

export function OffersDrawerModal({
  isOpen,
  onClose,
  offers,
  unseenIds,
  currency,
}: OffersDrawerModalProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCopy = async (offer: OfferRow) => {
    try {
      await navigator.clipboard.writeText(offer.coupon_code);
    } catch {
      // Fallback still shows visual feedback
    }
    setCopiedId(offer.id);
    setTimeout(() => setCopiedId((prev) => (prev === offer.id ? null : prev)), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Available Cafe Offers"
    >
      <div className="flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-[#FAF5EE] shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-[#E8DDD0] bg-white px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-[#B85D3B]">
              <Gift className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-[#2A1B12]">
                Available Offers ({offers.length})
              </h2>
              <p className="text-xs text-[#6E5849]">
                Copy any code &amp; apply it in Checkout &amp; Payment
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close offers list"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E8DDD0] bg-[#FAF5EE] text-[#2A1B12]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {offers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D9C8B4] bg-white p-8 text-center">
              <Sparkles className="mx-auto mb-2 h-6 w-6 text-[#B85D3B]" />
              <p className="text-sm font-bold text-[#2A1B12]">
                No special offers right now
              </p>
              <p className="mt-1 text-xs text-[#6E5849]">
                Check back soon or add your WhatsApp number during registration for a 15% welcome coupon!
              </p>
            </div>
          ) : (
            offers.map((offer) => {
              const isNew =
                unseenIds.includes(offer.id) ||
                Date.now() - new Date(offer.created_at).getTime() < 48 * 3600000;

              return (
                <article
                  key={offer.id}
                  className="overflow-hidden rounded-2xl border border-[#E8DDD0] bg-white shadow-xs"
                >
                  <div
                    style={{
                      backgroundColor: offer.banner_color,
                      color: offer.text_color,
                    }}
                    className="flex items-start justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isNew ? (
                          <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-stone-950">
                            NEW
                          </span>
                        ) : null}
                        <span className="text-xs font-bold uppercase tracking-wider opacity-90">
                          {offer.discount_percent}% OFF
                        </span>
                      </div>
                      <h3 className="mt-1 text-sm font-extrabold">
                        {offer.title}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopy(offer)}
                      style={{ color: offer.text_color }}
                      className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-black/20 px-3 font-mono text-xs font-bold hover:bg-black/30"
                    >
                      {copiedId === offer.id ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>{offer.coupon_code}</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="space-y-2 p-3.5 text-xs">
                    {offer.description ? (
                      <p className="leading-relaxed text-[#4B382B]">
                        {offer.description}
                      </p>
                    ) : null}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold">
                      <span className="text-[#6E5849]">
                        {offer.min_order_amount > 0
                          ? `Min order: ${formatCurrency(offer.min_order_amount, currency)}`
                          : 'No minimum order'}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-amber-900">
                        <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                        {formatOfferDeadline(offer.valid_until)}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
