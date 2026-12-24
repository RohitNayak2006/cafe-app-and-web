import { Printer, Receipt } from 'lucide-react';
import { formatCurrency } from '../lib/currency';
import type {
  BillRow,
  OrderItemRow,
  OrderRow,
  PaymentMethod,
  PaymentStatus,
  RestaurantRow,
} from '../types/database';

export interface BillReceiptProps {
  order: OrderRow;
  items: OrderItemRow[];
  bill?: BillRow | null;
  restaurant?: RestaurantRow | null;
  showPrintButton?: boolean;
  className?: string;
}

const DEFAULT_ADDRESS =
  'Plot 12, Janpath, Kharvela Nagar, Bhubaneswar, Odisha 751001';
const DEFAULT_PHONE = '+91 674 253 1013';

function formatPaymentMethod(method: PaymentMethod): string {
  switch (method) {
    case 'upi':
      return 'UPI';
    case 'card':
      return 'Card';
    case 'cash':
      return 'Cash';
  }
}

function getPaymentStatusBadge(status: PaymentStatus): {
  label: string;
  classes: string;
} {
  switch (status) {
    case 'paid':
      return {
        label: 'Paid',
        classes: 'border-emerald-200 bg-emerald-50 text-emerald-800',
      };
    case 'failed':
      return {
        label: 'Payment Failed',
        classes: 'border-red-200 bg-red-50 text-red-800',
      };
    case 'payment_pending':
    default:
      return {
        label: 'Payment Pending',
        classes: 'border-amber-200 bg-amber-50 text-amber-900',
      };
  }
}

function formatReceiptDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function BillReceipt({
  order,
  items,
  bill,
  restaurant,
  showPrintButton = true,
  className = '',
}: BillReceiptProps) {
  const currency = restaurant?.currency || 'INR';
  const restaurantName = restaurant?.name || 'Bocca Cafe';
  const restaurantAddress = restaurant?.address ?? DEFAULT_ADDRESS;
  const restaurantPhone = restaurant?.phone ?? DEFAULT_PHONE;

  const subtotal = Number(bill?.subtotal ?? order.subtotal);
  const discountAmount = Number(bill?.discount_amount ?? order.discount_amount);
  const total = Number(bill?.total ?? order.total);
  const paymentMethod = bill?.payment_method ?? order.payment_method;
  const paymentStatus = bill?.payment_status ?? order.payment_status;
  const issuedAt = bill?.issued_at ?? order.created_at;

  const statusBadge = getPaymentStatusBadge(paymentStatus);

  return (
    <section
      aria-label="Itemized Cafe Bill Receipt"
      className={`rounded-3xl border border-[#E8DDD0] bg-white p-5 shadow-sm print:border-stone-300 print:shadow-none ${className}`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-dashed border-[#E8DDD0] pb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[#5C3A21]">
            <Receipt className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="text-[11px] font-bold uppercase tracking-wider">
              Tax & Cafe Bill Receipt
            </span>
          </div>
          <h2 className="mt-1 font-serif text-xl font-bold text-[#2A1B12]">
            {restaurantName}
          </h2>
          {restaurantAddress ? (
            <p className="mt-0.5 text-xs leading-relaxed text-[#6E5849]">
              {restaurantAddress}
            </p>
          ) : null}
          {restaurantPhone ? (
            <p className="text-xs text-[#6E5849]">Tel: {restaurantPhone}</p>
          ) : null}
        </div>

        <div className="flex shrink-0 flex-col items-end gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-bold ${statusBadge.classes}`}
          >
            {statusBadge.label}
          </span>
          {showPrintButton && typeof window !== 'undefined' ? (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E8DDD0] bg-[#FAF5EE] px-3 text-xs font-semibold text-[#5C3A21] transition hover:bg-[#F3E9DC] print:hidden"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Print</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Meta Details */}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-b border-dashed border-[#E8DDD0] py-3.5 text-xs sm:grid-cols-4">
        <div>
          <dt className="text-[#6E5849]">Bill No.</dt>
          <dd className="mt-0.5 font-mono font-bold text-[#2A1B12]">
            {bill?.bill_number || 'Pending'}
          </dd>
        </div>
        <div>
          <dt className="text-[#6E5849]">Order No.</dt>
          <dd className="mt-0.5 font-mono font-bold text-[#2A1B12]">
            {order.order_number}
          </dd>
        </div>
        <div>
          <dt className="text-[#6E5849]">Table</dt>
          <dd className="mt-0.5 font-bold text-[#2A1B12]">
            Table #{order.table_number}
          </dd>
        </div>
        <div>
          <dt className="text-[#6E5849]">Date & Time</dt>
          <dd className="mt-0.5 font-medium text-[#2A1B12]">
            {formatReceiptDate(issuedAt)}
          </dd>
        </div>
      </dl>

      {/* Itemized Lines */}
      <div className="border-b border-dashed border-[#E8DDD0] py-3.5">
        <div className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#6E5849]">
          <span>Item</span>
          <span>Amount</span>
        </div>

        {items.length === 0 ? (
          <p className="py-2 text-xs text-[#6E5849]">
            Item details are loading...
          </p>
        ) : (
          <ul className="divide-y divide-[#F3E9DC]">
            {items.map((item) => {
              const lineTotal = Number(item.price) * item.quantity;
              return (
                <li
                  key={item.id}
                  className="flex items-start justify-between gap-3 py-2 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#2A1B12]">
                      {item.item_name}{' '}
                      <span className="font-bold text-[#5C3A21]">
                        x {item.quantity}
                      </span>
                    </p>
                    <p className="text-xs text-[#6E5849]">
                      {formatCurrency(item.price, currency)} each
                    </p>
                  </div>
                  <span className="shrink-0 font-semibold text-[#2A1B12]">
                    {formatCurrency(lineTotal, currency)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}

        {order.kitchen_note ? (
          <div className="mt-3 rounded-xl bg-[#FAF5EE] px-3 py-2 text-xs text-[#6E5849]">
            <span className="font-bold text-[#2A1B12]">Kitchen Note:</span>{' '}
            {order.kitchen_note}
          </div>
        ) : null}
      </div>

      {/* Totals */}
      <div className="space-y-2 border-b border-dashed border-[#E8DDD0] py-3.5 text-sm">
        <div className="flex items-center justify-between text-[#6E5849]">
          <span>Subtotal</span>
          <span className="font-medium text-[#2A1B12]">
            {formatCurrency(subtotal, currency)}
          </span>
        </div>

        {discountAmount > 0 ? (
          <div className="flex items-center justify-between text-emerald-700">
            <span className="font-medium">15% Welcome Coupon Discount</span>
            <span className="font-bold">
              -{formatCurrency(discountAmount, currency)}
            </span>
          </div>
        ) : null}

        <div className="flex items-center justify-between pt-1 text-base font-bold text-[#2A1B12]">
          <span>Grand Total</span>
          <span className="text-lg text-[#5C3A21]">
            {formatCurrency(total, currency)}
          </span>
        </div>
      </div>

      {/* Payment Footer */}
      <div className="pt-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="text-[#6E5849]">
            Payment Method:{' '}
            <span className="font-bold text-[#2A1B12]">
              {formatPaymentMethod(paymentMethod)}
            </span>
          </div>
          {order.payment_reference ? (
            <div className="font-mono text-[11px] text-[#6E5849]">
              Ref: {order.payment_reference}
            </div>
          ) : null}
        </div>

        {paymentStatus === 'failed' && order.payment_failure_reason ? (
          <p className="mt-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-900">
            Failure note: {order.payment_failure_reason}
          </p>
        ) : null}

        <p className="mt-3 text-center text-[11px] text-[#6E5849]">
          Thank you for dining at {restaurantName}!
        </p>
      </div>
    </section>
  );
}

export default BillReceipt;
