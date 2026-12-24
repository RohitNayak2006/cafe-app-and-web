import { useEffect, useState } from 'react';
import { CheckCircle2, MessageSquareWarning, Send } from 'lucide-react';
import { toActionableError } from '../lib/errors';
import * as supportService from '../services/supportService';
import type { ComplaintRow, ComplaintStatus } from '../types/database';
import type { ActionableError } from '../types/domain';
import { ErrorBanner } from './ErrorBanner';

export interface ComplaintFormProps {
  orderId: string;
  restaurantId: string;
  customerId: string;
  tableNumber: string | null;
  existingComplaints?: ComplaintRow[];
  onSubmitted?: (complaint: ComplaintRow) => void;
  className?: string;
}

function getComplaintStatusBadge(status: ComplaintStatus): {
  label: string;
  classes: string;
} {
  switch (status) {
    case 'resolved':
      return {
        label: 'Resolved',
        classes: 'border-emerald-200 bg-emerald-50 text-emerald-800',
      };
    case 'in_review':
      return {
        label: 'In Review',
        classes: 'border-amber-200 bg-amber-50 text-amber-900',
      };
    case 'open':
    default:
      return {
        label: 'Open',
        classes: 'border-stone-200 bg-stone-100 text-stone-800',
      };
  }
}

export function ComplaintForm({
  orderId,
  restaurantId,
  customerId,
  tableNumber,
  existingComplaints = [],
  onSubmitted,
  className = '',
}: ComplaintFormProps) {
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<ActionableError | null>(null);
  const [submittedConfirmation, setSubmittedConfirmation] =
    useState<ComplaintRow | null>(null);
  const [complaints, setComplaints] =
    useState<ComplaintRow[]>(existingComplaints);

  useEffect(() => {
    setComplaints((prev) => {
      const merged = new Map<string, ComplaintRow>();
      for (const c of existingComplaints) {
        merged.set(c.id, c);
      }
      for (const c of prev) {
        if (!merged.has(c.id)) {
          merged.set(c.id, c);
        }
      }
      return Array.from(merged.values()).sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    });
  }, [existingComplaints]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmittedConfirmation(null);

    const trimmed = message.trim();
    if (trimmed.length < 5) {
      setError({
        title: 'Please Add a Few More Details',
        whatWentWrong:
          'Your complaint description needs at least 5 characters so our cafe team can act on it.',
        whatToDoNext:
          'Describe the issue with your dish, drink, or order (for example: "Coffee arrived lukewarm") and tap Submit.',
        code: 'COMPLAINT_TOO_SHORT',
      });
      return;
    }

    setSubmitting(true);
    try {
      const created = await supportService.submitComplaint({
        restaurantId,
        orderId,
        customerId,
        tableNumber,
        message: trimmed,
      });

      setMessage('');
      setSubmittedConfirmation(created);
      setComplaints((prev) => [
        created,
        ...prev.filter((item) => item.id !== created.id),
      ]);
      onSubmitted?.(created);
    } catch (err) {
      setError(toActionableError(err, 'submitting your complaint'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-label="Order Issue or Complaint"
      className={`rounded-3xl border border-[#E8DDD0] bg-white p-5 shadow-sm ${className}`}
    >
      <div className="flex items-start gap-2.5">
        <MessageSquareWarning
          className="mt-0.5 h-5 w-5 shrink-0 text-[#B85D3B]"
          aria-hidden="true"
        />
        <div>
          <h2 className="text-base font-bold text-[#2A1B12]">
            Report an Issue with This Order
          </h2>
          <p className="mt-0.5 text-xs text-[#6E5849]">
            Something wrong with a dish or billing? Send a note directly to the
            cafe manager for this order.
          </p>
        </div>
      </div>

      {submittedConfirmation ? (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-950"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
            aria-hidden="true"
          />
          <div>
            <p className="font-bold">
              Complaint received — our team has been notified.
            </p>
            <p className="mt-0.5 text-emerald-900">
              “{submittedConfirmation.message}”
            </p>
          </div>
        </div>
      ) : null}

      {error ? (
        <ErrorBanner
          error={error}
          onDismiss={() => setError(null)}
          className="mt-4"
        />
      ) : null}

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <div>
          <label
            htmlFor={`complaint-message-${orderId}`}
            className="mb-1 block text-xs font-semibold text-[#6E5849]"
          >
            Describe what went wrong (minimum 5 characters)
          </label>
          <textarea
            id={`complaint-message-${orderId}`}
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="e.g. Cold coffee was missing sugar, or wrong item delivered..."
            className="w-full rounded-2xl border border-[#E8DDD0] bg-[#FAF5EE] px-3.5 py-2.5 text-sm text-[#2A1B12] placeholder:text-[#9A8577] focus:border-[#5C3A21] focus:bg-white focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-[#5C3A21] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#492D19] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          <span>{submitting ? 'Submitting...' : 'Submit Complaint'}</span>
        </button>
      </form>

      {complaints.length > 0 ? (
        <div className="mt-5 border-t border-[#F3E9DC] pt-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#6E5849]">
            Submitted Reports for This Order
          </h3>
          <ul className="mt-2.5 space-y-2.5">
            {complaints.map((complaint) => {
              const badge = getComplaintStatusBadge(complaint.status);
              return (
                <li
                  key={complaint.id}
                  className="rounded-2xl border border-[#E8DDD0] bg-[#FAF5EE]/70 p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge.classes}`}
                    >
                      {badge.label}
                    </span>
                    <span className="text-[11px] text-[#6E5849]">
                      {new Intl.DateTimeFormat('en-IN', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      }).format(new Date(complaint.created_at))}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-[#2A1B12]">
                    {complaint.message}
                  </p>
                  {complaint.resolution_note ? (
                    <p className="mt-1.5 rounded-xl bg-white px-2.5 py-1.5 text-xs text-emerald-900">
                      <span className="font-bold">Cafe Response:</span>{' '}
                      {complaint.resolution_note}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

export default ComplaintForm;
