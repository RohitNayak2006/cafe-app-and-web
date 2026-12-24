import { supabase } from '../lib/supabase';
import type { OfferRow, PrivacyPolicyRow } from '../types/database';

export async function fetchActiveOffers(restaurantId: string): Promise<OfferRow[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('offers')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .eq('active', true)
    .eq('show_on_customer_web', true)
    .order('created_at', { ascending: false });

  if (error) {
    // Non-fatal: menu browsing should never break if offers fail to load
    return [];
  }

  const now = Date.now();
  return ((data ?? []) as OfferRow[])
    .filter((o) => !o.valid_until || new Date(o.valid_until).getTime() >= now)
    .map((o) => ({
      ...o,
      discount_percent: Number(o.discount_percent),
      min_order_amount: Number(o.min_order_amount),
    }));
}

export function subscribeActiveOffers(
  restaurantId: string,
  onChange: () => void
): () => void {
  if (!supabase) return () => undefined;
  const client = supabase;
  const channel = client
    .channel(`customer-offers-${restaurantId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'offers',
        filter: `restaurant_id=eq.${restaurantId}`,
      },
      () => onChange()
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}

export async function fetchPrivacyPolicy(
  restaurantId: string
): Promise<PrivacyPolicyRow | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('privacy_policies')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .maybeSingle();

  if (error || !data) return null;
  return data as PrivacyPolicyRow;
}

export async function recordPrivacyConsent(
  privacyVersion: string,
  whatsappMarketingOptIn: boolean
): Promise<void> {
  if (!supabase) return;
  await supabase.rpc('record_customer_privacy_consent', {
    p_privacy_version: privacyVersion,
    p_whatsapp_marketing_opt_in: whatsappMarketingOptIn,
  });
}
