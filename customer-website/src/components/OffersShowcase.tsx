import { useEffect, useState } from 'react';
import { CalendarClock, Check, Copy, Gift, Sparkles, X } from 'lucide-react';
import { formatCurrency } from '../lib/currency';
import type { OfferRow } from '../types/database';
import { formatOfferDeadline } from './OffersDrawerModal';

const DISMISSED_KEY = 'bocca_dismissed_offers_v1';
const POPUP_AUTO_CLOSE_MS = 6500;

function readDismissed(): string[] {
  try {
    const raw = sessionStorage.getItem(DISMISSED_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function saveDismissed(ids: string[]) {
  try {
    sessionStorage.setItem(DISMISSED_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage issues
  }
}

function CopyCodePill({
  code,
  textColor,
}: {
  code: string;
  textColor: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Fallback ignored; button still signals feedback
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      style={{ color: textColor }}
      className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg bg-black/20 px-2.5 py-1 font-mono text-xs font-bold tracking-wide transition hover:bg-black/30"
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Copied</span>
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{code}</span>
        </>
      )}
    </button>
  );
}

export interface OffersInlineProps {
  offers: OfferRow[];
  currency: string;
  placement: 'banner' | 'menu_card';
}

export function OffersInline({ offers, currency, placement }: OffersInlineProps) {
  const [dismissed, setDismissed] = useState<string[]>(() => readDismissed());

  const visible = offers.filter(
    (o) => o.display_style === placement && !dismissed.includes(o.id)
  );
  if (visible.length === 0) return null;

  const dismiss = (id: string) => {
    const next = Array.from(new Set([...dismissed, id]));
    setDismissed(next);
    saveDismissed(next);
  };

  return (
    <div className="space-y-2.5">
      {visible.map((offer) => (
        <div
          key={offer.id}
          role="region"
          aria-label={`Cafe offer: ${offer.title}`}
          style={{ backgroundColor: offer.banner_color, color: offer.text_color }}
          className={`relative overflow-hidden shadow-sm ${
            placement === 'banner'
              ? 'flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3'
              : 'rounded-3xl p-4 sm:p-5'
          }`}
        >
          <div className="min-w-0 flex-1 pr-7">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider opacity-90">
              {placement === 'banner' ? (
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Gift className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{offer.discount_percent}% Off</span>
              {offer.min_order_amount > 0 ? (
                <span>
                  · Min {formatCurrency(offer.min_order_amount, currency)}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1 opacity-85">
                · <CalendarClock className="h-3 w-3" />{' '}
                {formatOfferDeadline(offer.valid_until)}
              </span>
            </div>
            <p className="mt-0.5 text-sm font-extrabold sm:text-base">
              {offer.title}
            </p>
            {offer.description ? (
              <p className="mt-0.5 text-xs opacity-90">{offer.description}</p>
            ) : null}
          </div>

          <div className="mt-2 flex items-center gap-2 sm:mt-0">
            <CopyCodePill code={offer.coupon_code} textColor={offer.text_color} />
          </div>

          <button
            type="button"
            onClick={() => dismiss(offer.id)}
            aria-label="Dismiss offer"
            style={{ color: offer.text_color }}
            className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full opacity-75 transition hover:bg-black/15 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

export interface OffersOverlaysProps {
  offers: OfferRow[];
  currency: string;
  hasCartItems: boolean;
}

export function OffersOverlays({
  offers,
  currency,
  hasCartItems,
}: OffersOverlaysProps) {
  const [dismissed, setDismissed] = useState<string[]>(() => readDismissed());
  const [popupReady, setPopupReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const [remainingPct, setRemainingPct] = useState(100);

  // Brief delay so the menu paints cleanly before the popup shows
  useEffect(() => {
    const timer = window.setTimeout(() => setPopupReady(true), 1000);
    return () => window.clearTimeout(timer);
  }, []);

  const activePopup = popupReady
    ? offers.find((o) => o.display_style === 'popup' && !dismissed.includes(o.id))
    : undefined;

  const activeToast = !activePopup
    ? offers.find(
        (o) => o.display_style === 'corner_toast' && !dismissed.includes(o.id)
      )
    : undefined;

  const dismiss = (id: string) => {
    const next = Array.from(new Set([...dismissed, id]));
    setDismissed(next);
    saveDismissed(next);
    setRemainingPct(100);
  };

  // Auto-dismiss popup politely after ~6.5 seconds (pauses on hover/touch)
  useEffect(() => {
    if (!activePopup || paused) return;
    const stepMs = 100;
    const dec = (stepMs / POPUP_AUTO_CLOSE_MS) * 100;
    const id = window.setInterval(() => {
      setRemainingPct((prev) => {
        if (prev - dec <= 0) {
          window.clearInterval(id);
          const next = Array.from(new Set([...readDismissed(), activePopup.id]));
          saveDismissed(next);
          setDismissed(next);
          return 100;
        }
        return prev - dec;
      });
    }, stepMs);
    return () => window.clearInterval(id);
  }, [activePopup, paused]);

  if (activePopup) {
    return (
      <div
        className="fixed inset-0 z-40 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
        role="dialog"
        aria-modal="true"
        aria-label={activePopup.title}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onTouchStart={() => setPaused(true)}
      >
        <div className="relative w-full max-w-sm overflow-hidden rounded-3xl bg-white shadow-2xl">
          {/* Auto-close progress bar */}
          <div className="h-1.5 w-full bg-black/10">
            <div
              className="h-full bg-amber-400 transition-[width] duration-100 ease-linear"
              style={{ width: `${remainingPct}%` }}
            />
          </div>

          <div
            style={{
              backgroundColor: activePopup.banner_color,
              color: activePopup.text_color,
            }}
            className="relative p-5 text-center"
          >
            <button
              type="button"
              onClick={() => dismiss(activePopup.id)}
              aria-label="Close offer popup"
              style={{ color: activePopup.text_color }}
              className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/15 hover:bg-black/25"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-black/15">
              <Gift className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="text-xs font-bold uppercase tracking-widest opacity-90">
              Special Cafe Offer
            </div>
            <div className="mt-1 text-3xl font-black">
              {activePopup.discount_percent}% OFF
            </div>
            <h3 className="mt-1 text-lg font-extrabold">{activePopup.title}</h3>
          </div>

          <div className="space-y-3.5 p-5 text-center">
            {activePopup.description ? (
              <p className="text-xs leading-relaxed text-[#6E5849]">
                {activePopup.description}
              </p>
            ) : null}

            <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-dashed border-[#D9C8B4] bg-[#FAF5EE] p-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6E5849]">
                Tap to Copy &amp; Apply at Checkout
              </span>
              <CopyCodePill
                code={activePopup.coupon_code}
                textColor="#2A1B12"
              />
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-900">
                <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                {formatOfferDeadline(activePopup.valid_until)}
              </span>
              {activePopup.min_order_amount > 0 ? (
                <span className="text-[11px] text-[#6E5849]">
                  Min order:{' '}
                  {formatCurrency(activePopup.min_order_amount, currency)}
                </span>
              ) : null}
            </div>

            <button
              type="button"
              onClick={() => dismiss(activePopup.id)}
              className="min-h-[44px] w-full rounded-2xl bg-[#5C3A21] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#492D19]"
            >
              Browse Menu
            </button>
            <p className="text-[10px] text-[#8C7362]">
              {paused ? 'Paused while reading' : 'Closes automatically in a few seconds'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (activeToast) {
    return (
      <aside
        aria-label={`Cafe offer: ${activeToast.title}`}
        style={{
          backgroundColor: activeToast.banner_color,
          color: activeToast.text_color,
        }}
        className={`fixed right-3 z-30 w-[calc(100%-24px)] max-w-xs rounded-2xl p-3.5 shadow-xl transition-all ${
          hasCartItems ? 'bottom-24' : 'bottom-4'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider opacity-90">
              <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{activeToast.discount_percent}% Off</span>
              {activeToast.min_order_amount > 0 ? (
                <span>
                  · Min {formatCurrency(activeToast.min_order_amount, currency)}
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 truncate text-xs font-extrabold">
              {activeToast.title}
            </p>
          </div>
          <button
            type="button"
            onClick={() => dismiss(activeToast.id)}
            aria-label="Dismiss offer"
            style={{ color: activeToast.text_color }}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-black/15 hover:bg-black/25"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="truncate text-[10px] opacity-85">
            {formatOfferDeadline(activeToast.valid_until)}
          </span>
          <CopyCodePill
            code={activeToast.coupon_code}
            textColor={activeToast.text_color}
          />
        </div>
      </aside>
    );
  }

  return null;
}
