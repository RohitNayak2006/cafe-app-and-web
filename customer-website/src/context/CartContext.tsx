import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { MenuItemRow, RestaurantRow } from '../types/database';
import {
  DEFAULT_RESTAURANT_ID,
  DEFAULT_TABLE_NUMBER,
  type ActiveTableContext,
  type CartItem,
  type CartState,
} from '../types/domain';

const ACTIVE_TABLE_STORAGE_KEY = 'bocca_active_table';

export function getCartStorageKey(
  restaurantId: string,
  tableNumber: string
): string {
  return `bocca_cart:${restaurantId}:${tableNumber}`;
}

function readStoredActiveTable(): ActiveTableContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ACTIVE_TABLE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveTableContext>;
    if (
      parsed &&
      typeof parsed.tableId === 'string' &&
      parsed.tableId.trim() !== '' &&
      typeof parsed.tableNumber === 'string' &&
      parsed.tableNumber.trim() !== ''
    ) {
      return {
        restaurantId:
          typeof parsed.restaurantId === 'string' && parsed.restaurantId.trim()
            ? parsed.restaurantId
            : DEFAULT_RESTAURANT_ID,
        tableId: parsed.tableId,
        tableNumber: parsed.tableNumber,
        tableLabel:
          typeof parsed.tableLabel === 'string' && parsed.tableLabel.trim()
            ? parsed.tableLabel
            : `Table ${parsed.tableNumber}`,
      };
    }
  } catch {
    return null;
  }
  return null;
}

function createEmptyCart(
  restaurantId: string,
  tableId: string,
  tableNumber: string
): CartState {
  return {
    restaurantId,
    tableId,
    tableNumber,
    items: [],
    kitchenNote: '',
    updatedAt: new Date().toISOString(),
  };
}

function readStoredCart(
  restaurantId: string,
  tableId: string,
  tableNumber: string
): CartState {
  if (typeof window === 'undefined') {
    return createEmptyCart(restaurantId, tableId, tableNumber);
  }
  try {
    const raw = window.localStorage.getItem(
      getCartStorageKey(restaurantId, tableNumber)
    );
    if (!raw) {
      return createEmptyCart(restaurantId, tableId, tableNumber);
    }
    const parsed = JSON.parse(raw) as Partial<CartState>;
    const items = Array.isArray(parsed.items)
      ? parsed.items
          .filter(
            (it): it is CartItem =>
              Boolean(it) &&
              typeof it.itemId === 'string' &&
              typeof it.name === 'string' &&
              typeof it.price === 'number' &&
              typeof it.quantity === 'number' &&
              it.quantity > 0
          )
          .map((it) => ({
            itemId: it.itemId,
            name: it.name,
            price: Number(it.price),
            photoUrl: it.photoUrl ?? null,
            isVeg: Boolean(it.isVeg),
            quantity: Math.floor(it.quantity),
          }))
      : [];
    return {
      restaurantId,
      tableId:
        typeof parsed.tableId === 'string' && parsed.tableId
          ? parsed.tableId
          : tableId,
      tableNumber,
      items,
      kitchenNote:
        typeof parsed.kitchenNote === 'string' ? parsed.kitchenNote : '',
      updatedAt:
        typeof parsed.updatedAt === 'string'
          ? parsed.updatedAt
          : new Date().toISOString(),
    };
  } catch {
    return createEmptyCart(restaurantId, tableId, tableNumber);
  }
}

interface CartContextValue {
  activeTable: ActiveTableContext | null;
  setActiveTable: (table: ActiveTableContext) => void;
  restaurant: RestaurantRow | null;
  setRestaurant: (restaurant: RestaurantRow | null) => void;
  cart: CartState;
  addItem: (item: MenuItemRow) => boolean;
  decrementItem: (itemId: string) => void;
  setItemQuantity: (itemId: string, quantity: number) => void;
  setKitchenNote: (note: string) => void;
  clearCart: () => void;
  getItemQuantity: (itemId: string) => number;
  itemCount: number;
  subtotal: number;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const [activeTable, setActiveTableState] = useState<ActiveTableContext | null>(
    () => readStoredActiveTable()
  );
  const [restaurant, setRestaurant] = useState<RestaurantRow | null>(null);

  const [cart, setCart] = useState<CartState>(() => {
    const initial = readStoredActiveTable();
    if (initial) {
      return readStoredCart(
        initial.restaurantId,
        initial.tableId,
        initial.tableNumber
      );
    }
    return createEmptyCart(DEFAULT_RESTAURANT_ID, '', DEFAULT_TABLE_NUMBER);
  });

  const persistCart = useCallback((next: CartState) => {
    try {
      if (typeof window !== 'undefined' && next.restaurantId && next.tableNumber) {
        window.localStorage.setItem(
          getCartStorageKey(next.restaurantId, next.tableNumber),
          JSON.stringify(next)
        );
      }
    } catch {
      // Ignore storage quota issues safely
    }
  }, []);

