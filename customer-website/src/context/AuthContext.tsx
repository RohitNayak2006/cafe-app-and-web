import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import * as authService from '../services/authService';
import type { CouponRow, CustomerRow } from '../types/database';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  customer: CustomerRow | null;
  coupon: CouponRow | null;
  activeCoupon: CouponRow | null;
  loading: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [customer, setCustomer] = useState<CustomerRow | null>(null);
  const [coupon, setCoupon] = useState<CouponRow | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);

  const loadCustomerSnapshot = useCallback(async () => {
    if (!supabase) {
      setCustomer(null);
      setCoupon(null);
      return;
    }
    try {
      const snapshot = await authService.fetchCustomerProfileAndCoupon();
      setCustomer(snapshot.customer);
      setCoupon(snapshot.coupon);
    } catch {
      // Keep auth context resilient if profile fetch momentarily fails
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    setSession(data.session ?? null);
    if (data.session) {
      await loadCustomerSnapshot();
    } else {
      setCustomer(null);
      setCoupon(null);
    }
  }, [loadCustomerSnapshot]);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;

    void (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!mounted) return;
        setSession(data.session ?? null);
        if (data.session) {
          await loadCustomerSnapshot();
        } else {
          setCustomer(null);
          setCoupon(null);
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    })();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      if (nextSession) {
        void loadCustomerSnapshot();
      } else {
        setCustomer(null);
        setCoupon(null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadCustomerSnapshot]);

  const handleSignOut = useCallback(async () => {
    await authService.signOut();
    setSession(null);
    setCustomer(null);
    setCoupon(null);
  }, []);

  const activeCoupon = useMemo(() => {
    if (!coupon || coupon.used) return null;
    return coupon;
  }, [coupon]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      customer,
      coupon,
      activeCoupon,
      loading,
      refreshProfile,
      signOut: handleSignOut,
    }),
    [session, customer, coupon, activeCoupon, loading, refreshProfile, handleSignOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return ctx;
}
