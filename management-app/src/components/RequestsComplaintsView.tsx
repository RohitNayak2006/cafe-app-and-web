import React, { useState } from 'react';
import { BellRing, Check, MessageSquareWarning, CheckCircle2, Droplets, Receipt, AlertCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatTimeAgo } from '../lib/supabase';
import type { ServiceReason } from '../types';

const REASON_ICON: Record<ServiceReason, React.ReactNode> = {
  water: <Droplets className="w-4 h-4 text-sky-600" />,
  bill: <Receipt className="w-4 h-4 text-emerald-700" />,
  'order problem': <AlertCircle className="w-4 h-4 text-red-600" />,
};

export const RequestsComplaintsView: React.FC = () => {
  const { requests, complaints, acceptServiceRequest, completeServiceRequest, resolveComplaint } = useApp();
  const [notes, setNotes] = useState<Record<string, string>>({});

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Call Waiter Requests */}
      <section className="space-y-3">
        <div>
          <h2 className="text-xl font-bold text-stone-900 flex items-center gap-2">
            <BellRing className="w-5 h-5 text-amber-600" />
            Call Waiter Requests
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Tap Accept so the customer&apos;s phone immediately shows &ldquo;Help is coming!&rdquo;.
          </p>
        </div>

        {requests.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-stone-300 p-8 text-center text-sm text-stone-500">
            No waiter requests right now.
          </div>
        ) : (
          <div className="space-y-3">
            {requests.map((req) => (
              <div
                key={req.id}
                className={`rounded-2xl bg-white border-2 p-4 space-y-3 ${
                  req.status === 'open' ? 'border-amber-400 shadow-sm' : 'border-stone-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="px-2.5 py-1 rounded-lg bg-stone-900 text-white font-bold text-sm">
                      T{req.table_number}
                    </span>
                    <div>
                      <div className="font-semibold text-sm capitalize flex items-center gap-1.5 text-stone-900">
                        {REASON_ICON[req.reason]}
                        {req.reason}
                      </div>
                      <div className="text-xs text-stone-500">{formatTimeAgo(req.created_at)}</div>
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-bold uppercase px-2 py-0.5 rounded-full ${
                      req.status === 'open'
                        ? 'bg-amber-100 text-amber-900'
                        : req.status === 'accepted'
                          ? 'bg-blue-100 text-blue-900'
                          : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {req.status}
                  </span>
                </div>

                {req.note && <p className="text-xs text-stone-700 bg-stone-50 p-2.5 rounded-xl">{req.note}</p>}

                <div className="flex gap-2">
                  {req.status === 'open' && (
                    <button
                      type="button"
                      onClick={() => void acceptServiceRequest(req.id)}
                      className="flex-1 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-sm flex items-center justify-center gap-1.5"
                    >
                      <Check className="w-4 h-4" /> Accept — Help is Coming
                    </button>
                  )}
                  {req.status === 'accepted' && (
                    <button
                      type="button"
                      onClick={() => void completeServiceRequest(req.id)}
                      className="flex-1 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Mark Done
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Complaints */}
      <section className="space-y-3">
        <div>
          <h2 className="text-xl font-bold text-stone-900 flex items-center gap-2">
            <MessageSquareWarning className="w-5 h-5 text-red-600" />
            Customer Complaints
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Linked directly to the customer&apos;s order so staff can act fast and record a resolution.
          </p>
        </div>

        {complaints.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-stone-300 p-8 text-center text-sm text-stone-500">
            No complaints reported.
          </div>
        ) : (
          <div className="space-y-3">
            {complaints.map((cmp) => (
              <div
                key={cmp.id}
                className={`rounded-2xl bg-white border-2 p-4 space-y-3 ${
                  cmp.status === 'resolved' ? 'border-stone-200' : 'border-red-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm text-stone-900">
                      {cmp.order_number || cmp.order_id}
                      {cmp.table_number ? ` · Table ${cmp.table_number}` : ''}
                    </div>
                    <div className="text-xs text-stone-500">
                      {cmp.customer_name || 'Guest'} · {formatTimeAgo(cmp.created_at)}
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-bold uppercase px-2 py-0.5 rounded-full ${
                      cmp.status === 'resolved'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {cmp.status}
                  </span>
                </div>

                <p className="text-sm text-stone-800 bg-red-50/50 border border-red-100 p-3 rounded-xl">
                  {cmp.message}
                </p>

                {cmp.status === 'resolved' ? (
                  <div className="text-xs text-emerald-800 bg-emerald-50 p-2.5 rounded-xl">
                    <strong>Resolution:</strong> {cmp.resolution_note || 'Resolved by staff.'}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={notes[cmp.id] || ''}
                      onChange={(e) => setNotes((prev) => ({ ...prev, [cmp.id]: e.target.value }))}
                      placeholder="Optional note (e.g. Reheated and served fresh)"
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                    <button
                      type="button"
                      onClick={() => void resolveComplaint(cmp.id, notes[cmp.id] || 'Resolved by staff.')}
                      className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm"
                    >
                      Mark Resolved
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
