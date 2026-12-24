import React, { useMemo, useState } from 'react';
import {
  ClipboardList,
  CreditCard,
  BellRing,
  UtensilsCrossed,
  QrCode,
  BarChart3,
  Settings,
  LogOut,
  AlertCircle,
  X,
  Coffee,
  Gift,
} from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { LoginScreen } from './components/LoginScreen';
import { ForcePasswordResetModal } from './components/ForcePasswordResetModal';
import { LiveOrdersView } from './components/LiveOrdersView';
import { PaymentsView } from './components/PaymentsView';
import { RequestsComplaintsView } from './components/RequestsComplaintsView';
import { MenuManagerView } from './components/MenuManagerView';
import { OffersWinbackView } from './components/OffersWinbackView';
import { TablesQrView } from './components/TablesQrView';
import { DailySalesView } from './components/DailySalesView';
import { SettingsView } from './components/SettingsView';
import type { AppTab, StaffRole } from './types';

const NAV_ITEMS: { key: AppTab; label: string; icon: React.ReactNode; roles: StaffRole[] }[] = [
  { key: 'orders', label: 'Orders', icon: <ClipboardList className="w-5 h-5" />, roles: ['owner', 'kitchen', 'waiter'] },
  { key: 'requests', label: 'Requests', icon: <BellRing className="w-5 h-5" />, roles: ['owner', 'waiter'] },
  { key: 'payments', label: 'Payments', icon: <CreditCard className="w-5 h-5" />, roles: ['owner', 'waiter'] },
  { key: 'menu', label: 'Menu', icon: <UtensilsCrossed className="w-5 h-5" />, roles: ['owner'] },
  { key: 'offers', label: 'Offers', icon: <Gift className="w-5 h-5" />, roles: ['owner'] },
  { key: 'tables', label: 'QR Codes', icon: <QrCode className="w-5 h-5" />, roles: ['owner', 'waiter'] },
  { key: 'sales', label: 'Sales', icon: <BarChart3 className="w-5 h-5" />, roles: ['owner'] },
  { key: 'settings', label: 'Settings', icon: <Settings className="w-5 h-5" />, roles: ['owner'] },
];

const DashboardShell: React.FC = () => {
  const { staff, needsPasswordReset, restaurant, orders, requests, complaints, customers, signOut, error, clearError, isDemoMode } = useApp();
  const allowedTabs = useMemo(
    () => NAV_ITEMS.filter((item) => staff && item.roles.includes(staff.role)),
    [staff]
  );
  const [activeTab, setActiveTab] = useState<AppTab>('orders');

  if (!staff) {
    return <LoginScreen />;
  }

  const currentTab = allowedTabs.some((t) => t.key === activeTab) ? activeTab : allowedTabs[0].key;
  const newOrderBadge = orders.filter((o) => o.status === 'received').length;
  const openReqBadge =
    requests.filter((r) => r.status === 'open').length + complaints.filter((c) => c.status !== 'resolved').length;
  const winbackBadge = customers.filter(
    (c) => c.visit_count >= 2 && c.days_since_last_visit >= 3 && c.days_since_last_visit <= 5
  ).length;

  const badgeFor = (key: AppTab) => {
    if (key === 'orders') return newOrderBadge;
    if (key === 'requests') return openReqBadge;
    if (key === 'offers') return winbackBadge;
    return 0;
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#FAF5EE] text-[#2A1B12]">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col bg-white border-r border-[#E8DDCF] shrink-0 no-print">
        <div
          className="p-5 text-white flex items-center gap-3"
          style={{ backgroundColor: restaurant.theme_colors.primary }}
        >
          <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <Coffee className="w-5 h-5 text-amber-200" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-base truncate">{restaurant.name}</div>
            <div className="text-[11px] uppercase tracking-wider text-white/80">
              {staff.role} Console
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {allowedTabs.map((item) => {
            const badge = badgeFor(item.key);
            const active = currentTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
                  active ? 'bg-stone-900 text-white' : 'text-stone-700 hover:bg-stone-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  {item.label}
                </span>
                {badge > 0 && (
                  <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-amber-500 text-white">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-stone-200 space-y-2">
          <div className="text-xs">
            <div className="font-bold text-stone-900 truncate">{staff.full_name}</div>
            <div className="text-stone-500 truncate">{staff.email}</div>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            className="w-full py-2 px-3 rounded-xl border border-stone-200 text-xs font-semibold text-stone-700 hover:bg-stone-50 flex items-center justify-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" /> Switch Role / Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Header */}
        <header
          className="md:hidden text-white px-4 py-3 flex items-center justify-between no-print sticky top-0 z-30 shadow-sm"
          style={{ backgroundColor: restaurant.theme_colors.primary }}
        >
          <div className="min-w-0">
            <div className="font-bold text-base truncate">{restaurant.name}</div>
            <div className="text-[11px] uppercase tracking-wider text-white/80">
              {staff.role} · {staff.full_name}
            </div>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            className="p-2 rounded-xl bg-white/15 hover:bg-white/25"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </header>

        <main className="flex-1 p-4 md:p-6 pb-24 md:pb-8 max-w-7xl w-full mx-auto space-y-4">
          {isDemoMode && (
            <div className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs no-print">
              <strong>Local Preview Mode:</strong> Changes are saved in your browser. Connect your shared Supabase URL and anon key in{' '}
              <code className="bg-amber-100 px-1 rounded">.env</code> to sync live with the Customer Website.
            </div>
          )}

          {error && (
            <div className="flex items-start justify-between gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm no-print">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
              <button type="button" onClick={clearError}>
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {currentTab === 'orders' && <LiveOrdersView />}
          {currentTab === 'requests' && <RequestsComplaintsView />}
          {currentTab === 'payments' && <PaymentsView />}
          {currentTab === 'menu' && <MenuManagerView />}
          {currentTab === 'offers' && <OffersWinbackView />}
          {currentTab === 'tables' && <TablesQrView />}
          {currentTab === 'sales' && <DailySalesView />}
          {currentTab === 'settings' && <SettingsView />}
        </main>

        {needsPasswordReset && <ForcePasswordResetModal />}

        {/* Mobile Bottom Tab Bar */}
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-stone-200 flex overflow-x-auto no-print">
          {allowedTabs.map((item) => {
            const badge = badgeFor(item.key);
            const active = currentTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`relative flex-1 min-w-[64px] flex flex-col items-center justify-center py-2.5 px-1 text-[10px] font-semibold transition ${
                  active ? 'text-stone-900' : 'text-stone-400'
                }`}
              >
                {item.icon}
                <span className="mt-0.5">{item.label}</span>
                {badge > 0 && (
                  <span className="absolute top-1.5 right-3 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-white text-[9px] font-bold flex items-center justify-center">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};

export function App() {
  return (
    <AppProvider>
      <DashboardShell />
    </AppProvider>
  );
}

export default App;
