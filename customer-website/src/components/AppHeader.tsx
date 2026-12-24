import { useState } from 'react';
import { BellRing, QrCode, UserCheck, UserRound } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { CallWaiterModal } from './CallWaiterModal';

export interface AppHeaderProps {
  onOpenCallWaiter?: () => void;
}

export function AppHeader({ onOpenCallWaiter }: AppHeaderProps) {
  const { activeTable, restaurant } = useCart();
  const { customer, user } = useAuth();
  const location = useLocation();
  const [waiterOpen, setWaiterOpen] = useState(false);
  const [logoSrc, setLogoSrc] = useState<string | null>(null);

  const restaurantName = restaurant?.name || 'Bocca Cafe';
  const effectiveLogo =
    logoSrc ?? restaurant?.logo_url ?? '/assets/bocca-logo.svg';

  const handleOpenWaiter = () => {
    if (onOpenCallWaiter) {
      onOpenCallWaiter();
    } else {
      setWaiterOpen(true);
    }
  };

  const menuLink = activeTable
    ? `/?restaurant=${encodeURIComponent(activeTable.restaurantId)}&table=${encodeURIComponent(activeTable.tableNumber)}`
    : '/';

  const isAccountActive = location.pathname.startsWith('/account');
  const isQrActive =
    location.pathname.startsWith('/qr') ||
    location.pathname.startsWith('/tables');

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-[#E8DDD0] bg-[#FAF5EE]/95 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-2 px-3 py-2 sm:px-5">
          <Link
            to={menuLink}
            className="flex min-h-[44px] min-w-0 items-center gap-2.5 rounded-xl pr-1"
          >
            <img
              src={effectiveLogo}
              alt={`${restaurantName} logo`}
              onError={() => setLogoSrc('/assets/bocca-logo.svg')}
              className="h-9 w-9 shrink-0 rounded-xl border border-[#E8DDD0] bg-white object-cover"
            />
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-[#2A1B12] sm:text-base">
                {restaurantName}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center rounded-full bg-[#5C3A21]/10 px-2 py-0.5 text-[11px] font-bold text-[#5C3A21]">
                  {activeTable
                    ? `Table #${activeTable.tableNumber}`
                    : 'Select Table'}
                </span>
              </div>
            </div>
          </Link>

          <nav
            aria-label="Primary cafe navigation"
            className="flex shrink-0 items-center gap-1.5"
          >
            <Link
              to="/qr"
              aria-label="QR Table Directory"
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition sm:px-3 ${
                isQrActive
                  ? 'border-[#5C3A21] bg-[#5C3A21] text-white'
                  : 'border-[#E8DDD0] bg-white text-[#2A1B12] hover:bg-[#F3E9DC]'
              }`}
            >
              <QrCode className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Tables / QR</span>
              <span className="sm:hidden">QR</span>
            </Link>

            <Link
              to="/account"
              aria-label="Customer Account"
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition sm:px-3 ${
                isAccountActive
                  ? 'border-[#5C3A21] bg-[#5C3A21] text-white'
                  : 'border-[#E8DDD0] bg-white text-[#2A1B12] hover:bg-[#F3E9DC]'
              }`}
            >
              {customer || user ? (
                <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <UserRound className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span className="hidden max-w-[90px] truncate sm:inline">
                {customer?.name ? customer.name.split(' ')[0] : 'Account'}
              </span>
            </Link>

            <button
              type="button"
              onClick={handleOpenWaiter}
              className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#B85D3B] px-3 text-xs font-bold text-white shadow-sm transition hover:bg-[#9E4D2F] sm:px-3.5 sm:text-sm"
            >
              <BellRing className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Call Waiter</span>
            </button>
          </nav>
        </div>
      </header>

      {!onOpenCallWaiter ? (
        <CallWaiterModal
          isOpen={waiterOpen}
          onClose={() => setWaiterOpen(false)}
        />
      ) : null}
    </>
  );
}
