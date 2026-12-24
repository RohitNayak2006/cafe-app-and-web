import type {
  CafeTable,
  Complaint,
  MenuItem,
  Offer,
  Order,
  PrivacyPolicy,
  Restaurant,
  RestaurantCustomer,
  ServiceRequest,
  StaffMember,
} from '../types';

export const BOCCA_RESTAURANT_ID = '11111111-1111-4111-8111-111111111111';

export const initialRestaurant: Restaurant = {
  id: BOCCA_RESTAURANT_ID,
  slug: 'bocca-cafe-bhubaneswar',
  name: 'Bocca Cafe',
  logo_url: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=200&auto=format&fit=crop&q=70',
  theme_colors: {
    primary: '#5C3A21',
    secondary: '#B85D3B',
    accent: '#D97706',
    background: '#FAF5EE',
    surface: '#FFFFFF',
    text: '#2A1B12',
  },
  history_text:
    "Founded in Kharvela Nagar, Bhubaneswar, Bocca Cafe is Odisha's beloved pioneer cafe blending European coffeehouse warmth, wood-fired comfort food, and slow unhurried conversations since 2013.",
  address: 'Plot 12, Janpath, Kharvela Nagar, Bhubaneswar, Odisha 751001',
  phone: '+91 674 253 1013',
  currency: 'INR',
};

export const demoStaffAccounts: StaffMember[] = [
  {
    id: 'staff-owner-1',
    user_id: 'owner-user-1',
    restaurant_id: BOCCA_RESTAURANT_ID,
    full_name: 'Rohan Patnaik',
    email: 'owner@boccacafe.in',
    role: 'owner',
    active: true,
  },
  {
    id: 'staff-kitchen-1',
    user_id: 'kitchen-user-1',
    restaurant_id: BOCCA_RESTAURANT_ID,
    full_name: 'Chef Aarav Das',
    email: 'kitchen@boccacafe.in',
    role: 'kitchen',
    active: true,
  },
  {
    id: 'staff-waiter-1',
    user_id: 'waiter-user-1',
    restaurant_id: BOCCA_RESTAURANT_ID,
    full_name: 'Riya Mohanty',
    email: 'waiter@boccacafe.in',
    role: 'waiter',
    active: true,
  },
];

export const initialTables: CafeTable[] = [
  { id: 'tbl-1', restaurant_id: BOCCA_RESTAURANT_ID, table_number: '1', label: 'Window Nook 1', capacity: 2, active: true },
  { id: 'tbl-2', restaurant_id: BOCCA_RESTAURANT_ID, table_number: '2', label: 'Window Nook 2', capacity: 2, active: true },
  { id: 'tbl-3', restaurant_id: BOCCA_RESTAURANT_ID, table_number: '3', label: 'Book Wall 3', capacity: 4, active: true },
  { id: 'tbl-4', restaurant_id: BOCCA_RESTAURANT_ID, table_number: '4', label: 'Book Wall 4', capacity: 4, active: true },
  { id: 'tbl-5', restaurant_id: BOCCA_RESTAURANT_ID, table_number: '5', label: 'Courtyard 5', capacity: 4, active: true },
  { id: 'tbl-6', restaurant_id: BOCCA_RESTAURANT_ID, table_number: '6', label: 'Courtyard 6', capacity: 6, active: true },
  { id: 'tbl-7', restaurant_id: BOCCA_RESTAURANT_ID, table_number: '7', label: 'Balcony 7', capacity: 2, active: true },
  { id: 'tbl-8', restaurant_id: BOCCA_RESTAURANT_ID, table_number: '8', label: 'Lounge 8', capacity: 6, active: true },
];

