import { useState, type FormEvent } from 'react';
import {
  JOB_PROGRESS_STAGES,
  type BookingRecord,
  type BookingStatus,
  type JobProgressStage,
} from '../utils/networkStore';

const ACTIVE_STAGE_OPTIONS = JOB_PROGRESS_STAGES.filter(
  (stage) => stage.id !== 'Completed'
);

const QUICK_STATUS_NOTES: Record<JobProgressStage, string[]> = {
  Assigned: ['Confirmed and keeping this time slot ready.'],
  'On the Way': [
    'On my way to your service address.',
    'Will reach in about 15–20 minutes.',
  ],
  'Arrived at Location': [
    'Reached the location and inspecting the issue.',
    'At your doorstep now.',
  ],
  'Work in Progress': [
    'Service work is currently underway.',
    'Repair/installation in progress with required tools.',
  ],
  'Quality Check & Cleanup': [
    'Running final checks and cleaning up the work area.',
    'Almost done — verifying everything works properly.',
  ],
  Completed: ['Service completed.'],
};

interface JobStatusModalProps {
  booking: BookingRecord;
  onClose: () => void;
  onSaveStatus: (payload: {
    bookingId: string;
    status: BookingStatus;
    jobStage: JobProgressStage;
    note?: string;
  }) => void;
  onProceedToComplete: (booking: BookingRecord) => void;
}

export function JobStatusModal({
  booking,
  onClose,
  onSaveStatus,
  onProceedToComplete,
}: JobStatusModalProps) {
  const [selectedStatus, setSelectedStatus] = useState<'Accepted' | 'In Progress'>(
    booking.status === 'In Progress' ? 'In Progress' : 'Accepted'
  );
  const [selectedStage, setSelectedStage] = useState<JobProgressStage>(() => {
    if (booking.jobStage && booking.jobStage !== 'Completed') {
      return booking.jobStage;
    }
    return booking.status === 'In Progress' ? 'Work in Progress' : 'Assigned';
  });
  const [note, setNote] = useState<string>('');

  const handleStageSelect = (stageId: JobProgressStage) => {
    setSelectedStage(stageId);
    if (stageId !== 'Assigned' && selectedStatus === 'Accepted') {
      setSelectedStatus('In Progress');
    }
  };

  const handleStatusToggle = (nextStatus: 'Accepted' | 'In Progress') => {
    setSelectedStatus(nextStatus);
    if (nextStatus === 'In Progress' && selectedStage === 'Assigned') {
      setSelectedStage('Work in Progress');
    } else if (nextStatus === 'Accepted') {
      setSelectedStage('Assigned');
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSaveStatus({
      bookingId: booking.id,
      status: selectedStatus,
      jobStage: selectedStage,
      note: note.trim() || undefined,
    });
  };

  const timeline = [...(booking.statusUpdates ?? [])].reverse();
  const quickChips = QUICK_STATUS_NOTES[selectedStage] ?? [];

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-xs px-3.5 sm:px-4 py-4 sm:py-6"
        role="dialog"
        aria-modal="true"
        aria-labelledby="update-job-status-title"
        onClick={onClose}
      >
        <form
          onSubmit={handleSubmit}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="shrink-0 flex items-start justify-between gap-3 border-b border-slate-200/80 px-4 sm:px-6 py-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                  {booking.categoryName}
                </span>
                <span className="font-mono text-xs text-slate-500">
                  {booking.id}
                </span>
              </div>
              <h2
                id="update-job-status-title"
                className="mt-1.5 font-display text-lg font-extrabold text-slate-900"
              >
                Update Job Status &amp; Progress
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
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-slate-50/40">
            {/* Primary Status Switch */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Service Status
                </span>
                <button
                  type="button"
                  onClick={() => onProceedToComplete(booking)}
                  className="text-xs font-semibold text-teal-700 hover:underline underline-offset-4 cursor-pointer"
                >
                  Ready to finish? Mark Service Completed →
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {(['Accepted', 'In Progress'] as const).map((statusOption) => {
                  const isActive = selectedStatus === statusOption;
                  return (
                    <button
                      key={statusOption}
                      type="button"
                      onClick={() => handleStatusToggle(statusOption)}
                      aria-pressed={isActive}
                      className={`rounded-xl border px-3.5 py-2.5 text-left transition-all cursor-pointer ${
                        isActive
                          ? statusOption === 'In Progress'
                            ? 'border-blue-600 bg-blue-50/80 text-blue-900 ring-2 ring-blue-600/15'
                            : 'border-emerald-600 bg-emerald-50/80 text-emerald-900 ring-2 ring-emerald-600/15'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-xs sm:text-sm font-bold">
                        {statusOption === 'Accepted'
                          ? 'Assigned / Ready'
                          : 'In Progress'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {statusOption === 'Accepted'
                          ? 'Scheduled, service not started yet'
                          : 'Service started / active on site'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Granular Progress Stage */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <span className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Current Job Stage
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ACTIVE_STAGE_OPTIONS.map((stage, idx) => {
                  const isSelected = selectedStage === stage.id;
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      onClick={() => handleStageSelect(stage.id)}
                      aria-pressed={isSelected}
                      className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-600/15'
                          : 'border-slate-200 bg-slate-50/40 hover:border-slate-300 hover:bg-white'
                      }`}
                    >
                      <span
                        className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                          isSelected
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900">
                          {stage.label}
                        </div>
                        <div className="text-[11px] text-slate-500 leading-snug">
                          {stage.description}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Status Update Note */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
              <label
                htmlFor="job-status-note-input"
                className="block text-xs font-bold uppercase tracking-wider text-slate-500"
              >
                Progress Note for Customer (Optional)
              </label>

              {quickChips.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {quickChips.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setNote(chip)}
                      className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 transition-colors cursor-pointer"
                    >
                      + {chip}
                    </button>
                  ))}
                </div>
              )}

              <textarea
                id="job-status-note-input"
                rows={2}
                maxLength={250}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Share a quick progress update (e.g. Arrived on site, replacing tap cartridge now)..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            {/* Existing Timeline */}
            {timeline.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Recent Status Updates ({timeline.length})
                </h3>
                <ul className="space-y-2 max-h-36 overflow-y-auto pr-1 text-xs">
                  {timeline.map((entry) => (
                    <li
                      key={entry.id}
                      className="rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 flex flex-col gap-0.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          {entry.stage ?? entry.status}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {entry.updatedAt}
                        </span>
                      </div>
                      {entry.note && (
                        <p className="text-slate-600">{entry.note}</p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-200/80 bg-white px-4 sm:px-6 py-3.5">
            <button
              type="button"
              onClick={() => onProceedToComplete(booking)}
              className="rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs sm:text-sm font-semibold text-teal-800 hover:bg-teal-100 transition-colors cursor-pointer"
            >
              Mark Service Completed
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
              >
                Save Status Update
              </button>
            </div>
          </div>
        </form>
      </div>
    </>
  );
}
