import { useState, type FormEvent } from 'react';
import type { BookingRecord } from '../utils/networkStore';

export const REJECTION_REASON_PRESETS = [
  'Already booked for this time slot',
  'Service location is outside my travel area',
  'Unavailable on the requested date & time',
  'Job scope requires tools or parts not available',
] as const;

interface RejectBookingModalProps {
  booking: BookingRecord;
  onClose: () => void;
  onConfirmReject: (bookingId: string, reason: string) => void;
}

export function RejectBookingModal({
  booking,
  onClose,
  onConfirmReject,
}: RejectBookingModalProps) {
  const [selectedPreset, setSelectedPreset] = useState<string>(
    REJECTION_REASON_PRESETS[0]
  );
  const [customNote, setCustomNote] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedCustom = customNote.trim();
    if (selectedPreset === 'Other' && trimmedCustom.length < 4) {
      setError('Please provide a brief reason so the customer knows why.');
      return;
    }

    const finalReason =
      selectedPreset === 'Other'
        ? trimmedCustom
        : trimmedCustom
          ? `${selectedPreset} — ${trimmedCustom}`
          : selectedPreset;

    onConfirmReject(booking.id, finalReason);
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-slate-900/55 backdrop-blur-xs px-3.5 sm:px-4 py-4 sm:py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reject-booking-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center rounded-full bg-rose-50 border border-rose-200/80 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
              Reject Booking Request
            </span>
            <h2
              id="reject-booking-modal-title"
              className="mt-1.5 font-display text-lg font-bold text-slate-900"
            >
              {booking.serviceTitle}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              {booking.id} · {booking.customerName} · {booking.formattedDate} ({booking.timeSlot})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reject modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <fieldset className="space-y-2">
            <legend className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Select Rejection Reason
            </legend>
            {[...REJECTION_REASON_PRESETS, 'Other'].map((reason) => (
              <label
                key={reason}
                className={`flex items-start gap-2.5 rounded-xl border p-2.5 text-xs sm:text-sm transition-colors cursor-pointer ${
                  selectedPreset === reason
                    ? 'border-rose-300 bg-rose-50/60 text-slate-900 font-medium'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="reject-reason-preset"
                  value={reason}
                  checked={selectedPreset === reason}
                  onChange={() => {
                    setSelectedPreset(reason);
                    setError(null);
                  }}
                  className="mt-0.5 accent-rose-600"
                />
                <span>{reason}</span>
              </label>
            ))}
          </fieldset>

          <div>
            <label
              htmlFor="reject-booking-note"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5"
            >
              {selectedPreset === 'Other'
                ? 'Reason Details (Required)'
                : 'Additional Note for Customer (Optional)'}
            </label>
            <textarea
              id="reject-booking-note"
              rows={2}
              value={customNote}
              onChange={(e) => {
                setCustomNote(e.target.value);
                setError(null);
              }}
              placeholder={
                selectedPreset === 'Other'
                  ? 'Explain why you cannot take this booking...'
                  : 'e.g. Suggesting tomorrow morning slot instead...'
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/15"
            />
            {error ? (
              <p className="mt-1 text-xs font-medium text-rose-600">{error}</p>
            ) : null}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Keep Request
            </button>
            <button
              type="submit"
              className="rounded-xl bg-rose-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-rose-700 transition-colors cursor-pointer"
            >
              Confirm Reject
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
