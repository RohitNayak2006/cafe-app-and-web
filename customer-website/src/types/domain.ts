import type {
  BillRow,
  ComplaintRow,
  CouponRow,
  CustomerRow,
  OrderItemRow,
  OrderRow,
} from './database';

export interface ActionableError {
  title: string;
  whatWentWrong: string;
  whatToDoNext: string;
  code?: string;
}

export interface ActiveTableContext {
  restaurantId: string;
  tableId: string;
  tableNumber: string;
  tableLabel: string;
}

export interface CartItem {
  itemId: string;
  name: string;
  price: number;
  photoUrl: string | null;
  isVeg: boolean;
  quantity: number;
}

export interface CartState {
  restaurantId: string;
  tableId: string;
  tableNumber: string;
  items: CartItem[];
  kitchenNote: string;
  updatedAt: string;
}

export interface OrderWithDetails {
  order: OrderRow;
  items: OrderItemRow[];
  bill: BillRow | null;
  complaints: ComplaintRow[];
}

export interface CustomerAccountSnapshot {
  customer: CustomerRow | null;
  coupon: CouponRow | null;
}

export const DEFAULT_RESTAURANT_ID = '11111111-1111-4111-8111-111111111111';
export const DEFAULT_TABLE_NUMBER = '1';
