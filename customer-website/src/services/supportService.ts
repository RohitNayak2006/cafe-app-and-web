import { requireSupabase, supabase } from '../lib/supabase';
import type {
  ComplaintRow,
  ServiceRequestReason,
  ServiceRequestRow,
} from '../types/database';

export async function createServiceRequest(
  restaurantId: string,
  tableId: string,
  reason: ServiceRequestReason,
  note?: string
): Promise<ServiceRequestRow> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('create_service_request', {
    p_restaurant_id: restaurantId,
    p_table_id: tableId,
    p_reason: reason,
    p_note: note?.trim() || null,
  });

  if (error) {
    throw error;
  }
  return data as ServiceRequestRow;
}

export async function fetchServiceRequest(
  requestId: string
): Promise<ServiceRequestRow | null> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('service_requests')
    .select('*')
    .eq('id', requestId)
    .maybeSingle();

  if (error) {
    throw error;
  }
  return (data as ServiceRequestRow | null) ?? null;
}

export function subscribeToServiceRequest(
  requestId: string,
  onUpdate: (request: ServiceRequestRow) => void
): () => void {
  if (!supabase) {
    return () => {};
  }

  const channel = supabase
    .channel(`service-request-${requestId}`)
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'service_requests',
        filter: `id=eq.${requestId}`,
      },
      (payload) => {
        if (payload.new) {
          onUpdate(payload.new as ServiceRequestRow);
        }
      }
    )
    .subscribe();

  return () => {
    void supabase?.removeChannel(channel);
  };
}

export interface SubmitComplaintParams {
  restaurantId: string;
  orderId: string;
  customerId: string;
  tableNumber: string | null;
  message: string;
}

export async function submitComplaint(
  params: SubmitComplaintParams
): Promise<ComplaintRow> {
  const client = requireSupabase();
  const trimmed = params.message.trim();
  if (!trimmed) {
    throw new Error('Please describe what went wrong with your order.');
  }

  const { data, error } = await client
    .from('complaints')
    .insert({
      restaurant_id: params.restaurantId,
      order_id: params.orderId,
      customer_id: params.customerId,
      table_number: params.tableNumber,
      message: trimmed,
    })
    .select('*')
    .single();

  if (error) {
    throw error;
  }
  return data as ComplaintRow;
}