export const initialMenuItems: MenuItem[] = [
  { id: 'm1', restaurant_id: BOCCA_RESTAURANT_ID, name: 'Classic Butter Croissant', price: 145, section: 'Breakfast', section_order: 1, sort_order: 1, photo_url: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=320&auto=format&fit=crop&q=70', description: 'Flaky, golden-baked French butter croissant served warm.', is_veg: true, available: true, todays_special: false },
  { id: 'm2', restaurant_id: BOCCA_RESTAURANT_ID, name: 'Avocado Sourdough Toast', price: 260, section: 'Breakfast', section_order: 1, sort_order: 2, photo_url: 'https://images.unsplash.com/photo-1541519227354-08fa5d50c44d?w=320&auto=format&fit=crop&q=70', description: 'Smashed avocado, cherry tomatoes, chilli flakes and lime.', is_veg: true, available: true, todays_special: true },
  { id: 'm3', restaurant_id: BOCCA_RESTAURANT_ID, name: 'Bocca English Breakfast', price: 340, section: 'Breakfast', section_order: 1, sort_order: 3, photo_url: 'https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?w=320&auto=format&fit=crop&q=70', description: 'Eggs to order, sourdough toast, grilled tomato & mushrooms.', is_veg: false, available: true, todays_special: false },
  { id: 'm4', restaurant_id: BOCCA_RESTAURANT_ID, name: 'Margherita Wood-Fired Pizza', price: 360, section: 'Mains & Lunch', section_order: 2, sort_order: 1, photo_url: 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=320&auto=format&fit=crop&q=70', description: 'San Marzano tomato sauce, buffalo mozzarella & sweet basil.', is_veg: true, available: true, todays_special: true },
  { id: 'm5', restaurant_id: BOCCA_RESTAURANT_ID, name: 'Penne Alfredo Pasta', price: 320, section: 'Mains & Lunch', section_order: 2, sort_order: 2, photo_url: 'https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?w=320&auto=format&fit=crop&q=70', description: 'Creamy parmesan & roasted garlic sauce with garlic bread.', is_veg: true, available: true, todays_special: false },
  { id: 'm6', restaurant_id: BOCCA_RESTAURANT_ID, name: 'Smoked Chicken Wood-Fired Pizza', price: 450, section: 'Mains & Lunch', section_order: 2, sort_order: 3, photo_url: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=320&auto=format&fit=crop&q=70', description: 'Wood-fired crust topped with smoky chicken and jalapeños.', is_veg: false, available: true, todays_special: false },
  { id: 'm7', restaurant_id: BOCCA_RESTAURANT_ID, name: 'Peri-Peri Loaded Fries', price: 210, section: 'Snacks', section_order: 3, sort_order: 1, photo_url: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=320&auto=format&fit=crop&q=70', description: 'Crispy golden fries tossed in peri-peri spice with dip.', is_veg: true, available: true, todays_special: false },
  { id: 'm8', restaurant_id: BOCCA_RESTAURANT_ID, name: 'Grilled Pesto Paneer Sandwich', price: 250, section: 'Snacks', section_order: 3, sort_order: 2, photo_url: 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=320&auto=format&fit=crop&q=70', description: 'House basil pesto, grilled cottage cheese & cheddar panini.', is_veg: true, available: true, todays_special: false },
  { id: 'm9', restaurant_id: BOCCA_RESTAURANT_ID, name: 'Crispy Chicken Burger', price: 290, section: 'Snacks', section_order: 3, sort_order: 3, photo_url: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=320&auto=format&fit=crop&q=70', description: 'Crunchy spiced chicken patty, slaw & smoky mayo.', is_veg: false, available: false, todays_special: false },
  { id: 'm10', restaurant_id: BOCCA_RESTAURANT_ID, name: 'Bocca Signature Cold Coffee', price: 195, section: 'Drinks', section_order: 4, sort_order: 1, photo_url: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=320&auto=format&fit=crop&q=70', description: 'Rich double-espresso cold coffee blended silky smooth.', is_veg: true, available: true, todays_special: true },
  { id: 'm11', restaurant_id: BOCCA_RESTAURANT_ID, name: 'Classic Cappuccino', price: 165, section: 'Drinks', section_order: 4, sort_order: 2, photo_url: 'https://images.unsplash.com/photo-1572442388796-11668a67e53d?w=320&auto=format&fit=crop&q=70', description: 'Velvety micro-foam poured over Arabica espresso.', is_veg: true, available: true, todays_special: false },
  { id: 'm12', restaurant_id: BOCCA_RESTAURANT_ID, name: 'Peach Iced Tea', price: 175, section: 'Drinks', section_order: 4, sort_order: 3, photo_url: 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=320&auto=format&fit=crop&q=70', description: 'Brewed Assam black tea shaken over ice with peach.', is_veg: true, available: true, todays_special: false },
  { id: 'm13', restaurant_id: BOCCA_RESTAURANT_ID, name: 'Blueberry Cheesecake', price: 240, section: 'Desserts', section_order: 5, sort_order: 1, photo_url: 'https://images.unsplash.com/photo-1533134242443-d4fd215305ad?w=320&auto=format&fit=crop&q=70', description: 'Creamy baked cheesecake with wild blueberry compote.', is_veg: true, available: true, todays_special: true },
];

const now = Date.now();
const minsAgo = (m: number) => new Date(now - m * 60000).toISOString();

export const initialOrders: Order[] = [
  {
    id: 'ord-101',
    order_number: 'ORD-B0C101',
    restaurant_id: BOCCA_RESTAURANT_ID,
    table_id: 'tbl-3',
    table_number: '3',
    customer_id: 'cust-1',
    customer_name: 'Ananya Swain',
    status: 'received',
    subtotal: 750,
    discount_amount: 112.5,
    total: 637.5,
    coupon_used: true,
    kitchen_note: 'Less ice in the cold coffee, extra chilli flakes on pizza.',
    payment_method: 'cash',
    payment_status: 'payment_pending',
    payment_failure_reason: null,
    payment_reference: null,
    paid_at: null,
    created_at: minsAgo(2),
    updated_at: minsAgo(2),
    items: [
      { id: 'oi-1', order_id: 'ord-101', item_id: 'm4', item_name: 'Margherita Wood-Fired Pizza', quantity: 1, price: 360 },
      { id: 'oi-2', order_id: 'ord-101', item_id: 'm10', item_name: 'Bocca Signature Cold Coffee', quantity: 2, price: 195 },
    ],
  },
  {
    id: 'ord-102',
    order_number: 'ORD-B0C102',
    restaurant_id: BOCCA_RESTAURANT_ID,
    table_id: 'tbl-5',
    table_number: '5',
    customer_id: 'cust-2',
    customer_name: 'Debasis Behera',
    status: 'preparing',
    subtotal: 560,
    discount_amount: 0,
    total: 560,
    coupon_used: false,
    kitchen_note: 'No onions in Alfredo please.',
    payment_method: 'card',
    payment_status: 'payment_pending',
    payment_failure_reason: null,
    payment_reference: null,
    paid_at: null,
    created_at: minsAgo(11),
    updated_at: minsAgo(7),
    items: [
      { id: 'oi-3', order_id: 'ord-102', item_id: 'm5', item_name: 'Penne Alfredo Pasta', quantity: 1, price: 320 },
      { id: 'oi-4', order_id: 'ord-102', item_id: 'm13', item_name: 'Blueberry Cheesecake', quantity: 1, price: 240 },
    ],
  },
  {
    id: 'ord-103',
    order_number: 'ORD-B0C103',
    restaurant_id: BOCCA_RESTAURANT_ID,
    table_id: 'tbl-1',
    table_number: '1',
    customer_id: 'cust-3',
    customer_name: 'Soham Nayak',
    status: 'ready',
    subtotal: 425,
    discount_amount: 0,
    total: 425,
    coupon_used: false,
    kitchen_note: null,
    payment_method: 'upi',
    payment_status: 'paid',
    payment_failure_reason: null,
    payment_reference: 'SIM-UPI-88231',
    paid_at: minsAgo(16),
    created_at: minsAgo(18),
    updated_at: minsAgo(4),
    items: [
      { id: 'oi-5', order_id: 'ord-103', item_id: 'm2', item_name: 'Avocado Sourdough Toast', quantity: 1, price: 260 },
      { id: 'oi-6', order_id: 'ord-103', item_id: 'm11', item_name: 'Classic Cappuccino', quantity: 1, price: 165 },
    ],
  },
  {
    id: 'ord-104',
    order_number: 'ORD-B0C104',
    restaurant_id: BOCCA_RESTAURANT_ID,
    table_id: 'tbl-6',
    table_number: '6',
    customer_id: 'cust-4',
    customer_name: 'Pratiksha Mishra',
    status: 'served',
    subtotal: 820,
    discount_amount: 0,
    total: 820,
    coupon_used: false,
    kitchen_note: 'Serve drinks first.',
    payment_method: 'cash',
    payment_status: 'paid',
    payment_failure_reason: null,
    payment_reference: null,
    paid_at: minsAgo(32),
    created_at: minsAgo(48),
    updated_at: minsAgo(32),
    items: [
      { id: 'oi-7', order_id: 'ord-104', item_id: 'm6', item_name: 'Smoked Chicken Wood-Fired Pizza', quantity: 1, price: 450 },
      { id: 'oi-8', order_id: 'ord-104', item_id: 'm10', item_name: 'Bocca Signature Cold Coffee', quantity: 1, price: 195 },
      { id: 'oi-9', order_id: 'ord-104', item_id: 'm12', item_name: 'Peach Iced Tea', quantity: 1, price: 175 },
    ],
  },
];

export const initialRequests: ServiceRequest[] = [
  {
    id: 'req-1',
    restaurant_id: BOCCA_RESTAURANT_ID,
    table_id: 'tbl-3',
    table_number: '3',
    reason: 'water',
    note: '2 glasses of warm water please',
    status: 'open',
    accepted_by: null,
    accepted_at: null,
    created_at: minsAgo(3),
  },
  {
    id: 'req-2',
    restaurant_id: BOCCA_RESTAURANT_ID,
    table_id: 'tbl-5',
    table_number: '5',
    reason: 'bill',
    note: 'Will pay by physical card at table',
    status: 'open',
    accepted_by: null,
    accepted_at: null,
    created_at: minsAgo(5),
  },
];

export const initialComplaints: Complaint[] = [
  {
    id: 'cmp-1',
    restaurant_id: BOCCA_RESTAURANT_ID,
    customer_id: 'cust-2',
    customer_name: 'Debasis Behera',
    order_id: 'ord-102',
    order_number: 'ORD-B0C102',
    table_number: '5',
    message: 'Pasta was slightly lukewarm when served. Could we get it warmed up?',
    status: 'open',
    resolution_note: null,
    resolved_at: null,
    created_at: minsAgo(6),
  },
];

const daysAgo = (d: number) => new Date(now - d * 86400000).toISOString();

export const initialOffers: Offer[] = [
  {
    id: 'off-1',
    restaurant_id: BOCCA_RESTAURANT_ID,
    title: 'Evening Coffee & Bake Treat',
    description: 'Enjoy 15% off on cold coffee, cappuccino, and baked desserts on orders above ₹300.',
    coupon_code: 'BOCCAEVE15',
    discount_percent: 15,
    min_order_amount: 300,
    display_style: 'corner_toast',
    banner_color: '#5C3A21',
    text_color: '#FFFFFF',
    whatsapp_message_template:
      'Hi {name}! We have a warm treat waiting for you at {cafe} — {offer}. Use code {code} for {discount}% off (min ₹{min_order}). See you at your favourite table!',
    show_on_customer_web: true,
    active: true,
    valid_from: daysAgo(1),
    valid_until: null,
    created_at: daysAgo(1),
  },
];

export const initialCustomers: RestaurantCustomer[] = [
  {
    customer_id: 'cust-1',
    name: 'Ananya Swain',
    phone: '+919861001122',
    email: 'ananya@example.com',
    whatsapp_number: '+919861001122',
    whatsapp_marketing_opt_in: true,
    privacy_policy_accepted_at: daysAgo(12),
    visit_count: 5,
    total_spent: 3420,
    last_order_at: daysAgo(4),
    days_since_last_visit: 4,
    last_reminder_sent_at: null,
  },
  {
    customer_id: 'cust-2',
    name: 'Debasis Behera',
    phone: '+919437002233',
    email: 'debasis@example.com',
    whatsapp_number: '+919437002233',
    whatsapp_marketing_opt_in: true,
    privacy_policy_accepted_at: daysAgo(20),
    visit_count: 3,
    total_spent: 1890,
    last_order_at: daysAgo(3),
    days_since_last_visit: 3,
    last_reminder_sent_at: null,
  },
  {
    customer_id: 'cust-3',
    name: 'Soham Nayak',
    phone: '+919937003344',
    email: 'soham@example.com',
    whatsapp_number: '+919937003344',
    whatsapp_marketing_opt_in: true,
    privacy_policy_accepted_at: daysAgo(5),
    visit_count: 2,
    total_spent: 980,
    last_order_at: daysAgo(1),
    days_since_last_visit: 1,
    last_reminder_sent_at: null,
  },
];

export const initialPrivacyPolicy: PrivacyPolicy = {
  restaurant_id: BOCCA_RESTAURANT_ID,
  version: '1.1',
  title: 'Bocca Cafe — Privacy Policy & Data Protection Notice',
  effective_date: '2026-12-24',
  content_markdown: `# Privacy Policy & Data Protection Notice

**Effective Date:** December 2026
**Store:** Bocca Cafe, Plot 12, Janpath, Kharvela Nagar, Bhubaneswar, Odisha 751001

We value your privacy and handle your personal data responsibly in line with India's **Digital Personal Data Protection (DPDP) Act, 2023**.

## 1. Information We Collect
- **Contact Details:** Full name, mobile phone number, and verified email address (used for OTP sign-in and digital bills).
- **WhatsApp Number (if provided):** Used for welcome coupons, special cafe offers, and polite visit reminders.
- **Order & Support Records:** Table number, items ordered, kitchen notes, order totals, bills, waiter requests, and order-linked complaints.

## 2. How We Use Your Information & WhatsApp Communications
- Prepare and serve your table orders accurately.
- Verify your identity using passwordless Email OTP.
- Save digital bills in your account and resolve order feedback or complaints.
- Apply welcome coupons and cafe promo codes fairly (preventing duplicate claims on the same WhatsApp number).
- **WhatsApp Offers & Visit Reminders:** By accepting this Privacy Policy and providing your WhatsApp number, you agree to receive special cafe offers and polite visit reminders from Bocca Cafe on WhatsApp. **You can opt out anytime by replying STOP on WhatsApp or removing your WhatsApp number in Account settings.**

## 3. Payment Security
- We **never** store your card numbers, CVV, or UPI PIN.
- Cash and physical card payments are settled directly at your table by cafe staff.

## 4. Data Sharing & Protection
- We **never sell or rent** your personal information to third parties or ad networks.
- Access to order and customer records is strictly restricted to authorized Bocca Cafe staff protected by database Row Level Security.

## 5. Your Rights & Choices
- **Opt Out Anytime:** Reply **STOP** on WhatsApp or remove your WhatsApp number in your Account settings to stop receiving offers and reminders.
- **Access, Correction & Deletion:** Update your profile anytime in Account Management, or ask our cafe manager / email us to request deletion of your personal data (except bills required for tax/accounting compliance).

## 6. Contact Us
For privacy questions or data deletion requests, speak with the Bocca Cafe Manager at **Plot 12, Janpath, Kharvela Nagar, Bhubaneswar** or call **+91 674 253 1013**.`,
};
