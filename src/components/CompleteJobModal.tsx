import { useState, type FormEvent } from 'react';
import type { BookingRecord } from '../utils/networkStore';

interface CompleteJobModalProps {
  booking: BookingRecord;
  onClose: () => void;
  onConfirmComplete: (payload: {
    bookingId: string;
    earningsAmount?: number;
    completionNote?: string;
  }) => void;
}

export function CompleteJobModal({
  booking,
  onClose,
  onConfirmComplete,
}: CompleteJobModalProps) {
  const [completionNote, setCompletionNote] = useState<string>(
    booking.completionNote ?? ''
  );
  const [earningsInput, setEarningsInput] = useState<string>(
    typeof booking.earningsAmount === 'number'
      ? String(booking.earningsAmount)
      : ''
  );
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedEarnings = earningsInput.trim();
    if (trimmedEarnings === '') {
      setFormError(
        'Please enter how much you took from the customer (e.g. 500, or 0 if no charge).'
      );
      return;
    }
    const numeric = Number(trimmedEarnings);
    if (!Number.isFinite(numeric) || numeric < 0 || numeric > 1_000_000) {
      setFormError(
        'Enter a valid non-negative amount in rupees (e.g. 500).'
      );
      return;
    }
    const parsedEarnings = Math.round(numeric);

    onConfirmComplete({
      bookingId: booking.id,
      earningsAmount: parsedEarnings,
      completionNote: completionNote.trim() || undefined,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-xs px-3.5 sm:px-4 py-4 sm:py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="complete-job-modal-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="shrink-0 flex items-start justify-between gap-3 border-b border-slate-200/80 px-4 sm:px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-teal-50 border border-teal-200 px-2.5 py-0.5 text-[11px] font-semibold text-teal-700">
                {booking.categoryName}
              </span>
              <span className="font-mono text-xs text-slate-500">
                {booking.id}
              </span>
            </div>
            <h2
              id="complete-job-modal-title"
              className="mt-1.5 font-display text-lg font-extrabold text-slate-900"
            >
              Mark Service Completed
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              {booking.serviceTitle} · {booking.customerName} (
              {booking.formattedDate} · {booking.timeSlot})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          <div>
            <label
              htmlFor="complete-job-note"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
            >
              Work Summary / Completion Note (Optional)
            </label>
            <textarea
              id="complete-job-note"
              rows={2}
              maxLength={300}
              value={completionNote}
              onChange={(e) => setCompletionNote(e.target.value)}
              placeholder="e.g. Replaced worn washer, sealed pipe joint, and checked for zero leakage."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          <div>
            <label
              htmlFor="complete-job-earnings"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
            >
              Amount Collected from Customer (₹ INR) <span className="text-rose-500">*</span>
            </label>
            <input
              id="complete-job-earnings"
              type="number"
              min={0}
              max={1_000_000}
              step={1}
              required
              inputMode="numeric"
              value={earningsInput}
              onChange={(e) => {
                setEarningsInput(e.target.value);
                setFormError(null);
              }}
              placeholder="e.g. 500"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Enter how much you took from the customer after completing
              this work.
            </p>
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
            >
              {formError}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-200/80 bg-slate-50/70 px-4 sm:px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-teal-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-teal-700 transition-colors cursor-pointer"
          >
            Confirm Service Completed
          </button>
        </div>
      </form>
    </div>
  );
}
