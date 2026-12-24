import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Plus, Printer, Download, Trash2, ExternalLink } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CUSTOMER_WEBSITE_URL } from '../lib/supabase';

export const TablesQrView: React.FC = () => {
  const { tables, restaurant, addTable, deleteTable } = useApp();
  const [tableNumber, setTableNumber] = useState('');
  const [label, setLabel] = useState('');
  const [capacity, setCapacity] = useState(4);
  const [qrMap, setQrMap] = useState<Record<string, string>>({});

  const getTableUrl = (tblNum: string) =>
    `${CUSTOMER_WEBSITE_URL}/?restaurant=${encodeURIComponent(restaurant.id)}&table=${encodeURIComponent(tblNum)}`;

  useEffect(() => {
    let active = true;
    (async () => {
      const next: Record<string, string> = {};
      for (const tbl of tables) {
        try {
          next[tbl.id] = await QRCode.toDataURL(getTableUrl(tbl.table_number), {
            width: 320,
            margin: 2,
            color: { dark: restaurant.theme_colors.primary || '#2A1B12', light: '#FFFFFF' },
          });
        } catch {
          // Skip QR generation errors for individual tables
        }
      }
      if (active) setQrMap(next);
    })();
    return () => {
      active = false;
    };
  }, [tables, restaurant.id, restaurant.theme_colors.primary]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await addTable(tableNumber, label, capacity);
    setTableNumber('');
    setLabel('');
    setCapacity(4);
  };

  const downloadQr = (tblNum: string, dataUrl?: string) => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${restaurant.slug}-table-${tblNum}-qr.png`;
    a.click();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 no-print">
        <div>
          <h2 className="text-xl font-bold text-stone-900">Tables & Printable QR Codes</h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Each QR carries the restaurant ID and table number pointing to{' '}
            <code className="bg-stone-200 px-1 rounded">{CUSTOMER_WEBSITE_URL}</code>
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-stone-900 text-white text-sm font-semibold hover:bg-stone-800"
        >
          <Printer className="w-4 h-4" /> Print All QR Codes
        </button>
      </div>

      {/* Add table form */}
      <form
        onSubmit={handleAdd}
        className="bg-white rounded-2xl border border-stone-200 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end no-print"
      >
        <div>
          <label className="text-xs font-semibold text-stone-600">Table Number</label>
          <input
            type="text"
            value={tableNumber}
            onChange={(e) => setTableNumber(e.target.value)}
            placeholder="e.g. 9"
            className="w-full mt-1 px-3 py-2.5 rounded-xl border border-stone-300 text-sm"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-stone-600">Label (optional)</label>
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g. Garden Corner"
            className="w-full mt-1 px-3 py-2.5 rounded-xl border border-stone-300 text-sm"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-stone-600">Seats</label>
          <input
            type="number"
            min={1}
            max={20}
            value={capacity}
            onChange={(e) => setCapacity(Number(e.target.value))}
            className="w-full mt-1 px-3 py-2.5 rounded-xl border border-stone-300 text-sm"
          />
        </div>
        <button
          type="submit"
          className="py-2.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-sm flex items-center justify-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Add Table
        </button>
      </form>

      {/* QR grid (also styled nicely for window.print) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {tables.map((tbl) => {
          const url = getTableUrl(tbl.table_number);
          const qr = qrMap[tbl.id];
          return (
            <div
              key={tbl.id}
              className="bg-white rounded-3xl border-2 border-stone-200 p-4 flex flex-col items-center text-center shadow-sm break-inside-avoid"
            >
              <div className="text-xs font-bold uppercase tracking-wider text-amber-800">{restaurant.name}</div>
              <div className="text-2xl font-extrabold text-stone-900 mt-0.5">Table {tbl.table_number}</div>
              <div className="text-[11px] text-stone-500">{tbl.label || `Seats ${tbl.capacity}`}</div>

              <div className="my-3 p-2 bg-stone-50 rounded-2xl border border-stone-200">
                {qr ? (
                  <img src={qr} alt={`QR code for Table ${tbl.table_number}`} className="w-40 h-40 object-contain" />
                ) : (
                  <div className="w-40 h-40 flex items-center justify-center text-xs text-stone-400">
                    Generating...
                  </div>
                )}
              </div>

              <p className="text-[11px] font-semibold text-stone-700">Scan to browse menu & order</p>
              <p className="text-[10px] text-stone-400 break-all mt-1 line-clamp-2">{url}</p>

              <div className="flex items-center gap-1.5 mt-3 w-full no-print">
                <button
                  type="button"
                  onClick={() => downloadQr(tbl.table_number, qr)}
                  className="flex-1 py-2 px-2 rounded-xl border border-stone-200 hover:bg-stone-50 text-xs font-semibold flex items-center justify-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" /> PNG
                </button>
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="p-2 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-700"
                  title="Open customer table link"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => void deleteTable(tbl.id)}
                  className="p-2 rounded-xl border border-stone-200 hover:bg-red-50 hover:text-red-700"
                  title="Remove table"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
