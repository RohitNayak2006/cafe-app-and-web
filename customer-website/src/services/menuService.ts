import { requireSupabase } from '../lib/supabase';
import type { MenuItemRow, RestaurantRow, TableRow } from '../types/database';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function fetchRestaurantByIdOrSlug(
  idOrSlug: string
): Promise<RestaurantRow> {
  const client = requireSupabase();
  const trimmed = idOrSlug.trim();
  const column = UUID_REGEX.test(trimmed) ? 'id' : 'slug';

  const { data, error } = await client
    .from('restaurants')
    .select('*')
    .eq(column, trimmed)
    .maybeSingle();

  if (error) {
    throw error;
  }
  if (!data) {
    throw new Error(
      'RESTAURANT_NOT_FOUND: We could not find this cafe. Check the QR code link and try again.'
    );
  }
  return data as RestaurantRow;
}

export async function fetchTables(restaurantId: string): Promise<TableRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('tables')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .eq('active', true)
    .order('table_number', { ascending: true });

  if (error) {
    throw error;
  }
  return (data ?? []) as TableRow[];
}

export async function fetchTableByNumber(
  restaurantId: string,
  tableNumber: string
): Promise<TableRow> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('tables')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .eq('table_number', tableNumber.trim())
    .eq('active', true)
    .maybeSingle();

  if (error) {
    throw error;
  }
  if (!data) {
    throw new Error('INVALID_TABLE: We could not find that table at this cafe.');
  }
  return data as TableRow;
}

export async function fetchMenuItems(restaurantId: string): Promise<MenuItemRow[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from('menu_items')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .order('section_order', { ascending: true })
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });

  if (error) {
    throw error;
  }
  return ((data ?? []) as MenuItemRow[]).map((item) => ({
    ...item,
    price: Number(item.price),
  }));
}
