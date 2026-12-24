import { requireSupabase, supabase } from '../lib/supabase';
import type {
  BillRow,
  ComplaintRow,
  OrderItemRow,
  OrderRow,
  PaymentMethod,
} from '../types/database';
import type { OrderWithDetails } from '../types/domain';

export interface PlaceOrderItemInput {
  item_id: string;
  quantity: number;
}

export interface PlaceOrderParams {
  restaurantId: string;
  tableId: string;
  items: PlaceOrderItemInput[];
  paymentMethod: PaymentMethod;
  kitchenNote?: string | null;
  applyCoupon?: boolean;
  promoCode?: string | null;
}

function normalizeOrder(row: OrderRow): OrderRow {
  return {
    ...row,
    subtotal: Number(row.subtotal),
    discount_amount: Number(row.discount_amount),
    total: Number(row.total),
  };
}

function normalizeBill(row: BillRow): BillRow {
  return {
    ...row,
    subtotal: Number(row.subtotal),
    discount_amount: Number(row.discount_amount),
    total: Number(row.total),
  };
}

export async function placeOrder(params: PlaceOrderParams): Promise<OrderRow> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('place_customer_order', {
    p_restaurant_id: params.restaurantId,
    p_table_id: params.tableId,
    p_items: params.items,
    p_payment_method: params.paymentMethod,
    p_kitchen_note: params.kitchenNote?.trim() || null,
    p_apply_coupon: params.applyCoupon ?? true,
    p_promo_code: params.promoCode?.trim().toUpperCase() || null,
  });

  if (error) {
    throw error;
  }

  return normalizeOrder(data as OrderRow);
}

export async function fetchOrderWithDetails(
  orderId: string
): Promise<OrderWithDetails> {
  const client = requireSupabase();

  const { data: orderData, error: orderError } = await client
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .maybeSingle();

  if (orderError) {
    throw orderError;
  }
  if (!orderData) {
    throw new Error(
      'ORDER_NOT_FOUND: We could not find that order under your account.'
    );
  }

  const [itemsRes, billRes, complaintsRes] = await Promise.all([
    client
      .from('order_items')
      .select('*')
      .eq('order_id', orderId)
      .order('created_at', { ascending: true }),
    client.from('bills').select('*').eq('order_id', orderId).maybeSingle(),
    client
      .from('complaints')
      .select('*')
      .eq('order_id', orderId)
      .order('created_at', { ascending: false }),
  ]);

  if (itemsRes.error) throw itemsRes.error;
  if (billRes.error) throw billRes.error;
  if (complaintsRes.error) throw complaintsRes.error;

  const items = ((itemsRes.data ?? []) as OrderItemRow[]).map((item) => ({
    ...item,
    price: Number(item.price),
  }));

  return {
    order: normalizeOrder(orderData as OrderRow),
    items,
    bill: billRes.data ? normalizeBill(billRes.data as BillRow) : null,
    complaints: (complaintsRes.data ?? []) as ComplaintRow[],
  };
}

export async function fetchCustomerOrdersAndBills(): Promise<
  OrderWithDetails[]
> {
  const client = requireSupabase();

  const { data: ordersData, error: ordersError } = await client
    .from('orders')
    .select('*')
    .order('created_at', { ascending: false });

  if (ordersError) {
    throw ordersError;
  }

  const orders = ((ordersData ?? []) as OrderRow[]).map(normalizeOrder);
  if (orders.length === 0) {
    return [];
  }

  const orderIds = orders.map((o) => o.id);

  const [itemsRes, billsRes, complaintsRes] = await Promise.all([
    client
      .from('order_items')
      .select('*')
      .in('order_id', orderIds)
      .order('created_at', { ascending: true }),
    client.from('bills').select('*').in('order_id', orderIds),
    client
      .from('complaints')
      .select('*')
      .in('order_id', orderIds)
      .order('created_at', { ascending: false }),
  ]);

  if (itemsRes.error) throw itemsRes.error;
  if (billsRes.error) throw billsRes.error;
  if (complaintsRes.error) throw complaintsRes.error;

  const itemsByOrder = new Map<string, OrderItemRow[]>();
  for (const row of (itemsRes.data ?? []) as OrderItemRow[]) {
    const list = itemsByOrder.get(row.order_id) ?? [];
    list.push({ ...row, price: Number(row.price) });
    itemsByOrder.set(row.order_id, list);
  }

  const billByOrder = new Map<string, BillRow>();
  for (const row of (billsRes.data ?? []) as BillRow[]) {
    billByOrder.set(row.order_id, normalizeBill(row));
  }

  const complaintsByOrder = new Map<string, ComplaintRow[]>();
  for (const row of (complaintsRes.data ?? []) as ComplaintRow[]) {
    const list = complaintsByOrder.get(row.order_id) ?? [];
    list.push(row);
    complaintsByOrder.set(row.order_id, list);
  }

  return orders.map((order) => ({
    order,
    items: itemsByOrder.get(order.id) ?? [],
    bill: billByOrder.get(order.id) ?? null,
    complaints: complaintsByOrder.get(order.id) ?? [],
  }));
}

export async function recordPaymentFailure(
  orderId: string,
  method: 'upi' | 'card',
  reason: string
): Promise<OrderRow> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('record_order_payment_failure', {
    p_order_id: orderId,
    p_payment_method: method,
    p_failure_reason: reason,
  });

  if (error) {
    throw error;
  }
  return normalizeOrder(data as OrderRow);
}

export async function switchOrderToCash(orderId: string): Promise<OrderRow> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('switch_order_to_cash', {
    p_order_id: orderId,
  });

  if (error) {
    throw error;
  }
  return normalizeOrder(data as OrderRow);
}

export function subscribeToOrder(
  orderId: string,
  onUpdate: (order: OrderRow) => void
): () => void {
  if (!supabase) {
    return () => {};
  }

  const channel = supabase
    .channel(`order-tracking-${orderId}`)
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'orders',
        filter: `id=eq.${orderId}`,
      },
      (payload) => {
        if (payload.new) {
          onUpdate(normalizeOrder(payload.new as OrderRow));
        }
      }
    )
    .subscribe();

  return () => {
    void supabase?.removeChannel(channel);
  };
}
