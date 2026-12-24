import React, { useState } from 'react';
import { Bell, Clock, StickyNote, PlusCircle, Volume2, VolumeX, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatINR, formatTimeAgo } from '../lib/supabase';
import type { Order, OrderStatus } from '../types';

const STATUS_META: Record<OrderStatus, { label: string; bg: string; text: string; next?: OrderStatus; nextLabel?: string }> = {
  received: {
    label: 'Received',
    bg: 'bg-amber-100 border-amber-400',
    text: 'text-amber-900',
    next: 'preparing',
    nextLabel: 'Start Preparing',
  },
  preparing: {
    label: 'Preparing',
    bg: 'bg-blue-100 border-blue-300',
    text: 'text-blue-900',
    next: 'ready',
    nextLabel: 'Mark Ready',
  },
  ready: {
    label: 'Ready',
    bg: 'bg-emerald-100 border-emerald-300',
    text: 'text-emerald-900',
    next: 'served',
    nextLabel: 'Mark Served',
  },
  served: {
    label: 'Served',
    bg: 'bg-stone-100 border-stone-200',
    text: 'text-stone-700',
  },
  cancelled: {
    label: 'Cancelled',
    bg: 'bg-red-100 border-red-200',
    text: 'text-red-800',
  },
};

const COLUMNS: { key: OrderStatus; title: string }[] = [
  { key: 'received', title: 'New / Received' },
  { key: 'preparing', title: 'Preparing' },
  { key: 'ready', title: 'Ready to Serve' },
  { key: 'served', title: 'Served' },
];

export const LiveOrdersView: React.FC = () => {
  const { orders, updateOrderStatus, soundEnabled, setSoundEnabled, simulateIncomingOrder, isDemoMode, staff } = useApp();
  const [filter, setFilter] = useState<'active' | OrderStatus>('active');

  const visibleOrders = orders.filter((o) => {
    if (filter === 'active') return o.status !== 'served' && o.status !== 'cancelled';
    return o.status === filter;
  });

  const receivedCount = orders.filter((o) => o.status === 'received').length;

  const renderOrderCard = (order: Order) => {
    const meta = STATUS_META[order.status];
    const isNew = order.status === 'received';

    return (
      <div
        key={order.id}
        className={`rounded-2xl bg-white border-2 p-4 shadow-sm transition ${
          isNew ? 'new-order-highlight' : 'border-stone-200'
        }`}
      >
        <div className="flex items-start justify-between gap-2 mb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-lg bg-stone-900 text-white font-bold text-sm">
                Table {order.table_number}
              </span>
              <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${meta.bg} ${meta.text}`}>
                {meta.label}
              </span>
            </div>
            <div className="text-xs text-stone-500 mt-1.5 flex items-center gap-2">
              <span className="font-mono font-medium text-stone-700">{order.order_number}</span>
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" /> {formatTimeAgo(order.created_at)}
              </span>
            </div>
          </div>
          <div className="text-right">
            <div className="font-bold text-base text-stone-900">{formatINR(order.total)}</div>
            <div
              className={`text-[11px] font-semibold uppercase ${
                order.payment_status === 'paid' ? 'text-emerald-700' : 'text-orange-700'
              }`}
            >
              {order.payment_status === 'paid' ? `Paid (${order.payment_method})` : `Unpaid (${order.payment_method})`}
            </div>
          </div>
        </div>

        <ul className="space-y-1.5 border-y border-stone-100 py-2.5 mb-3">
          {order.items.map((item) => (
            <li key={item.id} className="flex items-center justify-between text-sm">
              <span className="font-medium text-stone-800">
                <span className="inline-block w-6 font-bold text-amber-800">{item.quantity}×</span>
                {item.item_name}
              </span>
              <span className="text-stone-500 text-xs">{formatINR(item.price * item.quantity)}</span>
            </li>
          ))}
        </ul>

        {order.kitchen_note && (
          <div className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-xs mb-3">
            <StickyNote className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-700" />
            <span>
              <strong>Note:</strong> {order.kitchen_note}
            </span>
          </div>
        )}

        {/* Quick Status Buttons */}
        <div className="grid grid-cols-2 gap-2">
          {meta.next && (
            <button
              type="button"
              onClick={() => void updateOrderStatus(order.id, meta.next!)}
              className="col-span-2 py-2.5 px-3 rounded-xl font-semibold text-sm text-white bg-stone-900 hover:bg-stone-800 active:scale-[0.99] transition flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              {meta.nextLabel}
            </button>
          )}
          <div className="col-span-2 flex flex-wrap gap-1.5 pt-1">
            {(['received', 'preparing', 'ready', 'served'] as OrderStatus[]).map((st) => (
              <button
                key={st}
                type="button"
                disabled={order.status === st}
                onClick={() => void updateOrderStatus(order.id, st)}
                className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold capitalize border transition ${
                  order.status === st
                    ? 'bg-stone-900 text-white border-stone-900'
                    : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-stone-900 flex items-center gap-2">
            Live Orders & Kitchen Screen
            {receivedCount > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500 text-white">
                <Bell className="w-3 h-3" /> {receivedCount} new
              </span>
            )}
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            {staff?.role === 'kitchen'
              ? 'Kitchen view: move orders from Received → Preparing → Ready.'
              : 'Updates instantly as customers place QR orders.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition ${
              soundEnabled
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-stone-100 border-stone-200 text-stone-600'
            }`}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            Sound {soundEnabled ? 'On' : 'Muted'}
          </button>
          {isDemoMode && (
            <button
              type="button"
              onClick={simulateIncomingOrder}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 transition"
            >
              <PlusCircle className="w-4 h-4" />
              Simulate New Order
            </button>
          )}
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setFilter('active')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border ${
            filter === 'active' ? 'bg-stone-900 text-white border-stone-900' : 'bg-white text-stone-700 border-stone-200'
          }`}
        >
          Active ({orders.filter((o) => o.status !== 'served' && o.status !== 'cancelled').length})
        </button>
        {COLUMNS.map((col) => (
          <button
            key={col.key}
            type="button"
            onClick={() => setFilter(col.key)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border ${
              filter === col.key ? 'bg-stone-900 text-white border-stone-900' : 'bg-white text-stone-700 border-stone-200'
            }`}
          >
            {col.title} ({orders.filter((o) => o.status === col.key).length})
          </button>
        ))}
      </div>

      {visibleOrders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-stone-300 p-10 text-center text-stone-500">
          <p className="font-medium">No orders in this queue right now.</p>
          <p className="text-xs mt-1">New QR orders from tables will appear here automatically with a chime.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleOrders.map(renderOrderCard)}
        </div>
      )}
    </div>
  );
};