  const setActiveTable = useCallback((table: ActiveTableContext) => {
    const normalized: ActiveTableContext = {
      restaurantId: table.restaurantId || DEFAULT_RESTAURANT_ID,
      tableId: table.tableId,
      tableNumber: table.tableNumber,
      tableLabel: table.tableLabel || `Table ${table.tableNumber}`,
    };

    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(
          ACTIVE_TABLE_STORAGE_KEY,
          JSON.stringify(normalized)
        );
      }
    } catch {
      // Ignore storage quota issues safely
    }

    setActiveTableState(normalized);
    setCart(
      readStoredCart(
        normalized.restaurantId,
        normalized.tableId,
        normalized.tableNumber
      )
    );
  }, []);

  useEffect(() => {
    if (!activeTable) return;
    setCart((prev) => {
      if (
        prev.restaurantId === activeTable.restaurantId &&
        prev.tableNumber === activeTable.tableNumber &&
        prev.tableId === activeTable.tableId
      ) {
        return prev;
      }
      return readStoredCart(
        activeTable.restaurantId,
        activeTable.tableId,
        activeTable.tableNumber
      );
    });
  }, [activeTable]);

  const updateCart = useCallback(
    (updater: (prev: CartState) => CartState) => {
      setCart((prev) => {
        const next = updater(prev);
        persistCart(next);
        return next;
      });
    },
    [persistCart]
  );

  const addItem = useCallback(
    (item: MenuItemRow): boolean => {
      if (!item.available) {
        return false;
      }
      updateCart((prev) => {
        const existingIndex = prev.items.findIndex(
          (entry) => entry.itemId === item.id
        );
        const nextItems = [...prev.items];
        if (existingIndex >= 0) {
          const existing = nextItems[existingIndex];
          nextItems[existingIndex] = {
            ...existing,
            name: item.name,
            price: Number(item.price),
            photoUrl: item.photo_url,
            isVeg: item.is_veg,
            quantity: existing.quantity + 1,
          };
        } else {
          nextItems.push({
            itemId: item.id,
            name: item.name,
            price: Number(item.price),
            photoUrl: item.photo_url,
            isVeg: item.is_veg,
            quantity: 1,
          });
        }
        return {
          ...prev,
          restaurantId:
            activeTable?.restaurantId ?? prev.restaurantId ?? item.restaurant_id,
          tableId: activeTable?.tableId ?? prev.tableId,
          tableNumber: activeTable?.tableNumber ?? prev.tableNumber,
          items: nextItems,
          updatedAt: new Date().toISOString(),
        };
      });
      return true;
    },
    [activeTable, updateCart]
  );

  const decrementItem = useCallback(
    (itemId: string) => {
      updateCart((prev) => {
        const nextItems = prev.items
          .map((entry) =>
            entry.itemId === itemId
              ? { ...entry, quantity: entry.quantity - 1 }
              : entry
          )
          .filter((entry) => entry.quantity > 0);
        return {
          ...prev,
          items: nextItems,
          updatedAt: new Date().toISOString(),
        };
      });
    },
    [updateCart]
  );

  const setItemQuantity = useCallback(
    (itemId: string, quantity: number) => {
      const safeQty = Math.floor(quantity);
      updateCart((prev) => {
        const nextItems =
          safeQty <= 0
            ? prev.items.filter((entry) => entry.itemId !== itemId)
            : prev.items.map((entry) =>
                entry.itemId === itemId ? { ...entry, quantity: safeQty } : entry
              );
        return {
          ...prev,
          items: nextItems,
          updatedAt: new Date().toISOString(),
        };
      });
    },
    [updateCart]
  );

  const setKitchenNote = useCallback(
    (note: string) => {
      updateCart((prev) => ({
        ...prev,
        kitchenNote: note,
        updatedAt: new Date().toISOString(),
      }));
    },
    [updateCart]
  );

  const clearCart = useCallback(() => {
    updateCart((prev) => ({
      ...prev,
      items: [],
      kitchenNote: '',
      updatedAt: new Date().toISOString(),
    }));
  }, [updateCart]);

  const getItemQuantity = useCallback(
    (itemId: string) =>
      cart.items.find((entry) => entry.itemId === itemId)?.quantity ?? 0,
    [cart.items]
  );

  const itemCount = useMemo(
    () => cart.items.reduce((sum, entry) => sum + entry.quantity, 0),
    [cart.items]
  );

  const subtotal = useMemo(
    () =>
      cart.items.reduce(
        (sum, entry) => sum + Number(entry.price) * entry.quantity,
        0
      ),
    [cart.items]
  );

  const value = useMemo<CartContextValue>(
    () => ({
      activeTable,
      setActiveTable,
      restaurant,
      setRestaurant,
      cart,
      addItem,
      decrementItem,
      setItemQuantity,
      setKitchenNote,
      clearCart,
      getItemQuantity,
      itemCount,
      subtotal,
    }),
    [
      activeTable,
      setActiveTable,
      restaurant,
      cart,
      addItem,
      decrementItem,
      setItemQuantity,
      setKitchenNote,
      clearCart,
      getItemQuantity,
      itemCount,
      subtotal,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider.');
  }
  return ctx;
}
