import type { OrderRow, PaymentMethod } from '../types/database';
import { recordPaymentFailure, switchOrderToCash } from './orderService';

export type PaymentOutcome =
  | {
      kind: 'pending_cash';
      order: OrderRow;
      message: string;
    }
  | {
      kind: 'pending_online_placeholder';
      order: OrderRow;
      message: string;
    }
  | {
      kind: 'failed';
      order: OrderRow;
      reason: string;
    };

export interface PaymentSessionInput {
  order: OrderRow;
  method: PaymentMethod;
  outcome?: 'handoff' | 'fail';
  failureReason?: string;
}

/**
 * Clean modular payment adapter boundary.
 * No live payment gateway SDK (Razorpay/Stripe) is imported or invoked here.
 * When a gateway is wired later, replace `placeholderPaymentAdapter` while
 * keeping server-side `confirm_online_payment` as the sole writer of `paid` status.
 */
export interface PaymentAdapter {
  readonly mode: 'placeholder' | 'gateway';
  readonly providerLabel: string;
  processPayment(input: PaymentSessionInput): Promise<PaymentOutcome>;
  fallbackToCash(orderId: string): Promise<OrderRow>;
}

export const placeholderPaymentAdapter: PaymentAdapter = {
  mode: 'placeholder',
  providerLabel: 'Payment Gateway Placeholder (Razorpay Deferred)',

  async processPayment(input: PaymentSessionInput): Promise<PaymentOutcome> {
    if (input.method === 'cash') {
      return {
        kind: 'pending_cash',
        order: input.order,
        message:
          'Pay by cash at your table or the counter when your order is served.',
      };
    }

    if (input.outcome === 'fail') {
      const reason =
        input.failureReason?.trim() ||
        `${input.method.toUpperCase()} authorization declined in placeholder checkout.`;
      const updatedOrder = await recordPaymentFailure(
        input.order.id,
        input.method,
        reason
      );
      return {
        kind: 'failed',
        order: updatedOrder,
        reason,
      };
    }

    return {
      kind: 'pending_online_placeholder',
      order: input.order,
      message: `${input.method.toUpperCase()} gateway handoff recorded. Status remains pending until server webhook or cafe staff confirms payment.`,
    };
  },

  async fallbackToCash(orderId: string): Promise<OrderRow> {
    return switchOrderToCash(orderId);
  },
};
