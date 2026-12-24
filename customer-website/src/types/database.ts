export type OrderStatus =
  | 'received'
  | 'preparing'
  | 'ready'
  | 'served'
  | 'cancelled';

export type PaymentMethod = 'upi' | 'card' | 'cash';

export type PaymentStatus = 'payment_pending' | 'paid' | 'failed';

export type ServiceRequestReason = 'water' | 'bill' | 'order problem';

export type ServiceRequestStatus = 'open' | 'accepted' | 'completed';

export type ComplaintStatus = 'open' | 'in_review' | 'resolved';

export type StaffRole = 'owner' | 'kitchen' | 'waiter';

export interface RestaurantThemeColors {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
}

export interface RestaurantRow {
  id: string;
  slug: string;
  name: string;
  logo_url: string | null;
  theme_colors: RestaurantThemeColors;
  history_text: string;
  address: string | null;
  phone: string | null;
  currency: string;
  created_at: string;
  updated_at: string;
}

export interface StaffRow {
  id: string;
  user_id: string;
  restaurant_id: string;
  full_name: string;
  email: string;
  role: StaffRole;
  active: boolean;
  created_at: string;
}

export interface TableRow {
  id: string;
  restaurant_id: string;
  table_number: string;
  label: string | null;
  capacity: number;
  active: boolean;
  created_at: string;
}

export interface MenuItemRow {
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
  created_at: string;
  updated_at: string;
}

export interface CustomerRow {
  id: string;
  user_id: string | null;
  name: string;
  phone: string;
  email: string;
  whatsapp_number: string | null;
  coupon_claimed: boolean;
  privacy_policy_accepted_at?: string | null;
  privacy_policy_version?: string | null;
  whatsapp_marketing_opt_in?: boolean;
  created_at: string;
  updated_at: string;
}

export type OfferDisplayStyle = 'banner' | 'popup' | 'corner_toast' | 'menu_card';

export interface OfferRow {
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
  updated_at: string;
}

export interface PrivacyPolicyRow {
  id: string;
  restaurant_id: string;
  version: string;
  title: string;
  content_markdown: string;
  effective_date: string;
  updated_at: string;
}

export interface CouponRow {
  id: string;
  customer_id: string;
  whatsapp_number: string;
  code: string;
  percent: number;
  used: boolean;
  used_order_id: string | null;
  created_at: string;
  used_at: string | null;
}

export interface OrderRow {
  id: string;
  order_number: string;
  restaurant_id: string;
  table_id: string;
  table_number: string;
  customer_id: string;
  status: OrderStatus;
  subtotal: number;
  discount_amount: number;
  total: number;
  coupon_used: boolean;
  coupon_id: string | null;
  kitchen_note: string | null;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  payment_failure_reason: string | null;
  payment_reference: string | null;
  paid_at: string | null;
  paid_marked_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderItemRow {
  id: string;
  order_id: string;
  item_id: string;
  item_name: string;
  quantity: number;
  price: number;
  created_at: string;
}

export interface BillRow {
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

export interface ServiceRequestRow {
  id: string;
  restaurant_id: string;
  table_id: string;
  table_number: string;
  reason: ServiceRequestReason;
  note: string | null;
  status: ServiceRequestStatus;
  accepted_by: string | null;
  accepted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ComplaintRow {
  id: string;
  restaurant_id: string;
  customer_id: string;
  order_id: string;
  table_number: string | null;
  message: string;
  status: ComplaintStatus;
  resolution_note: string | null;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CompleteRegistrationResponse {
  customer: CustomerRow;
  coupon: CouponRow | null;
}
