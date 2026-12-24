import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Coffee,
  MapPin,
  Phone,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AuthOtpModal } from '../components/AuthOtpModal';
import { CartDrawer } from '../components/CartDrawer';
import { ErrorBanner } from '../components/ErrorBanner';
import { FloatingCartBar } from '../components/FloatingCartBar';
import { MenuItemCard } from '../components/MenuItemCard';
import { OffersInline, OffersOverlays } from '../components/OffersShowcase';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { toActionableError } from '../lib/errors';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  fetchMenuItems,
  fetchRestaurantByIdOrSlug,
  fetchTableByNumber,
} from '../services/menuService';
import {
  fetchActiveOffers,
  subscribeActiveOffers,
} from '../services/offersService';
import type { MenuItemRow, OfferRow, RestaurantRow } from '../types/database';
import {
  DEFAULT_RESTAURANT_ID,
  DEFAULT_TABLE_NUMBER,
  type ActionableError,
} from '../types/domain';

const FALLBACK_LOGO = '/assets/bocca-logo.svg';

interface MenuSectionGroup {
  section: string;
  order: number;
  items: MenuItemRow[];
}

export function MenuPage() {
  const [searchParams] = useSearchParams();
  const routeParams = useParams<{
    restaurantId?: string;
    tableNumber?: string;
  }>();
  const navigate = useNavigate();

  const { user, customer } = useAuth();
  const { setActiveTable, setRestaurant: setContextRestaurant, itemCount } =
    useCart();

  const rawRestaurantParam =
    routeParams.restaurantId ?? searchParams.get('restaurant');
  const rawTableParam = routeParams.tableNumber ?? searchParams.get('table');

  const targetRestaurantId =
    rawRestaurantParam !== null && rawRestaurantParam.trim() !== ''
      ? rawRestaurantParam.trim()
      : DEFAULT_RESTAURANT_ID;

  const targetTableNumber =
    rawTableParam !== null ? rawTableParam.trim() : DEFAULT_TABLE_NUMBER;

  const [restaurant, setRestaurant] = useState<RestaurantRow | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItemRow[]>([]);
  const [offers, setOffers] = useState<OfferRow[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<ActionableError | null>(null);

  const [logoSrc, setLogoSrc] = useState<string>(FALLBACK_LOGO);
  const [selectedSection, setSelectedSection] = useState<string>('All');
  const [cartOpen, setCartOpen] = useState<boolean>(false);
  const [authOpen, setAuthOpen] = useState<boolean>(false);

  const loadMenu = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setError(toActionableError('SUPABASE_NOT_CONFIGURED'));
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const rest = await fetchRestaurantByIdOrSlug(targetRestaurantId);
      setRestaurant(rest);
      setContextRestaurant(rest);
      setLogoSrc(rest.logo_url?.trim() || FALLBACK_LOGO);

      if (!targetTableNumber) {
        throw new Error('INVALID_TABLE');
      }

      const [table, items, activeOffers] = await Promise.all([
        fetchTableByNumber(rest.id, targetTableNumber),
        fetchMenuItems(rest.id),
        fetchActiveOffers(rest.id),
      ]);

      setActiveTable({
        restaurantId: rest.id,
        tableId: table.id,
        tableNumber: table.table_number,
        tableLabel: table.label || `Table ${table.table_number}`,
      });
      setMenuItems(items);
      setOffers(activeOffers);
    } catch (err) {
      setError(toActionableError(err, 'loading cafe menu'));
    } finally {
      setLoading(false);
    }
  }, [
    targetRestaurantId,
    targetTableNumber,
    setActiveTable,
    setContextRestaurant,
  ]);

  useEffect(() => {
    void loadMenu();
  }, [loadMenu]);

  // Live Realtime updates whenever the owner creates, edits, or pauses an offer
  useEffect(() => {
    if (!restaurant?.id || !isSupabaseConfigured) return;
    return subscribeActiveOffers(restaurant.id, () => {
      void fetchActiveOffers(restaurant.id).then(setOffers);
    });
  }, [restaurant?.id]);

  const todaysSpecials = useMemo(
    () => menuItems.filter((item) => item.todays_special),
    [menuItems]
  );

  const sections = useMemo<MenuSectionGroup[]>(() => {
    const map = new Map<string, MenuSectionGroup>();
    for (const item of menuItems) {
      const existing = map.get(item.section);
      if (existing) {
        existing.items.push(item);
        if (item.section_order < existing.order) {
          existing.order = item.section_order;
        }
      } else {
        map.set(item.section, {
          section: item.section,
          order: item.section_order,
          items: [item],
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.order - b.order);
  }, [menuItems]);

  useEffect(() => {
    if (
      selectedSection !== 'All' &&
      !sections.some((group) => group.section === selectedSection)
    ) {
      setSelectedSection('All');
    }
  }, [sections, selectedSection]);

  const visibleSections = useMemo(() => {
    if (selectedSection === 'All') return sections;
    return sections.filter((group) => group.section === selectedSection);
  }, [sections, selectedSection]);

  const handlePlaceOrderFromCart = () => {
    setCartOpen(false);
    if (user && customer) {
      navigate('/checkout');
    } else {
      setAuthOpen(true);
    }
  };

  const themePrimary = restaurant?.theme_colors?.primary || '#5C3A21';
  const themeSecondary = restaurant?.theme_colors?.secondary || '#B85D3B';
  const themeAccent = restaurant?.theme_colors?.accent || '#D97706';
  const currency = restaurant?.currency || 'INR';

  return (
    <>
      <main
        className={`mx-auto w-full max-w-4xl space-y-5 px-3 pt-4 sm:px-5 ${
          itemCount > 0 ? 'pb-28' : 'pb-12'
        }`}
        style={
          {
            '--cafe-primary': themePrimary,
            '--cafe-secondary': themeSecondary,
            '--cafe-accent': themeAccent,
          } as React.CSSProperties
        }
      >
        {loading ? (
          <div className="space-y-4">
            <div className="h-44 animate-pulse rounded-3xl border border-[#E8DDD0] bg-white" />
            <div className="h-12 animate-pulse rounded-2xl border border-[#E8DDD0] bg-white" />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-36 animate-pulse rounded-2xl border border-[#E8DDD0] bg-white"
                />
              ))}
            </div>
          </div>
        ) : error ? (
          <ErrorBanner
            error={error}
            onRetry={() => void loadMenu()}
            actionLabel={
              error.code === 'INVALID_TABLE'
                ? 'Choose Table from QR Directory'
                : 'Open QR Directory'
            }
            actionTo="/qr"
          />
        ) : restaurant ? (
          <>
            <section
              aria-label="Cafe welcome and story"
              className="overflow-hidden rounded-3xl border border-[#E8DDD0] bg-white shadow-xs"
            >
              <div
                className="px-5 py-5 text-white sm:px-6 sm:py-6"
                style={{
                  background: `linear-gradient(135deg, ${themePrimary} 0%, ${themeSecondary} 100%)`,
                }}
              >
                <div className="flex items-start gap-4">
                  <img
                    src={logoSrc}
                    alt={`${restaurant.name} logo`}
                    onError={() => {
                      if (logoSrc !== FALLBACK_LOGO) {
                        setLogoSrc(FALLBACK_LOGO);
                      }
                    }}
                    className="h-16 w-16 shrink-0 rounded-2xl border-2 border-white/30 bg-white object-cover shadow-md sm:h-20 sm:w-20"
                  />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
                      <Coffee className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Freshly Brewed · Table #{targetTableNumber}</span>
                    </div>
                    <h1 className="font-serif text-2xl font-bold tracking-tight text-white sm:text-3xl">
                      {restaurant.name}
                    </h1>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/90">
                      {restaurant.address ? (
                        <span className="inline-flex items-center gap-1">
                          <MapPin
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{restaurant.address}</span>
                        </span>
                      ) : null}
                      {restaurant.phone ? (
                        <span className="inline-flex items-center gap-1">
                          <Phone
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{restaurant.phone}</span>
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>

              {restaurant.history_text ? (
                <div className="border-t border-[#E8DDD0] bg-[#FAF5EE]/65 px-5 py-3.5 sm:px-6">
                  <p className="text-xs leading-relaxed text-[#6E5849] sm:text-sm">
                    {restaurant.history_text}
                  </p>
                </div>
              ) : null}
            </section>

            <OffersInline offers={offers} currency={currency} placement="banner" />

            {todaysSpecials.length > 0 ? (
              <section
                aria-labelledby="todays-specials-heading"
                className="space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-white"
                      style={{ backgroundColor: themeAccent }}
                    >
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <h2
                        id="todays-specials-heading"
                        className="text-lg font-extrabold text-[#2A1B12]"
                      >
                        Today&apos;s Specials
                      </h2>
                      <p className="text-xs text-[#6E5849]">
                        Chef-picked cafe favourites prepared fresh today
                      </p>
                    </div>
                  </div>
                </div>

                <div className="no-scrollbar -mx-3 flex gap-3 overflow-x-auto px-3 pb-1 sm:-mx-5 sm:px-5">
                  {todaysSpecials.map((item) => (
                    <MenuItemCard
                      key={`special-${item.id}`}
                      item={item}
                      currency={currency}
                      compact
                    />
                  ))}
                </div>
              </section>
            ) : null}

            {sections.length > 0 ? (
              <>
                <OffersInline offers={offers} currency={currency} placement="menu_card" />
                <div className="sticky top-[61px] z-20 -mx-3 border-y border-[#E8DDD0] bg-[#FAF5EE]/95 px-3 py-2.5 backdrop-blur-md sm:-mx-5 sm:px-5">
                <nav
                  aria-label="Menu sections"
                  className="no-scrollbar flex items-center gap-2 overflow-x-auto"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedSection('All')}
                    aria-pressed={selectedSection === 'All'}
                    className={`inline-flex min-h-[44px] shrink-0 items-center rounded-full border px-4 text-xs font-bold transition sm:text-sm ${
                      selectedSection === 'All'
                        ? 'border-[#5C3A21] bg-[#5C3A21] text-white shadow-xs'
                        : 'border-[#E8DDD0] bg-white text-[#2A1B12] hover:bg-[#F3E9DC]'
                    }`}
                  >
                    All ({menuItems.length})
                  </button>

                  {sections.map((group) => {
                    const active = selectedSection === group.section;
                    return (
                      <button
                        key={group.section}
                        type="button"
                        onClick={() =>
                          setSelectedSection((current) =>
                            current === group.section ? 'All' : group.section
                          )
                        }
                        aria-pressed={active}
                        className={`inline-flex min-h-[44px] shrink-0 items-center rounded-full border px-4 text-xs font-bold whitespace-nowrap transition sm:text-sm ${
                          active
                            ? 'border-[#5C3A21] bg-[#5C3A21] text-white shadow-xs'
                            : 'border-[#E8DDD0] bg-white text-[#2A1B12] hover:bg-[#F3E9DC]'
                        }`}
                      >
                        {group.section}
                      </button>
                    );
                  })}
                </nav>
              </div>
              </>
            ) : null}

            {visibleSections.length === 0 ? (
              <div className="rounded-3xl border border-[#E8DDD0] bg-white p-8 text-center">
                <UtensilsCrossed
                  className="mx-auto mb-2 h-7 w-7 text-[#8C7362]"
                  aria-hidden="true"
                />
                <p className="text-sm font-semibold text-[#2A1B12]">
                  No dishes are listed on the menu right now.
                </p>
                <p className="mt-1 text-xs text-[#6E5849]">
                  Tap Call Waiter above if you need assistance at your table.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                {visibleSections.map((group) => (
                  <section
                    key={group.section}
                    aria-labelledby={`section-${group.section}`}
                    className="space-y-3"
                  >
                    <div className="flex items-baseline justify-between border-b border-[#E8DDD0] pb-1.5">
                      <h2
                        id={`section-${group.section}`}
                        className="text-lg font-extrabold text-[#2A1B12]"
                      >
                        {group.section}
                      </h2>
                      <span className="text-xs font-semibold text-[#6E5849]">
                        {group.items.length}{' '}
                        {group.items.length === 1 ? 'item' : 'items'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {group.items.map((item) => (
                        <MenuItemCard
                          key={item.id}
                          item={item}
                          currency={currency}
                        />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </>
        ) : null}
      </main>

      <OffersOverlays
        offers={offers}
        currency={currency}
        hasCartItems={itemCount > 0}
      />

      <FloatingCartBar
        onViewCart={() => setCartOpen(true)}
        currency={currency}
      />

      <CartDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        onPlaceOrder={handlePlaceOrderFromCart}
        currency={currency}
      />

      <AuthOtpModal
        isOpen={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={() => {
          setAuthOpen(false);
          navigate('/checkout');
        }}
        title="Verify Before Placing Order"
        subtitle="Verify your email with a quick 6-digit OTP to send your order to the kitchen."
      />
    </>
  );
}

export default MenuPage;
