import { AlertTriangle, RefreshCw, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ActionableError } from '../types/domain';

export interface ErrorBannerProps {
  error: ActionableError;
  onRetry?: () => void;
  retryLabel?: string;
  actionLabel?: string;
  actionTo?: string;
  onAction?: () => void;
  onDismiss?: () => void;
  className?: string;
}

export function ErrorBanner({
  error,
  onRetry,
  retryLabel = 'Try Again',
  actionLabel,
  actionTo,
  onAction,
  onDismiss,
  className = '',
}: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className={`rounded-2xl border border-red-200 bg-red-50/95 p-4 text-red-950 shadow-sm ${className}`}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle
          className="mt-0.5 h-5 w-5 shrink-0 text-red-600"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-sm font-bold text-red-950">{error.title}</h3>
            {onDismiss ? (
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Dismiss error"
                className="-mr-1 -mt-1 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-red-700 hover:bg-red-100"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>
          <p className="text-sm leading-relaxed text-red-900">
            {error.whatWentWrong}
          </p>
          <p className="text-xs font-medium leading-relaxed text-red-800">
            <span className="font-bold">Next step:</span> {error.whatToDoNext}
          </p>

          {(onRetry || (actionLabel && (actionTo || onAction))) && (
            <div className="flex flex-wrap gap-2 pt-2">
              {onRetry ? (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-red-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-800"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  {retryLabel}
                </button>
              ) : null}

              {actionLabel && actionTo ? (
                <Link
                  to={actionTo}
                  className="inline-flex min-h-[44px] items-center rounded-xl border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-900 transition hover:bg-red-100"
                >
                  {actionLabel}
                </Link>
              ) : null}

              {actionLabel && onAction ? (
                <button
                  type="button"
                  onClick={onAction}
                  className="inline-flex min-h-[44px] items-center rounded-xl border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-900 transition hover:bg-red-100"
                >
                  {actionLabel}
                </button>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
