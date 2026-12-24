import { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppHeader } from './components/AppHeader';
import { CallWaiterModal } from './components/CallWaiterModal';
import { ErrorBanner } from './components/ErrorBanner';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { toActionableError } from './lib/errors';
import { isSupabaseConfigured } from './lib/supabase';
import { AccountPage } from './pages/AccountPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { MenuPage } from './pages/MenuPage';
import { OrderTrackingPage } from './pages/OrderTrackingPage';
import { QrDirectoryPage } from './pages/QrDirectoryPage';

function AppShell() {
  const [waiterOpen, setWaiterOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#FAF5EE] text-[#2A1B12]">
      <AppHeader onOpenCallWaiter={() => setWaiterOpen(true)} />

      {!isSupabaseConfigured ? (
        <div className="mx-auto w-full max-w-4xl px-3 pt-4 sm:px-5">
          <ErrorBanner error={toActionableError('SUPABASE_NOT_CONFIGURED')} />
        </div>
      ) : null}

      <Routes>
        <Route path="/" element={<MenuPage />} />
        <Route
          path="/r/:restaurantId/t/:tableNumber"
          element={<MenuPage />}
        />
        <Route path="/qr" element={<QrDirectoryPage />} />
        <Route path="/tables" element={<QrDirectoryPage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/orders/:orderId" element={<OrderTrackingPage />} />
        <Route path="/account" element={<AccountPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <CallWaiterModal
        isOpen={waiterOpen}
        onClose={() => setWaiterOpen(false)}
      />
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <AppShell />
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
