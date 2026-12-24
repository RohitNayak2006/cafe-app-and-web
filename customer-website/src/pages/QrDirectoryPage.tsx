import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Printer,
  QrCode,
  Sparkles,
  Users,
} from 'lucide-react';
import QRCode from 'qrcode';
import { Link, useSearchParams } from 'react-router-dom';
import { ErrorBanner } from '../components/ErrorBanner';
import { useCart } from '../context/CartContext';
import { toActionableError } from '../lib/errors';
import { isSupabaseConfigured } from '../lib/supabase';
import { fetchRestaurantByIdOrSlug, fetchTables } from '../services/menuService';
import type { RestaurantRow, TableRow } from '../types/database';
import { DEFAULT_RESTAURANT_ID, type ActionableError } from '../types/domain';

interface TableQrEntry {
  table: TableRow;
  url: string;
  qrDataUrl: string;
}

function sortTables(tables: TableRow[]): TableRow[] {
  return [...tables].sort((a, b) => {
    const numA = Number(a.table_number);
    const numB = Number(b.table_number);
    if (!Number.isNaN(numA) && !Number.isNaN(numB)) {
      return numA - numB;
    }
    return a.table_number.localeCompare(b.table_number, undefined, {
      numeric: true,
    });
  });
}

function buildTableMenuPath(restaurantId: string, tableNumber: string): string {
  return `/?restaurant=${encodeURIComponent(restaurantId)}&table=${encodeURIComponent(tableNumber)}`;
}

function buildTableMenuUrl(restaurantId: string, tableNumber: string): string {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://bocca.cafe';
  return `${origin}${buildTableMenuPath(restaurantId, tableNumber)}`;
}

async function copyTextToClipboard(text: string): Promise<void> {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand('copy');
  document.body.removeChild(textarea);
}

