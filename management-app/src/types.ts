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

export type OfferDisplayStyle = 'banner' | 'popup' | 'corner_toast' | 'menu_card';

export interface Offer {
  id: string;
  restaurant_id: string;
  title: string;
  description: string;
  coupon_code: string;
  discount_percent: number;
  min_order_amount: number;
  display_style: OfferDisplayStyle;
  banner_color: string;
  text_color: string;
  whatsapp_message_template: string;
  show_on_customer_web: boolean;
  active: boolean;
  valid_from: string;
  valid_until: string | null;
  created_at: string;
  updated_at?: string;
}

export interface OfferDispatch {
  id: string;
  restaurant_id: string;
  offer_id: string | null;
  customer_id: string;
  whatsapp_number: string;
  dispatch_type: 'offer' | 'winback_reminder';
  coupon_code: string | null;
  message_text: string;
  channel: 'whatsapp_link' | 'whatsapp_api';
  status: 'opened' | 'sent' | 'failed';
  created_at: string;
}

export interface RestaurantCustomer {
  customer_id: string;
  name: string;
  phone: string;
  email: string;
  whatsapp_number: string | null;
  whatsapp_marketing_opt_in: boolean;
  privacy_policy_accepted_at: string | null;
  visit_count: number;
  total_spent: number;
  last_order_at: string;
  days_since_last_visit: number;
  last_reminder_sent_at: string | null;
}

export interface PrivacyPolicy {
  id?: string;
  restaurant_id: string;
  version: string;
  title: string;
  content_markdown: string;
  effective_date: string;
  updated_at?: string;
}

export type AppTab =
  | 'orders'
  | 'payments'
  | 'requests'
  | 'menu'
  | 'offers'
  | 'tables'
  | 'sales'
  | 'settings';
