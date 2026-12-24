import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type {
  CafeTable,
  Complaint,
  MenuItem,
  Order,
  OrderStatus,
  PaymentMethod,
  Restaurant,
  ServiceRequest,
  StaffMember,
  StaffRole,
} from '../types';
import {
  demoStaffAccounts,
  initialComplaints,
  initialMenuItems,
  initialOrders,
  initialRequests,
  initialRestaurant,
  initialTables,
} from '../lib/demoData';
import { formatError, isSupabaseConfigured, supabase } from '../lib/supabase';
import { playAlertSound } from '../lib/sound';

const DEMO_STORAGE_KEY = 'cafeops_demo_state_v1';

interface DemoSnapshot {
  restaurant: Restaurant;
  tables: CafeTable[];
  menuItems: MenuItem[];
  orders: Order[];
  requests: ServiceRequest[];
  complaints: Complaint[];
}

interface AppContextValue {
  isDemoMode: boolean;
  loading: boolean;
  error: string | null;
  clearError: () => void;
  staff: StaffMember | null;
  restaurant: Restaurant;
  tables: CafeTable[];
  menuItems: MenuItem[];
  orders: Order[];
  requests: ServiceRequest[];
  complaints: Complaint[];
  soundEnabled: boolean;
  setSoundEnabled: (v: boolean) => void;
  signInWithPassword: (email: string, password: string) => Promise<void>;
  signInDemoRole: (role: StaffRole) => void;
  signOut: () => Promise<void>;
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  markOrderPaid: (orderId: string, method: PaymentMethod) => Promise<void>;
  simulateIncomingOrder: () => void;
  acceptServiceRequest: (requestId: string) => Promise<void>;
  completeServiceRequest: (requestId: string) => Promise<void>;
  resolveComplaint: (complaintId: string, note: string) => Promise<void>;
  saveMenuItem: (item: Omit<MenuItem, 'id' | 'restaurant_id'> & { id?: string }) => Promise<void>;
  deleteMenuItem: (id: string) => Promise<void>;
  toggleItemAvailable: (id: string) => Promise<void>;
  toggleItemSpecial: (id: string) => Promise<void>;
  moveSectionOrder: (section: string, direction: 'up' | 'down') => Promise<void>;
  addTable: (tableNumber: string, label: string, capacity: number) => Promise<void>;
  deleteTable: (id: string) => Promise<void>;
  updateRestaurantSettings: (patch: Partial<Restaurant>) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadDemoSnapshot(): DemoSnapshot {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as DemoSnapshot;
    }
  } catch {
    // Fallback to initial seed snapshot
  }
  return {
    restaurant: initialRestaurant,
    tables: initialTables,
    menuItems: initialMenuItems,
    orders: initialOrders,
    requests: initialRequests,
    complaints: initialComplaints,
  };
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isDemoMode = !isSupabaseConfigured;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [staff, setStaff] = useState<StaffMember | null>(() => {
    const savedRole = sessionStorage.getItem('cafeops_demo_role') as StaffRole | null;
    if (isDemoMode && savedRole) {
      return demoStaffAccounts.find((s) => s.role === savedRole) || null;
    }
    return null;
  });

  const initialDemo = isDemoMode ? loadDemoSnapshot() : null;

  const [restaurant, setRestaurant] = useState<Restaurant>(initialDemo?.restaurant || initialRestaurant);
  const [tables, setTables] = useState<CafeTable[]>(initialDemo?.tables || initialTables);
  const [menuItems, setMenuItems] = useState<MenuItem[]>(initialDemo?.menuItems || initialMenuItems);
  const [orders, setOrders] = useState<Order[]>(initialDemo?.orders || initialOrders);
  const [requests, setRequests] = useState<ServiceRequest[]>(initialDemo?.requests || initialRequests);
  const [complaints, setComplaints] = useState<Complaint[]>(initialDemo?.complaints || initialComplaints);

  // Sync brand colours dynamically to CSS variables
  useEffect(() => {
    const root = document.documentElement;
    const c = restaurant.theme_colors;
    root.style.setProperty('--brand-primary', c.primary || '#5C3A21');
    root.style.setProperty('--brand-secondary', c.secondary || '#B85D3B');
    root.style.setProperty('--brand-accent', c.accent || '#D97706');
    root.style.setProperty('--brand-bg', c.background || '#FAF5EE');
    root.style.setProperty('--brand-surface', c.surface || '#FFFFFF');
    root.style.setProperty('--brand-text', c.text || '#2A1B12');
  }, [restaurant.theme_colors]);

  // Persist demo snapshot in browser storage for reload continuity
  useEffect(() => {
    if (!isDemoMode) return;
    try {
      const snap: DemoSnapshot = { restaurant, tables, menuItems, orders, requests, complaints };
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(snap));
    } catch {
      // Ignore storage quota errors
    }
  }, [isDemoMode, restaurant, tables, menuItems, orders, requests, complaints]);

  const loadSupabaseRestaurantData = useCallback(async (restaurantId: string) => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const [restRes, tblRes, menuRes, ordRes, reqRes, cmpRes] = await Promise.all([
        supabase.from('restaurants').select('*').eq('id', restaurantId).single(),
        supabase.from('tables').select('*').eq('restaurant_id', restaurantId).order('table_number'),
        supabase
          .from('menu_items')
          .select('*')
          .eq('restaurant_id', restaurantId)
          .order('section_order')
          .order('sort_order'),
        supabase
          .from('orders')
          .select('*, order_items(*), customers(name)')
          .eq('restaurant_id', restaurantId)
          .order('created_at', { ascending: false })
          .limit(100),
        supabase
          .from('service_requests')
          .select('*')
          .eq('restaurant_id', restaurantId)
          .order('created_at', { ascending: false })
          .limit(100),
        supabase
          .from('complaints')
          .select('*, customers(name), orders(order_number)')
          .eq('restaurant_id', restaurantId)
          .order('created_at', { ascending: false })
          .limit(100),
      ]);

      if (restRes.error) throw restRes.error;
      if (tblRes.error) throw tblRes.error;
      if (menuRes.error) throw menuRes.error;
      if (ordRes.error) throw ordRes.error;
      if (reqRes.error) throw reqRes.error;
      if (cmpRes.error) throw cmpRes.error;

      setRestaurant(restRes.data as Restaurant);
      setTables((tblRes.data || []) as CafeTable[]);
      setMenuItems((menuRes.data || []) as MenuItem[]);
      setOrders(
        ((ordRes.data || []) as Record<string, unknown>[]).map((row) => ({
          ...(row as unknown as Order),
          customer_name: (row.customers as { name?: string } | null)?.name || 'Guest',
          items: (row.order_items as Order['items']) || [],
        }))
      );
      setRequests((reqRes.data || []) as ServiceRequest[]);
      setComplaints(
        ((cmpRes.data || []) as Record<string, unknown>[]).map((row) => ({
          ...(row as unknown as Complaint),
          customer_name: (row.customers as { name?: string } | null)?.name || 'Guest',
          order_number: (row.orders as { order_number?: string } | null)?.order_number || undefined,
        }))
      );
    } catch (err) {
      setError(formatError(err, 'Check your Supabase connection and RLS policies, then refresh.'));
    } finally {
      setLoading(false);
    }
  }, []);

  // Restore Supabase auth session on load
  useEffect(() => {
    if (!supabase) return;
    let mounted = true;
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session?.user || !mounted) return;
      const { data: staffRow, error: staffErr } = await supabase
        .from('staff')
        .select('*')
        .eq('user_id', data.session.user.id)
        .eq('active', true)
        .single();
      if (staffErr || !staffRow || !mounted) return;
      setStaff(staffRow as StaffMember);
      await loadSupabaseRestaurantData(staffRow.restaurant_id);
    })();
    return () => {
      mounted = false;
    };
  }, [loadSupabaseRestaurantData]);

  // Realtime subscriptions on orders, service_requests, complaints
  useEffect(() => {
    if (!supabase || !staff) return;
    const channel = supabase
      .channel(`staff-live-${staff.restaurant_id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders', filter: `restaurant_id=eq.${staff.restaurant_id}` },
        (payload) => {
          if (payload.eventType === 'INSERT' && soundEnabled) {
            playAlertSound('order');
          }
          void loadSupabaseRestaurantData(staff.restaurant_id);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'service_requests', filter: `restaurant_id=eq.${staff.restaurant_id}` },
        (payload) => {
          if (payload.eventType === 'INSERT' && soundEnabled) {
            playAlertSound('request');
          }
          void loadSupabaseRestaurantData(staff.restaurant_id);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'complaints', filter: `restaurant_id=eq.${staff.restaurant_id}` },
        () => {
          void loadSupabaseRestaurantData(staff.restaurant_id);
        }
      )
      .subscribe();

    return () => {
      if (supabase) void supabase.removeChannel(channel);
    };
  }, [staff, soundEnabled, loadSupabaseRestaurantData]);

  const signInWithPassword = async (email: string, password: string) => {
    setError(null);
    if (!supabase) {
      throw new Error(
        'Supabase is not configured in .env yet. Copy .env.example to .env with your shared project URL and key, or use the quick preview roles below.'
      );
    }
    setLoading(true);
    try {
      const { data, error: authErr } = await supabase.auth.signInWithPassword({ email, password });
      if (authErr || !data.user) {
        throw new Error(authErr?.message || 'Sign in failed. Check your email and password and try again.');
      }
      const { data: staffRow, error: staffErr } = await supabase
        .from('staff')
        .select('*')
        .eq('user_id', data.user.id)
        .eq('active', true)
        .single();
      if (staffErr || !staffRow) {
        await supabase.auth.signOut();
        throw new Error(
          'Your account is not linked to an active staff role. Ask the restaurant owner to add your user ID in the staff table.'
        );
      }
      setStaff(staffRow as StaffMember);
      await loadSupabaseRestaurantData(staffRow.restaurant_id);
    } catch (err) {
      setError(formatError(err));
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const signInDemoRole = (role: StaffRole) => {
    const found = demoStaffAccounts.find((s) => s.role === role);
    if (!found) return;
    setError(null);
    sessionStorage.setItem('cafeops_demo_role', role);
    setStaff(found);
  };

  const signOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    sessionStorage.removeItem('cafeops_demo_role');
    setStaff(null);
  };

  const updateOrderStatus = async (orderId: string, status: OrderStatus) => {
    setError(null);
    if (supabase && staff) {
      const { error: err } = await supabase
        .from('orders')
        .update({ status })
        .eq('id', orderId)
        .eq('restaurant_id', staff.restaurant_id);
      if (err) {
        setError(formatError(err, 'Could not update order status. Refresh and try again.'));
        return;
      }
    }
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status, updated_at: new Date().toISOString() } : o))
    );
  };

  const markOrderPaid = async (orderId: string, method: PaymentMethod) => {
    setError(null);
    if (method !== 'cash' && method !== 'card') {
      setError('Only cash or physical card orders can be marked paid by staff. Online payments confirm automatically via webhook.');
      return;
    }
    if (supabase && staff) {
      const { error: err } = await supabase.rpc('mark_offline_order_paid', {
        p_order_id: orderId,
        p_payment_method: method,
      });
      if (err) {
        setError(formatError(err, 'Ensure you are logged in as owner or waiter and try again.'));
        return;
      }
    }
    const nowIso = new Date().toISOString();
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? { ...o, payment_method: method, payment_status: 'paid', paid_at: nowIso, updated_at: nowIso }
          : o
      )
    );
  };

  const simulateIncomingOrder = () => {
    const tbl = tables[Math.floor(Math.random() * tables.length)] || tables[0];
    const available = menuItems.filter((m) => m.available);
    const pick = available[Math.floor(Math.random() * available.length)] || menuItems[0];
    const qty = Math.random() > 0.5 ? 2 : 1;
    const subtotal = pick.price * qty;
    const code = `ORD-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const newOrder: Order = {
      id: `ord-${Date.now()}`,
      order_number: code,
      restaurant_id: restaurant.id,
      table_id: tbl.id,
      table_number: tbl.table_number,
      customer_id: 'cust-walkin',
      customer_name: 'Walk-in Guest',
      status: 'received',
      subtotal,
      discount_amount: 0,
      total: subtotal,
      coupon_used: false,
      kitchen_note: 'Serve hot please!',
      payment_method: Math.random() > 0.4 ? 'cash' : 'card',
      payment_status: 'payment_pending',
      payment_failure_reason: null,
      payment_reference: null,
      paid_at: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      items: [{ id: `oi-${Date.now()}`, order_id: `ord-${Date.now()}`, item_id: pick.id, item_name: pick.name, quantity: qty, price: pick.price }],
    };
    setOrders((prev) => [newOrder, ...prev]);
    if (soundEnabled) playAlertSound('order');
  };

  const acceptServiceRequest = async (requestId: string) => {
    setError(null);
    const nowIso = new Date().toISOString();
    if (supabase && staff) {
      const { error: err } = await supabase
        .from('service_requests')
        .update({ status: 'accepted', accepted_by: staff.user_id, accepted_at: nowIso })
        .eq('id', requestId)
        .eq('restaurant_id', staff.restaurant_id);
      if (err) {
        setError(formatError(err, 'Could not accept waiter request. Please refresh and retry.'));
        return;
      }
    }
    setRequests((prev) =>
      prev.map((r) => (r.id === requestId ? { ...r, status: 'accepted', accepted_by: staff?.user_id || null, accepted_at: nowIso } : r))
    );
  };

  const completeServiceRequest = async (requestId: string) => {
    setError(null);
    if (supabase && staff) {
      const { error: err } = await supabase
        .from('service_requests')
        .update({ status: 'completed' })
        .eq('id', requestId)
        .eq('restaurant_id', staff.restaurant_id);
      if (err) {
        setError(formatError(err, 'Could not close request. Please try again.'));
        return;
      }
    }
    setRequests((prev) => prev.map((r) => (r.id === requestId ? { ...r, status: 'completed' } : r)));
  };

  const resolveComplaint = async (complaintId: string, note: string) => {
    setError(null);
    const nowIso = new Date().toISOString();
    if (supabase && staff) {
      const { error: err } = await supabase
        .from('complaints')
        .update({ status: 'resolved', resolution_note: note, resolved_by: staff.user_id, resolved_at: nowIso })
        .eq('id', complaintId)
        .eq('restaurant_id', staff.restaurant_id);
      if (err) {
        setError(formatError(err, 'Could not mark complaint resolved. Please retry.'));
        return;
      }
    }
    setComplaints((prev) =>
      prev.map((c) => (c.id === complaintId ? { ...c, status: 'resolved', resolution_note: note, resolved_at: nowIso } : c))
    );
  };

  const saveMenuItem = async (item: Omit<MenuItem, 'id' | 'restaurant_id'> & { id?: string }) => {
    setError(null);
    if (supabase && staff) {
      if (item.id) {
        const { error: err } = await supabase
          .from('menu_items')
          .update({
            name: item.name,
            price: item.price,
            section: item.section,
            section_order: item.section_order,
            sort_order: item.sort_order,
            photo_url: item.photo_url,
            description: item.description,
            is_veg: item.is_veg,
            available: item.available,
            todays_special: item.todays_special,
          })
          .eq('id', item.id)
          .eq('restaurant_id', staff.restaurant_id);
        if (err) {
          setError(formatError(err, 'Could not save menu item. Ensure you are signed in as owner.'));
          return;
        }
      } else {
        const { data, error: err } = await supabase
          .from('menu_items')
          .insert({
            restaurant_id: staff.restaurant_id,
            name: item.name,
            price: item.price,
            section: item.section,
            section_order: item.section_order,
            sort_order: item.sort_order,
            photo_url: item.photo_url,
            description: item.description,
            is_veg: item.is_veg,
            available: item.available,
            todays_special: item.todays_special,
          })
          .select()
          .single();
        if (err) {
          setError(formatError(err, 'Could not add menu item. Check price and try again.'));
          return;
        }
        setMenuItems((prev) => [...prev, data as MenuItem]);
        return;
      }
    }
    if (item.id) {
      setMenuItems((prev) =>
        prev.map((m) => (m.id === item.id ? { ...m, ...item, id: m.id, restaurant_id: restaurant.id } : m))
      );
    } else {
      setMenuItems((prev) => [
        ...prev,
        { ...item, id: `m-${Date.now()}`, restaurant_id: restaurant.id },
      ]);
    }
  };

  const deleteMenuItem = async (id: string) => {
    setError(null);
    if (supabase && staff) {
      const { error: err } = await supabase
        .from('menu_items')
        .delete()
        .eq('id', id)
        .eq('restaurant_id', staff.restaurant_id);
      if (err) {
        setError(formatError(err, 'This item may belong to an existing order. Try marking it Sold Out instead.'));
        return;
      }
    }
    setMenuItems((prev) => prev.filter((m) => m.id !== id));
  };

  const toggleItemAvailable = async (id: string) => {
    const target = menuItems.find((m) => m.id === id);
    if (!target) return;
    await saveMenuItem({ ...target, available: !target.available });
  };

  const toggleItemSpecial = async (id: string) => {
    const target = menuItems.find((m) => m.id === id);
    if (!target) return;
    await saveMenuItem({ ...target, todays_special: !target.todays_special });
  };

  const moveSectionOrder = async (section: string, direction: 'up' | 'down') => {
    const distinct = Array.from(
      new Map(menuItems.map((m) => [m.section, m.section_order])).entries()
    ).sort((a, b) => a[1] - b[1]);
    const idx = distinct.findIndex(([name]) => name === section);
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (idx === -1 || swapIdx < 0 || swapIdx >= distinct.length) return;
    const newOrder = distinct.map(([name], i) => {
      if (i === idx) return [distinct[swapIdx][0], i + 1] as const;
      if (i === swapIdx) return [distinct[idx][0], i + 1] as const;
      return [name, i + 1] as const;
    });
    const map = new Map(newOrder);
    if (supabase && staff) {
      for (const [secName, secOrd] of newOrder) {
        await supabase
          .from('menu_items')
          .update({ section_order: secOrd })
          .eq('restaurant_id', staff.restaurant_id)
          .eq('section', secName);
      }
    }
    setMenuItems((prev) =>
      prev.map((m) => ({ ...m, section_order: map.get(m.section) ?? m.section_order }))
    );
  };

  const addTable = async (tableNumber: string, label: string, capacity: number) => {
    setError(null);
    const clean = tableNumber.trim();
    if (!clean) {
      setError('Enter a valid table number (for example, 9 or A1) before adding.');
      return;
    }
    if (tables.some((t) => t.table_number === clean)) {
      setError(`Table ${clean} already exists. Pick a different table number.`);
      return;
    }
    if (supabase && staff) {
      const { data, error: err } = await supabase
        .from('tables')
        .insert({
          restaurant_id: staff.restaurant_id,
          table_number: clean,
          label: label.trim() || `Table ${clean}`,
          capacity,
          active: true,
        })
        .select()
        .single();
      if (err) {
        setError(formatError(err, 'Could not add table. Ensure you are signed in as owner.'));
        return;
      }
      setTables((prev) => [...prev, data as CafeTable]);
      return;
    }
    setTables((prev) => [
      ...prev,
      {
        id: `tbl-${Date.now()}`,
        restaurant_id: restaurant.id,
        table_number: clean,
        label: label.trim() || `Table ${clean}`,
        capacity,
        active: true,
      },
    ]);
  };

  const deleteTable = async (id: string) => {
    setError(null);
    if (supabase && staff) {
      const { error: err } = await supabase
        .from('tables')
        .delete()
        .eq('id', id)
        .eq('restaurant_id', staff.restaurant_id);
      if (err) {
        setError(formatError(err, 'Cannot delete a table linked to past orders.'));
        return;
      }
    }
    setTables((prev) => prev.filter((t) => t.id !== id));
  };

  const updateRestaurantSettings = async (patch: Partial<Restaurant>) => {
    setError(null);
    if (supabase && staff) {
      const { error: err } = await supabase
        .from('restaurants')
        .update({
          name: patch.name ?? restaurant.name,
          logo_url: patch.logo_url ?? restaurant.logo_url,
          theme_colors: patch.theme_colors ?? restaurant.theme_colors,
          history_text: patch.history_text ?? restaurant.history_text,
          address: patch.address ?? restaurant.address,
          phone: patch.phone ?? restaurant.phone,
        })
        .eq('id', staff.restaurant_id);
      if (err) {
        setError(formatError(err, 'Only restaurant owners can save appearance settings.'));
        return;
      }
    }
    setRestaurant((prev) => ({ ...prev, ...patch }));
  };

  return (
    <AppContext.Provider
      value={{
        isDemoMode,
        loading,
        error,
        clearError: () => setError(null),
        staff,
        restaurant,
        tables,
        menuItems,
        orders,
        requests,
        complaints,
        soundEnabled,
        setSoundEnabled,
        signInWithPassword,
        signInDemoRole,
        signOut,
        updateOrderStatus,
        markOrderPaid,
        simulateIncomingOrder,
        acceptServiceRequest,
        completeServiceRequest,
        resolveComplaint,
        saveMenuItem,
        deleteMenuItem,
        toggleItemAvailable,
        toggleItemSpecial,
        moveSectionOrder,
        addTable,
        deleteTable,
        updateRestaurantSettings,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
