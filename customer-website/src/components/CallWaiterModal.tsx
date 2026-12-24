import { useEffect, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Droplets,
  MessageSquareWarning,
  Receipt,
  Sparkles,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { toActionableError } from '../lib/errors';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  createServiceRequest,
  fetchServiceRequest,
  subscribeToServiceRequest,
} from '../services/supportService';
import type { ServiceRequestReason, ServiceRequestRow } from '../types/database';
import type { ActionableError } from '../types/domain';
import { ErrorBanner } from './ErrorBanner';

export interface CallWaiterModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const REASONS: Array<{
  value: ServiceRequestReason;
  label: string;
  description: string;
  icon: typeof Droplets;
}> = [
  {
    value: 'water',
    label: 'Water',
    description: 'Fresh water or glasses for your table',
    icon: Droplets,
  },
  {
    value: 'bill',
    label: 'Bill',
    description: 'Request your printed bill or table settlement',
    icon: Receipt,
  },
  {
    value: 'order problem',
    label: 'Order Problem',
    description: 'Wrong item, missing dish, or quick table help',
    icon: MessageSquareWarning,
  },
];

export function CallWaiterModal({ isOpen, onClose }: CallWaiterModalProps) {
  const { activeTable } = useCart();
  const [selectedReason, setSelectedReason] =
    useState<ServiceRequestReason>('water');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<ActionableError | null>(null);
  const [activeRequest, setActiveRequest] = useState<ServiceRequestRow | null>(
    null
  );

  useEffect(() => {
    if (!isOpen || !activeRequest?.id) {
      return;
    }

    let cancelled = false;

    if (activeRequest.status !== 'completed') {
      void fetchServiceRequest(activeRequest.id)
        .then((latest) => {
          if (!cancelled && latest) {
            setActiveRequest(latest);
          }
        })
        .catch(() => {
          // Keep current state if polling refresh fails
        });
    }

    const unsubscribe = subscribeToServiceRequest(
      activeRequest.id,
      (updated) => {
        if (!cancelled) {
          setActiveRequest(updated);
        }
      }
    );

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [isOpen, activeRequest?.id]);

  if (!isOpen) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTable?.tableId) {
      setError({
        title: 'Select a Table First',
        whatWentWrong: 'We do not know which table you are seated at yet.',
        whatToDoNext:
          'Open the QR Directory to select your table or scan the QR code on your table.',
        code: 'INVALID_TABLE',
      });
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const created = await createServiceRequest(
        activeTable.restaurantId,
        activeTable.tableId,
        selectedReason,
        note
      );
      setActiveRequest(created);
      setNote('');
    } catch (err) {
      setError(toActionableError(err, 'calling a waiter'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setActiveRequest(null);
    setError(null);
    setNote('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="call-waiter-title"
    >
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-[#FAF5EE] p-5 shadow-2xl sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#B85D3B]/15 text-[#B85D3B]">
              <BellRing className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="call-waiter-title"
                className="text-lg font-bold text-[#2A1B12]"
              >
                Call Waiter
              </h2>
              <p className="text-xs text-[#6E5849]">
                {activeTable
                  ? `Table ${activeTable.tableNumber}${
                      activeTable.tableLabel
                        ? ` · ${activeTable.tableLabel}`
                        : ''
                    }`
                  : 'No table selected'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Call Waiter modal"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#E8DDD0] bg-white text-[#2A1B12] hover:bg-[#F3E9DC]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {!isSupabaseConfigured ? (
          <ErrorBanner
            error={toActionableError('SUPABASE_NOT_CONFIGURED')}
            className="mb-3"
          />
        ) : null}

        {!activeTable?.tableId ? (
          <div className="space-y-4 rounded-2xl border border-[#E8DDD0] bg-white p-4">
            <p className="text-sm text-[#2A1B12]">
              Pick your table first so our team knows where to bring assistance.
            </p>
            <Link
              to="/qr"
              onClick={onClose}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#5C3A21] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#492D19]"
            >
              Choose Table from QR Directory
            </Link>
          </div>
        ) : activeRequest ? (
          <div className="space-y-4 rounded-2xl border border-[#E8DDD0] bg-white p-5">
            {activeRequest.status === 'accepted' ? (
              <div className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
                <div className="flex items-center gap-2 text-base font-bold text-emerald-800">
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                  <span>Help is coming!</span>
                </div>
                <p className="text-sm text-emerald-900">
                  A team member has accepted your{' '}
                  <span className="font-semibold">{activeRequest.reason}</span>{' '}
                  request for Table {activeRequest.table_number} and is on the
                  way.
                </p>
              </div>
            ) : activeRequest.status === 'completed' ? (
              <div className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
                <div className="flex items-center gap-2 text-base font-bold text-emerald-800">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  <span>Request Completed</span>
                </div>
                <p className="text-sm text-emerald-900">
                  Our staff marked your request for Table{' '}
                  {activeRequest.table_number} as completed.
                </p>
              </div>
            ) : (
              <div className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950">
                <div className="flex items-center gap-2 text-base font-bold text-amber-900">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  <span>Waiter Notified</span>
                </div>
                <p className="text-sm text-amber-900">
                  Your{' '}
                  <span className="font-semibold">{activeRequest.reason}</span>{' '}
                  request for Table {activeRequest.table_number} has been sent.
                  We&apos;ll update you live right here as soon as someone
                  accepts it.
                </p>
              </div>
            )}

            {activeRequest.note ? (
              <p className="rounded-xl bg-[#FAF5EE] px-3 py-2 text-xs text-[#6E5849]">
                <span className="font-semibold text-[#2A1B12]">Note:</span>{' '}
                {activeRequest.note}
              </p>
            ) : null}

            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl border border-[#E8DDD0] bg-white px-4 py-2.5 text-sm font-semibold text-[#2A1B12] hover:bg-[#FAF5EE]"
              >
                Send Another Request
              </button>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[#5C3A21] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#492D19]"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error ? (
              <ErrorBanner
                error={error}
                onDismiss={() => setError(null)}
              />
            ) : null}

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#6E5849]">
                How can we help at Table {activeTable.tableNumber}?
              </p>
              <div className="grid grid-cols-1 gap-2.5">
                {REASONS.map((reason) => {
                  const Icon = reason.icon;
                  const active = selectedReason === reason.value;
                  return (
                    <button
                      key={reason.value}
                      type="button"
                      onClick={() => setSelectedReason(reason.value)}
                      className={`flex min-h-[56px] w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition ${
                        active
                          ? 'border-[#5C3A21] bg-[#5C3A21] text-white shadow-sm'
                          : 'border-[#E8DDD0] bg-white text-[#2A1B12] hover:border-[#B85D3B]'
                      }`}
                    >
                      <span
                        className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          active
                            ? 'bg-white/15 text-white'
                            : 'bg-[#FAF5EE] text-[#5C3A21]'
                        }`}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-bold">{reason.label}</div>
                        <div
                          className={`text-xs ${
                            active ? 'text-white/85' : 'text-[#6E5849]'
                          }`}
                        >
                          {reason.description}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="waiter-request-note"
                className="block text-xs font-semibold uppercase tracking-wide text-[#6E5849]"
              >
                Optional Note
              </label>
              <textarea
                id="waiter-request-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g., 2 glasses of warm water, or card machine please"
                className="w-full rounded-2xl border border-[#E8DDD0] bg-white px-3.5 py-2.5 text-sm text-[#2A1B12] placeholder:text-[#9A8577] focus:border-[#5C3A21] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !isSupabaseConfigured}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#B85D3B] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#9E4D2F] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <BellRing className="h-4 w-4" aria-hidden="true" />
              {submitting ? 'Sending Request...' : 'Send Waiter Request'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
