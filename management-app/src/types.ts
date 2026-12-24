export type StaffRole = 'owner' | 'kitchen' | 'waiter';

export type OrderStatus = 'received' | 'preparing' | 'ready' | 'served' | 'cancelled';

export type PaymentMethod = 'upi' | 'card' | 'cash';

export type PaymentStatus = 'payment_pending' | 'paid' | 'failed';

export type ServiceReason = 'water' | 'bill' | 'order problem';

export type ServiceStatus = 'open' | 'accepted' | 'completed';

export type ComplaintStatus = 'open' | 'in_review' | 'resolved';

export interface ThemeColors {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
}

export interface Restaurant {
  id: string;
  slug: string;
  name: string;
  logo_url: string | null;
  theme_colors: ThemeColors;
  history_text: string;
  address: string | null;
  phone: string | null;
  currency: string;
  created_at?: string;
  updated_at?: string;
}

export interface StaffMember {
  id: string;
  user_id: string;
  restaurant_id: string;
  full_name: string;
  email: string;
  role: StaffRole;
  active: boolean;
}

export interface CafeTable {
  id: string;
  restaurant_id: string;
  table_number: string;
  label: string | null;
  capacity: number;
  active: boolean;
}

export interface MenuItem {
  id: string;
  restaurant_id: string;
  name: string;
  price: number;
  section: string;
  section_order: number;
  sort_order: number;
  photo_url: string | null;
  description: string;
  is_veg: boolean;
  available: boolean;
  todays_special: boolean;
}

export interface OrderItem {
  id: string;
  order_id: string;
  item_id: string;
  item_name: string;
  quantity: number;
  price: number;
}

export interface Order {
  id: string;
  order_number: string;
  restaurant_id: string;
  table_id: string;
  table_number: string;
  customer_id: string;
  customer_name?: string;
  status: OrderStatus;
  subtotal: number;
  discount_amount: number;
  total: number;
  coupon_used: boolean;
  kitchen_note: string | null;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  payment_failure_reason: string | null;
  payment_reference: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
  items: OrderItem[];
}

export interface Bill {
  id: string;
  bill_number: string;
  order_id: string;
  restaurant_id: string;
  customer_id: string;
  subtotal: number;
  discount_amount: number;
  total: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  issued_at: string;
}

export interface ServiceRequest {
  id: string;
  restaurant_id: string;
  table_id: string;
  table_number: string;
  reason: ServiceReason;
  note: string | null;
  status: ServiceStatus;
  accepted_by: string | null;
  accepted_at: string | null;
  created_at: string;
}

export interface Complaint {
  id: string;
  restaurant_id: string;
  customer_id: string;
  customer_name?: string;
  order_id: string;
  order_number?: string;
  table_number: string | null;
  message: string;
  status: ComplaintStatus;
  resolution_note: string | null;
  resolved_at: string | null;
  created_at: string;
}

export type AppTab =
  | 'orders'
  | 'payments'
  | 'requests'
  | 'menu'
  | 'tables'
  | 'sales'
  | 'settings';
