import { useMemo, useState } from 'react';
import { getBookingTimingInfo } from '../utils/bookingSchedule';
import {
  type BookingRecord,
  type BookingStatus,
  type CustomerSummary,
  type ReviewRecord,
  type WorkerProfile,
} from '../utils/networkStore';
import { formatInr } from '../utils/workerStats';
import { StarRatingDisplay } from './StarRating';

export type BookingInspectorTab = 'overview' | 'customer' | 'location';

const STATUS_BADGE_STYLES: Record<BookingStatus, string> = {
  Requested: 'bg-amber-50 text-amber-800 border-amber-200/80',
  Accepted: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  'In Progress': 'bg-blue-50 text-blue-700 border-blue-200/80',
  Completed: 'bg-teal-50 text-teal-700 border-teal-200/80',
  Cancelled: 'bg-rose-50 text-rose-700 border-rose-200/80',
  Declined: 'bg-red-50 text-red-700 border-red-200/80',
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'C';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatMemberSince(iso?: string): string {
  if (!iso) return 'Registered Consumer';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Registered Consumer';
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function getCustomerContactInfo(
  booking: BookingRecord,
  customer: CustomerSummary | null
): {
  id: string;
  name: string;
  phone: string;
  email: string;
  city: string;
  joinedAt: string;
} {
  const rawIdentifier = booking.customerIdentifier.trim();
  const identifierIsEmail = rawIdentifier.includes('@');
  const identifierDigits = rawIdentifier.replace(/\D/g, '');
  const identifierIsPhone = !identifierIsEmail && identifierDigits.length >= 10;

  return {
    id: customer?.id ?? booking.customerId ?? 'Registered Customer',
    name: customer?.name || booking.customerName || 'Customer',
    phone:
      customer?.phone ||
      booking.customerPhone ||
      (identifierIsPhone ? identifierDigits.slice(-10) : ''),
    email:
      customer?.email ||
      booking.customerEmail ||
      (identifierIsEmail ? rawIdentifier : ''),
    city: customer?.city || booking.city,
    joinedAt: customer?.joinedAt ?? '',
  };
}

export function findScheduleConflicts(
  booking: BookingRecord,
  workerBookings: BookingRecord[]
): BookingRecord[] {
  return workerBookings.filter(
    (other) =>
      other.id !== booking.id &&
      other.date === booking.date &&
      other.timeSlot === booking.timeSlot &&
      (other.status === 'Accepted' || other.status === 'In Progress')
  );
}

export function buildGoogleMapsSearchUrl(location: string, city: string): string {
  const query = [location.trim(), city.trim(), 'India']
    .filter(Boolean)
    .join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

interface BookingRequestInspectorModalProps {
  booking: BookingRecord;
  customer: CustomerSummary | null;
  workerProfile?: WorkerProfile;
  workerBookings: BookingRecord[];
  reviews: ReviewRecord[];
  initialTab?: BookingInspectorTab;
  onClose: () => void;
  onAcceptBooking?: (booking: BookingRecord, note?: string) => void;
  onRejectBooking?: (booking: BookingRecord) => void;
  onStartService?: (booking: BookingRecord) => void;
  onUpdateStatus?: (booking: BookingRecord) => void;
  onCompleteBooking?: (booking: BookingRecord) => void;
  onOpenSupport?: (bookingId: string) => void;
}

export function BookingRequestInspectorModal({
  booking,
  customer,
  workerProfile: _workerProfile,
  workerBookings,
  reviews,
  initialTab = 'overview',
  onClose,
  onAcceptBooking,
  onRejectBooking,
  onStartService,
  onUpdateStatus,
  onCompleteBooking,
  onOpenSupport,
}: BookingRequestInspectorModalProps) {
  const [activeTab, setActiveTab] = useState<BookingInspectorTab>(initialTab);
  const [acceptNote, setAcceptNote] = useState<string>('');
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const timing = useMemo(() => getBookingTimingInfo(booking), [booking]);
  const contact = useMemo(
    () => getCustomerContactInfo(booking, customer),
    [booking, customer]
  );

  const scheduleConflicts = useMemo(
    () => findScheduleConflicts(booking, workerBookings),
    [booking, workerBookings]
  );

  const customerHistoryWithWorker = useMemo(() => {
    const normalizedId = booking.customerId;
    const normalizedIdent = booking.customerIdentifier.trim().toLowerCase();
    return workerBookings.filter((other) => {
      if (other.id === booking.id) return false;
      if (normalizedId && other.customerId === normalizedId) return true;
      return other.customerIdentifier.trim().toLowerCase() === normalizedIdent;
    });
  }, [booking.customerId, booking.customerIdentifier, booking.id, workerBookings]);

  const customerCompletedCount = useMemo(
    () =>
      customerHistoryWithWorker.filter((bk) => bk.status === 'Completed')
        .length,
    [customerHistoryWithWorker]
  );

  const reviewsByBookingId = useMemo(
    () => Object.fromEntries(reviews.map((rev) => [rev.bookingId, rev])),
    [reviews]
  );

  const handleCopy = async (field: string, value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => {
        setCopiedField((prev) => (prev === field ? null : prev));
      }, 2000);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  };

  const statusDisplayLabel =
    booking.status === 'Declined' ? 'Rejected' : booking.status;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-xs px-3.5 sm:px-4 py-4 sm:py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-inspector-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="shrink-0 border-b border-slate-200/80 bg-white px-4 sm:px-6 pt-4 pb-3 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                  {booking.categoryName}
                </span>
                <span className="font-mono text-xs text-slate-500">
                  {booking.id}
                </span>
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE_STYLES[booking.status]}`}
                >
                  {statusDisplayLabel}
                </span>
              </div>
              <h2
                id="booking-inspector-title"
                className="mt-1.5 font-display text-lg sm:text-xl font-extrabold text-slate-900 truncate"
              >
                {booking.serviceTitle}
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close booking inspector"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              ✕
            </button>
          </div>

          {/* Inspector Section Tabs */}
          <div
            role="tablist"
            aria-label="Booking inspection sections"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar"
          >
            {(
              [
                { id: 'overview', label: 'Request Overview' },
                { id: 'customer', label: 'Customer Details' },
                { id: 'location', label: 'Service Location' },
              ] as const
            ).map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-2xs'
                      : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Modal Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-slate-50/40">
          {/* TAB 1: REQUEST OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-4">
              {scheduleConflicts.length > 0 && booking.status === 'Requested' && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <span>⚠ Schedule Overlap Detected</span>
                  </div>
                  <p>
                    You already have{' '}
                    <strong>{scheduleConflicts.length}</strong> accepted/active{' '}
                    {scheduleConflicts.length === 1 ? 'job' : 'jobs'} on{' '}
                    <strong>{booking.formattedDate}</strong> during{' '}
                    <strong>{booking.timeSlot}</strong> (
                    {scheduleConflicts
                      .map((c) => `${c.id} with ${c.customerName}`)
                      .join(', ')}
                    ).
                  </p>
                </div>
              )}

              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 text-xs sm:text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Schedule &amp; Timing
                  </span>
                  <span className="text-xs font-semibold text-blue-700">
                    {timing.countdownLabel}
                  </span>
                </div>
                <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100">
                    <dt className="text-[11px] text-slate-500">Service Date</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900">
                      {booking.formattedDate}
                    </dd>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100">
                    <dt className="text-[11px] text-slate-500">Time Slot</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900">
                      {booking.timeSlot}
                    </dd>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100">
                    <dt className="text-[11px] text-slate-500">Est. Duration</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900">
                      {booking.duration || 'Standard visit'}
                    </dd>
                  </div>
                </dl>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setActiveTab('customer')}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-left hover:border-blue-300 hover:bg-blue-50/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Customer
                      </span>
                      <span className="text-[11px] font-semibold text-blue-700">
                        View details →
                      </span>
                    </div>
                    <div className="mt-1 font-semibold text-slate-900">
                      {contact.name}
                    </div>
                    <div className="text-xs text-slate-600">
                      {contact.phone ? `+91 ${contact.phone}` : contact.email || booking.customerIdentifier}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('location')}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-left hover:border-blue-300 hover:bg-blue-50/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Service Location
                      </span>
                      <span className="text-[11px] font-semibold text-blue-700">
                        View map &amp; address →
                      </span>
                    </div>
                    <div className="mt-1 font-semibold text-slate-900 truncate">
                      {booking.city}
                    </div>
                    <div className="text-xs text-slate-600 line-clamp-1">
                      {booking.location}
                    </div>
                  </button>
                </div>

                {booking.specialInstructions ? (
                  <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-3 text-xs">
                    <span className="block font-semibold text-blue-900">
                      Customer Instructions
                    </span>
                    <p className="mt-0.5 text-slate-700">
                      {booking.specialInstructions}
                    </p>
                  </div>
                ) : null}
              </div>

              {/* Activity & Status History */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold uppercase tracking-wider text-slate-400">
                    Request Activity &amp; Status
                  </h3>
                  {booking.jobStage && (
                    <span className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                      Stage: {booking.jobStage}
                    </span>
                  )}
                </div>
                <ul className="space-y-1.5 text-slate-600">
                  <li>
                    <strong className="text-slate-800">Requested:</strong>{' '}
                    {booking.createdAt}
                  </li>
                  {booking.acceptedAt && (
                    <li className="text-emerald-700">
                      <strong>Accepted:</strong> {booking.acceptedAt}
                      {booking.workerResponseNote
                        ? ` — Note: "${booking.workerResponseNote}"`
                        : ''}
                    </li>
                  )}
                  {booking.startedAt && (
                    <li className="text-blue-700">
                      <strong>Service Started:</strong> {booking.startedAt}
                    </li>
                  )}
                  {booking.status === 'Declined' && (
                    <li className="text-rose-700">
                      <strong>Rejected:</strong>{' '}
                      {booking.rejectedAt ?? 'Recorded'}
                      {booking.rejectionReason
                        ? ` — ${booking.rejectionReason}`
                        : ''}
                    </li>
                  )}
                  {booking.status === 'Cancelled' && (
                    <li className="text-rose-700">
                      <strong>Cancelled:</strong>{' '}
                      {booking.cancelledAt ?? 'Recorded'}
                      {booking.cancellationReason
                        ? ` — ${booking.cancellationReason}`
                        : ''}
                    </li>
                  )}
                  {booking.status === 'Completed' && (
                    <>
                      {booking.completionNote && (
                        <li className="text-teal-800">
                          <strong>Completion Note:</strong>{' '}
                          {booking.completionNote}
                        </li>
                      )}
                      <li className="text-teal-700">
                        <strong>Amount Collected:</strong>{' '}
                        {typeof booking.earningsAmount === 'number'
                          ? formatInr(booking.earningsAmount)
                          : 'Not logged'}
                      </li>
                    </>
                  )}
                </ul>

                {booking.statusUpdates && booking.statusUpdates.length > 0 && (
                  <div className="pt-2.5 border-t border-slate-100 space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Status Timeline
                    </div>
                    <ul className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                      {[...booking.statusUpdates].reverse().map((upd) => (
                        <li
                          key={upd.id}
                          className="rounded-lg bg-slate-50 border border-slate-100 px-2.5 py-1.5 flex flex-col gap-0.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-800">
                              {upd.stage ?? upd.status}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {upd.updatedAt}
                            </span>
                          </div>
                          {upd.note && (
                            <p className="text-slate-600">{upd.note}</p>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

              </div>

              {booking.status === 'Requested' && onAcceptBooking && (
                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                  <label
                    htmlFor="inspector-accept-note"
                    className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
                  >
                    Optional Confirmation Note (When Accepting)
                  </label>
                  <input
                    id="inspector-accept-note"
                    type="text"
                    value={acceptNote}
                    onChange={(e) => setAcceptNote(e.target.value)}
                    placeholder="e.g. I will reach right at 9:00 AM with all tools."
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15"
                  />
                </div>
              )}
            </div>
          )}

          {/* TAB 2: CUSTOMER DETAILS */}
          {activeTab === 'customer' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 font-display text-base font-extrabold text-white shadow-sm">
                      {getInitials(contact.name)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 truncate">
                          {contact.name}
                        </h3>
                        <span className="rounded-full bg-blue-50 border border-blue-200/80 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                          {customerHistoryWithWorker.length > 0
                            ? 'Repeat Customer'
                            : 'New Customer'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 font-mono">
                        {contact.id} · {contact.city}
                      </p>
                    </div>
                  </div>
                  <div className="text-xs text-slate-500">
                    Member since{' '}
                    <span className="font-semibold text-slate-700">
                      {formatMemberSince(contact.joinedAt)}
                    </span>
                  </div>
                </div>

                {/* Direct Contact Methods */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-100">
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Phone Number
                    </div>
                    <div className="text-sm font-semibold text-slate-900">
                      {contact.phone ? `+91 ${contact.phone}` : 'Not provided'}
                    </div>
                    {contact.phone && (
                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={`tel:+91${contact.phone}`}
                          className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 transition-colors"
                        >
                          Call Customer
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopy('phone', `+91${contact.phone}`)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          {copiedField === 'phone' ? 'Copied!' : 'Copy'}
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Email Address
                    </div>
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {contact.email || 'Not provided'}
                    </div>
                    {contact.email && (
                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={`mailto:${contact.email}`}
                          className="rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-700 transition-colors"
                        >
                          Send Email
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopy('email', contact.email)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          {copiedField === 'email' ? 'Copied!' : 'Copy'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Customer History with Worker */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Booking History with You
                  </h3>
                  <span className="text-xs text-slate-600">
                    <strong>{customerHistoryWithWorker.length}</strong> prior{' '}
                    {customerHistoryWithWorker.length === 1 ? 'booking' : 'bookings'}{' '}
                    · <strong>{customerCompletedCount}</strong> completed
                  </span>
                </div>

                {customerHistoryWithWorker.length > 0 ? (
                  <div className="space-y-2">
                    {customerHistoryWithWorker.slice(0, 4).map((past) => {
                      const rev = reviewsByBookingId[past.id];
                      return (
                        <div
                          key={past.id}
                          className="rounded-lg border border-slate-200/80 bg-slate-50/60 p-2.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div>
                            <div className="font-semibold text-slate-900">
                              {past.serviceTitle}{' '}
                              <span className="font-mono text-[11px] font-normal text-slate-500">
                                ({past.id})
                              </span>
                            </div>
                            <div className="text-slate-600">
                              {past.formattedDate} · {past.timeSlot}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {rev ? (
                              <StarRatingDisplay
                                rating={rev.rating}
                                totalReviews={1}
                                size="xs"
                                showCount={false}
                              />
                            ) : null}
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE_STYLES[past.status]}`}
                            >
                              {past.status === 'Declined' ? 'Rejected' : past.status}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    This is {contact.name}&apos;s first booking request with you.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: SERVICE LOCATION */}
          {activeTab === 'location' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 border border-blue-200 text-blue-700"
                    >
                      <svg
                        className="h-5 w-5"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.1"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                        <circle cx="12" cy="10" r="3" />
                      </svg>
                    </span>
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Customer Service Address
                      </span>
                      <h3 className="mt-0.5 font-display text-base sm:text-lg font-bold text-slate-900">
                        {booking.location}
                      </h3>
                      <p className="text-xs sm:text-sm font-medium text-slate-600">
                        {booking.city}, India
                      </p>
                    </div>
                  </div>
                </div>

                {booking.specialInstructions ? (
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs space-y-1">
                    <span className="font-bold uppercase tracking-wider text-slate-400">
                      Landmarks &amp; Access Notes
                    </span>
                    <p className="text-slate-700 text-xs sm:text-sm">
                      {booking.specialInstructions}
                    </p>
                  </div>
                ) : null}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Scheduled Arrival:{' '}
                  <strong className="text-slate-900">
                    {booking.formattedDate} · {booking.timeSlot}
                  </strong>
                </span>
                {contact.phone && (
                  <a
                    href={`tel:+91${contact.phone}`}
                    className="font-semibold text-emerald-700 hover:underline"
                  >
                    Call customer for directions (+91 {contact.phone})
                  </a>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-200/80 bg-white px-4 sm:px-6 py-3.5">
          <div className="flex items-center gap-2">
            {onOpenSupport && (
              <button
                type="button"
                onClick={() => onOpenSupport(booking.id)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Need Support?
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {booking.status === 'Requested' && (
              <>
                {onRejectBooking && (
                  <button
                    type="button"
                    onClick={() => onRejectBooking(booking)}
                    className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs sm:text-sm font-semibold text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer"
                  >
                    Reject Booking
                  </button>
                )}
                {onAcceptBooking && (
                  <button
                    type="button"
                    onClick={() =>
                      onAcceptBooking(booking, acceptNote.trim() || undefined)
                    }
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
                  >
                    Accept Booking
                  </button>
                )}
              </>
            )}

            {booking.status === 'Accepted' && (
              <>
                {onStartService && (
                  <button
                    type="button"
                    onClick={() => onStartService(booking)}
                    className="rounded-xl bg-blue-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
                  >
                    Start Service
                  </button>
                )}
                {onUpdateStatus && (
                  <button
                    type="button"
                    onClick={() => onUpdateStatus(booking)}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors cursor-pointer"
                  >
                    Update Status
                  </button>
                )}
                {onCompleteBooking && (
                  <button
                    type="button"
                    onClick={() => onCompleteBooking(booking)}
                    className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2 text-xs sm:text-sm font-semibold text-teal-800 hover:bg-teal-100 transition-colors cursor-pointer"
                  >
                    Mark Completed
                  </button>
                )}
              </>
            )}

            {booking.status === 'In Progress' && (
              <>
                {onUpdateStatus && (
                  <button
                    type="button"
                    onClick={() => onUpdateStatus(booking)}
                    className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs sm:text-sm font-semibold text-blue-700 hover:bg-blue-100 transition-colors cursor-pointer"
                  >
                    Update Status
                  </button>
                )}
                {onCompleteBooking && (
                  <button
                    type="button"
                    onClick={() => onCompleteBooking(booking)}
                    className="rounded-xl bg-teal-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-teal-700 transition-colors cursor-pointer"
                  >
                    Complete &amp; Log Amount
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