export function QrDirectoryPage() {
  const [searchParams] = useSearchParams();
  const { setRestaurant: setContextRestaurant } = useCart();

  const restaurantQuery =
    searchParams.get('restaurant')?.trim() || DEFAULT_RESTAURANT_ID;

  const [restaurant, setRestaurant] = useState<RestaurantRow | null>(null);
  const [entries, setEntries] = useState<TableQrEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<ActionableError | null>(null);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [customTableNumber, setCustomTableNumber] = useState<string>('9');
  const [customQrDataUrl, setCustomQrDataUrl] = useState<string>('');

  const loadDirectory = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setError(toActionableError('SUPABASE_NOT_CONFIGURED'));
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const rest = await fetchRestaurantByIdOrSlug(restaurantQuery);
      const activeTables = sortTables(await fetchTables(rest.id));

      const generated = await Promise.all(
        activeTables.map(async (table) => {
          const url = buildTableMenuUrl(rest.id, table.table_number);
          const qrDataUrl = await QRCode.toDataURL(url, {
            width: 280,
            margin: 2,
            color: {
              dark: '#2A1B12',
              light: '#FFFFFF',
            },
          });
          return { table, url, qrDataUrl };
        })
      );

      setRestaurant(rest);
      setContextRestaurant(rest);
      setEntries(generated);
    } catch (err) {
      setError(toActionableError(err, 'loading QR table directory'));
    } finally {
      setLoading(false);
    }
  }, [restaurantQuery, setContextRestaurant]);

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  const effectiveRestaurantId = restaurant?.id || restaurantQuery;
  const trimmedCustomTable = customTableNumber.trim();
  const customMenuPath = trimmedCustomTable
    ? buildTableMenuPath(effectiveRestaurantId, trimmedCustomTable)
    : '';
  const customMenuUrl = trimmedCustomTable
    ? buildTableMenuUrl(effectiveRestaurantId, trimmedCustomTable)
    : '';

  useEffect(() => {
    let cancelled = false;
    if (!customMenuUrl) {
      setCustomQrDataUrl('');
      return;
    }

    void QRCode.toDataURL(customMenuUrl, {
      width: 280,
      margin: 2,
      color: {
        dark: '#2A1B12',
        light: '#FFFFFF',
      },
    })
      .then((dataUrl) => {
        if (!cancelled) {
          setCustomQrDataUrl(dataUrl);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCustomQrDataUrl('');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [customMenuUrl]);

  const handleCopy = async (key: string, value: string) => {
    try {
      await copyTextToClipboard(value);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 2000);
    } catch {
      // Fallback: ignore clipboard denial cleanly
    }
  };

  return (
    <main className="mx-auto w-full max-w-4xl space-y-6 px-3 py-5 pb-12 sm:px-5">
      <section className="rounded-3xl border border-[#E8DDD0] bg-white p-5 shadow-xs print:border-none print:p-0 print:shadow-none">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#5C3A21]/10 px-3 py-1 text-xs font-bold text-[#5C3A21]">
              <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Table QR Directory</span>
            </div>
            <h1 className="text-xl font-extrabold text-[#2A1B12] sm:text-2xl">
              {restaurant?.name || 'Bocca Cafe'} — Table QR Codes
            </h1>
            <p className="text-xs leading-relaxed text-[#6E5849] sm:text-sm">
              Scan any table code below to open the live menu with the table
              automatically attached, or print table tents for your cafe floor.
            </p>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#E8DDD0] bg-[#FAF5EE] px-4 py-2.5 text-sm font-bold text-[#2A1B12] transition hover:bg-[#F3E9DC] print:hidden"
          >
            <Printer className="h-4 w-4 text-[#5C3A21]" aria-hidden="true" />
            <span>Print Table QRs</span>
          </button>
        </div>
      </section>

      {error ? (
        <ErrorBanner error={error} onRetry={() => void loadDirectory()} />
      ) : null}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-72 animate-pulse rounded-3xl border border-[#E8DDD0] bg-white p-5"
            />
          ))}
        </div>
      ) : !error ? (
        <>
          {entries.length === 0 ? (
            <div className="rounded-3xl border border-[#E8DDD0] bg-white p-6 text-center text-sm text-[#6E5849]">
              No active tables were found for this cafe yet. Use the custom QR
              generator below to create a table link.
            </div>
          ) : (
            <section
              aria-label="Active table QR codes"
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-2"
            >
              {entries.map(({ table, url, qrDataUrl }) => {
                const menuPath = buildTableMenuPath(
                  restaurant?.id || restaurantQuery,
                  table.table_number
                );
                const isCopied = copiedKey === table.id;

                return (
                  <article
                    key={table.id}
                    data-testid={`qr-table-card-${table.table_number}`}
                    className="flex flex-col justify-between rounded-3xl border border-[#E8DDD0] bg-white p-4 shadow-xs break-inside-avoid"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-base font-extrabold text-[#2A1B12]">
                            Table {table.table_number}
                          </div>
                          <div className="text-xs font-medium text-[#6E5849]">
                            {table.label || `Table #${table.table_number}`}
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF5EE] px-2.5 py-1 text-xs font-semibold text-[#5C3A21]">
                          <Users className="h-3.5 w-3.5" aria-hidden="true" />
                          {table.capacity}
                        </span>
                      </div>

                      <div className="flex items-center justify-center rounded-2xl border border-[#E8DDD0] bg-[#FAF5EE]/60 p-3">
                        <img
                          src={qrDataUrl}
                          alt={`QR code for Table ${table.table_number}`}
                          className="h-44 w-44 rounded-xl bg-white p-1"
                        />
                      </div>

                      <p className="truncate rounded-xl bg-[#FAF5EE] px-2.5 py-1.5 font-mono text-[11px] text-[#6E5849]">
                        {url}
                      </p>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 print:hidden">
                      <button
                        type="button"
                        onClick={() => void handleCopy(table.id, url)}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#E8DDD0] bg-white px-3 text-xs font-bold text-[#2A1B12] transition hover:bg-[#FAF5EE]"
                      >
                        {isCopied ? (
                          <>
                            <Check
                              className="h-4 w-4 text-emerald-700"
                              aria-hidden="true"
                            />
                            <span className="text-emerald-800">Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-4 w-4" aria-hidden="true" />
                            <span>Copy Link</span>
                          </>
                        )}
                      </button>

                      <Link
                        to={menuPath}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#5C3A21] px-3 text-xs font-bold text-white transition hover:bg-[#492D19]"
                      >
                        <span>Open Menu</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </section>
          )}

          <section className="rounded-3xl border border-[#E8DDD0] bg-white p-5 shadow-xs print:hidden">
            <div className="mb-4 flex items-center gap-2">
              <Sparkles
                className="h-5 w-5 text-[#D97706]"
                aria-hidden="true"
              />
              <div>
                <h2 className="text-base font-extrabold text-[#2A1B12]">
                  Custom Table QR Link Generator
                </h2>
                <p className="text-xs text-[#6E5849]">
                  Preview or test a QR link for any table number.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="flex-1 space-y-3">
                <div>
                  <label
                    htmlFor="custom-table-number"
                    className="mb-1 block text-xs font-semibold text-[#6E5849]"
                  >
                    Table Number
                  </label>
                  <input
                    id="custom-table-number"
                    type="text"
                    value={customTableNumber}
                    onChange={(e) => setCustomTableNumber(e.target.value)}
                    placeholder="e.g. 5 or Patio-2"
                    className="min-h-[44px] w-full rounded-xl border border-[#E8DDD0] bg-[#FAF5EE]/60 px-3.5 py-2 text-sm text-[#2A1B12] focus:border-[#5C3A21] focus:bg-white focus:outline-none"
                  />
                </div>

                {customMenuUrl ? (
                  <>
                    <div className="rounded-xl bg-[#FAF5EE] px-3 py-2 font-mono text-xs break-all text-[#6E5849]">
                      {customMenuUrl}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopy('custom', customMenuUrl)}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#E8DDD0] bg-white px-4 text-xs font-bold text-[#2A1B12] hover:bg-[#FAF5EE]"
                      >
                        {copiedKey === 'custom' ? (
                          <>
                            <Check
                              className="h-4 w-4 text-emerald-700"
                              aria-hidden="true"
                            />
                            <span className="text-emerald-800">Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-4 w-4" aria-hidden="true" />
                            <span>Copy Link</span>
                          </>
                        )}
                      </button>

                      <Link
                        to={customMenuPath}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#5C3A21] px-4 text-xs font-bold text-white hover:bg-[#492D19]"
                      >
                        <span>Open Menu</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-[#6E5849]">
                    Enter a table number to generate a QR code and link.
                  </p>
                )}
              </div>

              {customQrDataUrl ? (
                <div className="flex shrink-0 items-center justify-center rounded-2xl border border-[#E8DDD0] bg-[#FAF5EE] p-3">
                  <img
                    src={customQrDataUrl}
                    alt={`Custom QR code for Table ${trimmedCustomTable}`}
                    className="h-36 w-36 rounded-xl bg-white p-1"
                  />
                </div>
              ) : null}
            </div>
          </section>
        </>
      ) : null}
    </main>
  );
}

export default QrDirectoryPage;
