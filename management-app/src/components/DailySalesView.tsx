import React, { useMemo } from 'react';
import { TrendingUp, ShoppingBag, Banknote, CreditCard, Smartphone, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatINR } from '../lib/supabase';

export const DailySalesView: React.FC = () => {
  const { orders } = useApp();

  const stats = useMemo(() => {
    const today = new Date().toDateString();
    const todayOrders = orders.filter((o) => new Date(o.created_at).toDateString() === today && o.status !== 'cancelled');
    const source = todayOrders.length > 0 ? todayOrders : orders.filter((o) => o.status !== 'cancelled');

    const totalSales = source.reduce((acc, o) => acc + Number(o.total), 0);
    const paidSales = source
      .filter((o) => o.payment_status === 'paid')
      .reduce((acc, o) => acc + Number(o.total), 0);
    const pendingSales = totalSales - paidSales;

    const byMethod = {
      cash: source.filter((o) => o.payment_method === 'cash').reduce((a, o) => a + Number(o.total), 0),
      card: source.filter((o) => o.payment_method === 'card').reduce((a, o) => a + Number(o.total), 0),
      upi: source.filter((o) => o.payment_method === 'upi').reduce((a, o) => a + Number(o.total), 0),
    };

    const itemTotals = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const o of source) {
      for (const item of o.items) {
        const cur = itemTotals.get(item.item_name) || { name: item.item_name, qty: 0, revenue: 0 };
        cur.qty += item.quantity;
        cur.revenue += item.quantity * item.price;
        itemTotals.set(item.item_name, cur);
      }
    }
    const topItems = Array.from(itemTotals.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 6);

    return {
      orderCount: source.length,
      totalSales,
      paidSales,
      pendingSales,
      byMethod,
      topItems,
    };
  }, [orders]);

  const maxQty = Math.max(1, ...stats.topItems.map((i) => i.qty));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-stone-900">Daily Sales Totals</h2>
        <p className="text-xs text-stone-500 mt-0.5">Live summary of today&apos;s orders, revenue split by payment method, and top sellers.</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-stone-200 p-4">
          <div className="text-xs font-semibold text-stone-500 flex items-center gap-1.5">
            <ShoppingBag className="w-3.5 h-3.5" /> Total Orders
          </div>
          <div className="text-2xl font-extrabold text-stone-900 mt-1">{stats.orderCount}</div>
        </div>
        <div className="bg-white rounded-2xl border border-stone-200 p-4">
          <div className="text-xs font-semibold text-stone-500 flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5" /> Total Sales
          </div>
          <div className="text-2xl font-extrabold text-stone-900 mt-1">{formatINR(stats.totalSales)}</div>
        </div>
        <div className="bg-emerald-50 rounded-2xl border border-emerald-200 p-4">
          <div className="text-xs font-semibold text-emerald-700">Collected (Paid)</div>
          <div className="text-2xl font-extrabold text-emerald-900 mt-1">{formatINR(stats.paidSales)}</div>
        </div>
        <div className="bg-orange-50 rounded-2xl border border-orange-200 p-4">
          <div className="text-xs font-semibold text-orange-700">Pending Payment</div>
          <div className="text-2xl font-extrabold text-orange-900 mt-1">{formatINR(stats.pendingSales)}</div>
        </div>
      </div>

      {/* Split by payment method */}
      <section className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
        <h3 className="text-sm font-bold text-stone-900">Split by Payment Method</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 flex items-center gap-3">
            <Banknote className="w-6 h-6 text-emerald-700" />
            <div>
              <div className="text-xs text-stone-500 font-semibold">Cash</div>
              <div className="text-lg font-extrabold text-stone-900">{formatINR(stats.byMethod.cash)}</div>
            </div>
          </div>
          <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 flex items-center gap-3">
            <CreditCard className="w-6 h-6 text-blue-700" />
            <div>
              <div className="text-xs text-stone-500 font-semibold">Card</div>
              <div className="text-lg font-extrabold text-stone-900">{formatINR(stats.byMethod.card)}</div>
            </div>
          </div>
          <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 flex items-center gap-3">
            <Smartphone className="w-6 h-6 text-purple-700" />
            <div>
              <div className="text-xs text-stone-500 font-semibold">UPI</div>
              <div className="text-lg font-extrabold text-stone-900">{formatINR(stats.byMethod.upi)}</div>
            </div>
          </div>
        </div>
      </section>

      {/* Top Selling Items */}
      <section className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
        <h3 className="text-sm font-bold text-stone-900">Top Selling Items</h3>
        <div className="space-y-3">
          {stats.topItems.map((item) => (
            <div key={item.name} className="space-y-1">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-stone-800">{item.name}</span>
                <span className="text-xs text-stone-600">
                  <strong>{item.qty} sold</strong> · {formatINR(item.revenue)}
                </span>
              </div>
              <div className="h-2.5 bg-stone-100 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bg-amber-600 transition-all"
                  style={{ width: `${Math.round((item.qty / maxQty) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Phase 2 Roadmap Note */}
      <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3">
        <Sparkles className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="text-xs text-amber-950 leading-relaxed">
          <strong>Planned Phase 2 Analytics:</strong> Add cost price per dish for live profit/loss and gross margin tracking, plus campaign ads and targeted discount offers.
        </div>
      </div>
    </div>
  );
};
