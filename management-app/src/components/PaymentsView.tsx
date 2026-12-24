import React, { useState } from 'react';
import { Banknote, CreditCard, CheckCircle2, Printer, AlertTriangle, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatINR, formatTimeAgo } from '../lib/supabase';
import type { Order, PaymentMethod } from '../types';

export const PaymentsView: React.FC = () => {
  const { orders, markOrderPaid, restaurant } = useApp();
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [settleTarget, setSettleTarget] = useState<Order | null>(null);

  const unpaidOrders = orders.filter((o) => o.payment_status !== 'paid');
  const paidOrders = orders.filter((o) => o.payment_status === 'paid');

  const handleSettle = async (order: Order, method: PaymentMethod) => {
    await markOrderPaid(order.id, method);
    setSettleTarget(null);
    setReceiptOrder({
      ...order,
      payment_method: method,
      payment_status: 'paid',
      paid_at: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-stone-900">Payments & Receipts</h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Online payments show as paid automatically once your gateway webhook is connected. Cash and physical card orders stay highlighted until staff confirms payment.
          </p>
        </div>
        <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs max-w-sm">
          <strong>Razorpay Webhook:</strong> Intentionally left as a placeholder in{' '}
          <code className="bg-amber-100 px-1 rounded">supabase/functions/confirm-payment</code> until you wire live keys.
        </div>
      </div>

      {/* Unpaid section */}
      <section className="space-y-3">
        <h3 className="text-sm font-bold uppercase tracking-wide text-orange-800 flex items-center gap-1.5">
          <AlertTriangle className="w-4 h-4" /> Unpaid Orders ({unpaidOrders.length})
        </h3>
        {unpaidOrders.length === 0 ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-6 text-center text-sm text-stone-500">
            All orders are settled. Nice work!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {unpaidOrders.map((order) => (
              <div
                key={order.id}
                className="bg-orange-50/70 border-2 border-orange-300 rounded-2xl p-4 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-bold text-stone-900">
                      Table {order.table_number} · <span className="font-mono text-sm">{order.order_number}</span>
                    </div>
                    <div className="text-xs text-stone-600 mt-0.5">
                      {order.customer_name || 'Guest'} · {formatTimeAgo(order.created_at)} · Selected: <strong className="uppercase">{order.payment_method}</strong>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-extrabold text-stone-900">{formatINR(order.total)}</div>
                    <span className="inline-block text-[11px] font-bold uppercase px-2 py-0.5 rounded-full bg-orange-200 text-orange-900">
                      {order.payment_status.replace('_', ' ')}
                    </span>
                  </div>
                </div>

                {order.coupon_used && (
                  <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-lg">
                    15% WhatsApp coupon applied (saved {formatINR(order.discount_amount)})
                  </div>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSettleTarget(order)}
                    className="flex-1 py-2.5 px-3 rounded-xl font-semibold text-sm text-white bg-emerald-700 hover:bg-emerald-800 transition"
                  >
                    Mark Paid & Receipt
                  </button>
                  <button
                    type="button"
                    onClick={() => setReceiptOrder(order)}
                    className="py-2.5 px-3 rounded-xl font-semibold text-xs border border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
                  >
                    View Bill
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Paid section */}
      <section className="space-y-3">
        <h3 className="text-sm font-bold uppercase tracking-wide text-emerald-800 flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4" /> Paid Orders ({paidOrders.length})
        </h3>
        <div className="bg-white rounded-2xl border border-stone-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-stone-50 text-left text-xs uppercase text-stone-500 border-b border-stone-200">
                <th className="p-3">Order</th>
                <th className="p-3">Table</th>
                <th className="p-3">Method</th>
                <th className="p-3">Total</th>
                <th className="p-3 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {paidOrders.map((o) => (
                <tr key={o.id}>
                  <td className="p-3">
                    <div className="font-mono font-semibold text-stone-900">{o.order_number}</div>
                    <div className="text-xs text-stone-500">{o.customer_name || 'Guest'}</div>
                  </td>
                  <td className="p-3 font-semibold">T{o.table_number}</td>
                  <td className="p-3">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-xs font-semibold uppercase">
                      {o.payment_method}
                    </span>
                  </td>
                  <td className="p-3 font-bold">{formatINR(o.total)}</td>
                  <td className="p-3 text-right">
                    <button
                      type="button"
                      onClick={() => setReceiptOrder(o)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 hover:bg-stone-50 text-xs font-semibold"
                    >
                      <Printer className="w-3.5 h-3.5" /> Receipt
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Settle Modal (Cash or Physical Card) */}
      {settleTarget && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-stone-900">Collect Payment</h3>
                <p className="text-xs text-stone-500">
                  Table {settleTarget.table_number} · {settleTarget.order_number}
                </p>
              </div>
              <button onClick={() => setSettleTarget(null)} className="p-1 text-stone-400 hover:text-stone-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 rounded-2xl bg-stone-50 text-center">
              <div className="text-xs uppercase text-stone-500 font-semibold">Amount Due</div>
              <div className="text-3xl font-extrabold text-stone-900 mt-1">{formatINR(settleTarget.total)}</div>
            </div>
            <p className="text-xs text-stone-600 text-center">Choose how the guest paid to update their bill live:</p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => void handleSettle(settleTarget, 'cash')}
                className="flex flex-col items-center gap-2 p-4 rounded-2xl border-2 border-stone-200 hover:border-emerald-600 hover:bg-emerald-50 transition"
              >
                <Banknote className="w-7 h-7 text-emerald-700" />
                <span className="font-bold text-sm">Cash</span>
              </button>
              <button
                type="button"
                onClick={() => void handleSettle(settleTarget, 'card')}
                className="flex flex-col items-center gap-2 p-4 rounded-2xl border-2 border-stone-200 hover:border-blue-600 hover:bg-blue-50 transition"
              >
                <CreditCard className="w-7 h-7 text-blue-700" />
                <span className="font-bold text-sm">Physical Card</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Receipt Modal */}
      {receiptOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <div className="text-center border-b border-dashed border-stone-300 pb-4">
              <h3 className="text-xl font-bold text-stone-900">{restaurant.name}</h3>
              {restaurant.address && <p className="text-[11px] text-stone-500 mt-0.5">{restaurant.address}</p>}
              <p className="text-xs font-mono text-stone-600 mt-2">
                {receiptOrder.order_number} · Table {receiptOrder.table_number}
              </p>
              <p className="text-[11px] text-stone-500">
                {new Date(receiptOrder.created_at).toLocaleString('en-IN')}
              </p>
            </div>

            <div className="space-y-1.5 text-sm border-b border-dashed border-stone-300 pb-3">
              {receiptOrder.items.map((item) => (
                <div key={item.id} className="flex justify-between">
                  <span>
                    {item.quantity}× {item.item_name}
                  </span>
                  <span className="font-medium">{formatINR(item.price * item.quantity)}</span>
                </div>
              ))}
            </div>

            <div className="space-y-1 text-sm">
              <div className="flex justify-between text-stone-600">
                <span>Subtotal</span>
                <span>{formatINR(receiptOrder.subtotal)}</span>
              </div>
              {receiptOrder.discount_amount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>First-Order WhatsApp (15%)</span>
                  <span>-{formatINR(receiptOrder.discount_amount)}</span>
                </div>
              )}
              <div className="flex justify-between font-extrabold text-base pt-2 border-t border-stone-200">
                <span>Total</span>
                <span>{formatINR(receiptOrder.total)}</span>
              </div>
              <div className="flex justify-between text-xs pt-1 text-stone-600">
                <span>Payment</span>
                <span className="uppercase font-semibold">
                  {receiptOrder.payment_method} · {receiptOrder.payment_status.replace('_', ' ')}
                </span>
              </div>
            </div>

            <div className="flex gap-2 pt-2 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-2.5 rounded-xl bg-stone-900 text-white text-sm font-semibold flex items-center justify-center gap-1.5"
              >
                <Printer className="w-4 h-4" /> Print Receipt
              </button>
              <button
                type="button"
                onClick={() => setReceiptOrder(null)}
                className="py-2.5 px-4 rounded-xl border border-stone-300 text-sm font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
