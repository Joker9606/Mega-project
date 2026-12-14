import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { HOME_SERVICES } from '../data/servicesData';
import {
  CANCELLATION_WINDOW_MINUTES,
  TIME_SLOT_OPTIONS,
  evaluateRescheduleTargetSlot,
  formatDateTimeLabel,
  formatReadableDate,
  getBookingBucket,
  getBookingTimingInfo,
  getQuickDates,
  getWorkerDateAvailability,
  isSlotEnabledForWorker,
  toLocalDateInputValue,
  type BookingBucket,
} from '../utils/bookingSchedule';
import {
  findCustomerForBooking,
  type BookingRecord,
  type BookingStatus,
  type CustomerSummary,
  type JobProgressStage,
  type ReviewRecord,
  type WorkerProfile,
} from '../utils/networkStore';
import { formatInr } from '../utils/workerStats';
import type { AuthenticatedUser } from './AuthPage';
import { AppHeader } from './AppHeader';
import {
  buildGoogleMapsSearchUrl,
  getCustomerContactInfo,
} from './BookingRequestInspectorModal';
import { CompleteJobModal } from './CompleteJobModal';
import { FeedbackCard } from './FeedbackCard';
import type { HelpSupportTab } from './HelpSupportPage';
import { RejectBookingModal } from './RejectBookingModal';
import { StarRatingDisplay } from './StarRating';
import { WorkerProfileModal } from './WorkerProfileModal';
import {
  WriteReviewModal,
  type ReviewSubmissionInput,
} from './WriteReviewModal';

interface MyBookingsPageProps {
  user: AuthenticatedUser;
  bookings: BookingRecord[];
  workers: WorkerProfile[];
  customers?: CustomerSummary[];
  reviews: ReviewRecord[];
  onBack: () => void;
  onOpenProfile?: () => void;
  onOpenHelpSupport?: (options?: {
    tab?: HelpSupportTab;
    bookingId?: string;
    workerId?: string;
  }) => void;
  onLogout: () => void;
  onUpdateBookingStatus: (
    bookingId: string,
    status: BookingStatus,
    earningsAmount?: number,
    options?: {
      note?: string;
      rejectionReason?: string;
      jobStage?: JobProgressStage;
      completionNote?: string;
    }
  ) => void;
  onCancelBooking: (bookingId: string, reason: string) => boolean;
  onRescheduleBooking: (
    bookingId: string,
    newDate: string,
    newTimeSlot: string
  ) => boolean;
  onSubmitReview: (input: ReviewSubmissionInput) => boolean;
  onReplyToReview: (reviewId: string, replyText: string) => boolean;
}

const BOOKING_TABS: {
  id: BookingBucket;
  label: string;
  description: string;
}[] = [
  {
    id: 'upcoming',
    label: 'Upcoming',
    description: 'Scheduled requests and confirmed bookings ahead of time.',
  },
  {
    id: 'active',
    label: 'Active',
    description: 'Services currently in progress or in their live time slot.',
  },
  {
    id: 'completed',
    label: 'Completed',
    description: 'Finished neighborhood services and past visits.',
  },
  {
    id: 'cancelled',
    label: 'Cancelled',
    description: 'Bookings cancelled before start or rejected by a worker.',
  },
];

const CANCELLATION_REASONS = [
  'Plans or schedule changed',
  'Booked the wrong date or time slot',
  'No longer need this service',
  'Need to book a different service',
];

const STATUS_BADGE_STYLES: Record<BookingStatus, string> = {
  Requested: 'bg-blue-50 text-blue-700 border-blue-200/80',
  Accepted: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  'In Progress': 'bg-amber-50 text-amber-800 border-amber-200/80',
  Completed: 'bg-teal-50 text-teal-700 border-teal-200/80',
  Cancelled: 'bg-rose-50 text-rose-700 border-rose-200/80',
  Declined: 'bg-red-50 text-red-700 border-red-200/80',
};

export function MyBookingsPage({
  user,
  bookings,
  workers,
  customers = [],
  reviews,
  onBack,
  onOpenProfile,
  onOpenHelpSupport,
  onLogout,
  onUpdateBookingStatus,
  onCancelBooking,
  onRescheduleBooking,
  onSubmitReview,
  onReplyToReview,
}: MyBookingsPageProps) {
  const [activeTab, setActiveTab] = useState<BookingBucket>('upcoming');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(
    null
  );
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<BookingRecord | null>(null);
  const [completeTarget, setCompleteTarget] = useState<BookingRecord | null>(
    null
  );
  const [copiedAddress, setCopiedAddress] = useState<boolean>(false);
  const [rescheduleTargetId, setRescheduleTargetId] = useState<string | null>(
    null
  );
  const [reviewTargetId, setReviewTargetId] = useState<string | null>(null);
  const [profileModalWorker, setProfileModalWorker] =
    useState<WorkerProfile | null>(null);

  // Cancel modal state
  const [selectedReasonPreset, setSelectedReasonPreset] = useState<string>(
    CANCELLATION_REASONS[0]
  );
  const [customCancelNote, setCustomCancelNote] = useState<string>('');

  // Reschedule modal state
  const [rescheduleDate, setRescheduleDate] = useState<string>('');
  const [rescheduleSlot, setRescheduleSlot] = useState<string>(
    TIME_SLOT_OPTIONS[0].label
  );
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);

  // Feedback banner
  const [actionToast, setActionToast] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);

  // Live clock tick so 30-minute policy & active window stay up-to-date
  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const quickDates = useMemo(() => getQuickDates(now), [now]);
  const todayIso = toLocalDateInputValue(now);

  const serviceById = useMemo(
    () => Object.fromEntries(HOME_SERVICES.map((svc) => [svc.id, svc])),
    []
  );

  const workerById = useMemo(
    () => Object.fromEntries(workers.map((w) => [w.id, w])),
    [workers]
  );

  const categorizedBookings = useMemo(() => {
    const groups: Record<BookingBucket, BookingRecord[]> = {
      upcoming: [],
      active: [],
      completed: [],
      cancelled: [],
    };

    for (const bk of bookings) {
      groups[getBookingBucket(bk, now)].push(bk);
    }

    const sortByStartAsc = (a: BookingRecord, b: BookingRecord) => {
      const timeA =
        getBookingTimingInfo(a, now).start?.getTime() ??
        Number.MAX_SAFE_INTEGER;
      const timeB =
        getBookingTimingInfo(b, now).start?.getTime() ??
        Number.MAX_SAFE_INTEGER;
      return timeA - timeB;
    };

    const sortByStartDesc = (a: BookingRecord, b: BookingRecord) => {
      const timeA = getBookingTimingInfo(a, now).start?.getTime() ?? 0;
      const timeB = getBookingTimingInfo(b, now).start?.getTime() ?? 0;
      return timeB - timeA;
    };

    groups.upcoming.sort(sortByStartAsc);
    groups.active.sort(sortByStartAsc);
    groups.completed.sort(sortByStartDesc);
    groups.cancelled.sort(sortByStartDesc);

    return groups;
  }, [bookings, now]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visibleBookings = useMemo(() => {
    const list = categorizedBookings[activeTab];
    if (!normalizedQuery) return list;

    return list.filter((bk) =>
      [
        bk.id,
        bk.serviceTitle,
        bk.categoryName,
        bk.city,
        bk.location,
        bk.workerName,
        bk.customerName,
        bk.status,
      ].some((field) => field.toLowerCase().includes(normalizedQuery))
    );
  }, [activeTab, categorizedBookings, normalizedQuery]);

  const reviewsByBookingId = useMemo(
    () => Object.fromEntries(reviews.map((rev) => [rev.bookingId, rev])),
    [reviews]
  );

  const selectedBooking = useMemo(
    () => bookings.find((bk) => bk.id === selectedBookingId) ?? null,
    [bookings, selectedBookingId]
  );

  const cancelTarget = useMemo(
    () => bookings.find((bk) => bk.id === cancelTargetId) ?? null,
    [bookings, cancelTargetId]
  );

  const rescheduleTarget = useMemo(
    () => bookings.find((bk) => bk.id === rescheduleTargetId) ?? null,
    [bookings, rescheduleTargetId]
  );

  const reviewTarget = useMemo(
    () => bookings.find((bk) => bk.id === reviewTargetId) ?? null,
    [bookings, reviewTargetId]
  );

  const handleReviewModalSubmit = (input: ReviewSubmissionInput) => {
    const ok = onSubmitReview(input);
    if (ok) {
      setActionToast({
        tone: 'success',
        message: `Thank you! Your ${input.rating}-star review for booking ${input.bookingId} has been saved.`,
      });
    } else {
      setActionToast({
        tone: 'error',
        message: 'Reviews can only be submitted for completed bookings.',
      });
    }
    setReviewTargetId(null);
  };

  const openCancelModal = (booking: BookingRecord) => {
    const timing = getBookingTimingInfo(booking, now);
    if (!timing.canModifyBeforeCutoff) {
      setActionToast({
        tone: 'error',
        message:
          timing.lockReason ??
          `Cancellation is closed within ${CANCELLATION_WINDOW_MINUTES} minutes of the start time.`,
      });
      return;
    }
    setSelectedReasonPreset(CANCELLATION_REASONS[0]);
    setCustomCancelNote('');
    setCancelTargetId(booking.id);
  };

  const openRescheduleModal = (booking: BookingRecord) => {
    const timing = getBookingTimingInfo(booking, now);
    if (!timing.canModifyBeforeCutoff) {
      setActionToast({
        tone: 'error',
        message:
          timing.lockReason ??
          `Rescheduling is closed within ${CANCELLATION_WINDOW_MINUTES} minutes of the start time.`,
      });
      return;
    }
    setRescheduleDate(booking.date >= todayIso ? booking.date : todayIso);
    setRescheduleSlot(booking.timeSlot);
    setRescheduleError(null);
    setRescheduleTargetId(booking.id);
  };

  const handleConfirmCancel = (e: FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;

    const finalReason =
      selectedReasonPreset === 'Other'
        ? customCancelNote.trim() || 'Cancelled by user'
        : customCancelNote.trim()
          ? `${selectedReasonPreset} — ${customCancelNote.trim()}`
          : selectedReasonPreset;

    const ok = onCancelBooking(cancelTarget.id, finalReason);
    if (ok) {
      setActionToast({
        tone: 'success',
        message: `Booking ${cancelTarget.id} (${cancelTarget.serviceTitle}) has been cancelled.`,
      });
      setCancelTargetId(null);
      setActiveTab('cancelled');
    } else {
      setActionToast({
        tone: 'error',
        message: `Unable to cancel ${cancelTarget.id}. Cancellations must be made at least ${CANCELLATION_WINDOW_MINUTES} minutes before the scheduled start time.`,
      });
      setCancelTargetId(null);
    }
  };

  const rescheduleWorker = useMemo(
    () =>
      rescheduleTarget
        ? workers.find((w) => w.id === rescheduleTarget.workerId) ?? null
        : null,
    [rescheduleTarget, workers]
  );

  const handleConfirmReschedule = (e: FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget) return;

    if (
      rescheduleDate === rescheduleTarget.date &&
      rescheduleSlot === rescheduleTarget.timeSlot
    ) {
      setRescheduleError(
        'Please select a different date or time slot from your current schedule.'
      );
      return;
    }

    if (rescheduleWorker) {
      const dateAvailability = getWorkerDateAvailability(
        rescheduleWorker,
        rescheduleDate
      );
      if (dateAvailability.isBlocked) {
        setRescheduleError(
          dateAvailability.reason ??
            `${rescheduleWorker.name} is unavailable on ${formatReadableDate(rescheduleDate)}.`
        );
        return;
      }
      if (!isSlotEnabledForWorker(rescheduleWorker, rescheduleSlot)) {
        setRescheduleError(
          `${rescheduleWorker.name} does not accept bookings in this time slot.`
        );
        return;
      }
    }

    const evaluation = evaluateRescheduleTargetSlot(
      rescheduleDate,
      rescheduleSlot,
      now
    );
    if (!evaluation.valid) {
      setRescheduleError(
        evaluation.reason ?? 'Please choose a valid future time slot.'
      );
      return;
    }

    const ok = onRescheduleBooking(
      rescheduleTarget.id,
      rescheduleDate,
      rescheduleSlot
    );
    if (ok) {
      setActionToast({
        tone: 'success',
        message: `Booking ${rescheduleTarget.id} rescheduled to ${formatReadableDate(rescheduleDate)} (${rescheduleSlot}).`,
      });
      setRescheduleTargetId(null);
    } else {
      setRescheduleError(
        `Rescheduling is closed within ${CANCELLATION_WINDOW_MINUTES} minutes of the current scheduled start time.`
      );
    }
  };

  const displayName = user.name || user.identifier;
  const activeTabMeta =
    BOOKING_TABS.find((t) => t.id === activeTab) ?? BOOKING_TABS[0];

  const renderPolicyBadge = (booking: BookingRecord) => {
    const timing = getBookingTimingInfo(booking, now);
    if (booking.status !== 'Requested' && booking.status !== 'Accepted') {
      return null;
    }

    if (timing.canModifyBeforeCutoff) {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full bg-emerald-500"
          />
          <span>Cancel / reschedule open (&gt;30m left)</span>
        </span>
      );
    }

    return (
      <span
        title={timing.lockReason ?? undefined}
        className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800"
      >
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full bg-amber-500"
        />
        <span>Locked (&lt;30m before start)</span>
      </span>
    );
  };

  const rescheduleSlotCheck = useMemo(() => {
    if (!rescheduleDate || !rescheduleSlot) return null;
    return evaluateRescheduleTargetSlot(rescheduleDate, rescheduleSlot, now);
  }, [now, rescheduleDate, rescheduleSlot]);

  return (
    <div className="min-h-dvh flex flex-col bg-slate-50/60 text-slate-900">
      {/* Sticky Top Header */}
      <AppHeader
        onBrandClick={onBack}
        navItems={
          onOpenHelpSupport
            ? [
                {
                  id: 'help',
                  label: 'Help & Support',
                  onClick: () => onOpenHelpSupport({ tab: 'contact' }),
                },
              ]
            : []
        }
        profile={{
          displayName,
          roleLabel: onOpenProfile
            ? 'Profile'
            : user.role === 'consumer'
              ? 'Resident'
              : 'Worker',
          onClick: onOpenProfile,
        }}
        backLabel="Back to Services"
        onBack={onBack}
        onLogout={onLogout}
      />

      <main className="flex-1 mx-auto w-full max-w-6xl xl:max-w-7xl px-3.5 xs:px-4 sm:px-6 lg:px-8 py-5 sm:py-9 lg:py-10 space-y-5 sm:space-y-6">
        {/* Page Heading + Summary */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3.5 sm:gap-4">
          <div>
            <p className="text-[11px] sm:text-xs font-medium text-slate-500">
              <button
                type="button"
                onClick={onBack}
                className="hover:text-blue-600 transition-colors cursor-pointer"
              >
                Home
              </button>{' '}
              /{' '}
              <span className="text-slate-900 font-semibold">
                {user.role === 'worker'
                  ? 'My Bookings & Job Requests'
                  : 'My Bookings'}
              </span>
            </p>
            <h1 className="mt-1.5 sm:mt-2 font-display text-xl xs:text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              {user.role === 'worker'
                ? 'My Bookings & Job Requests'
                : 'My Bookings'}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">
              View booking details, track active services, and cancel or
              reschedule at least{' '}
              <strong className="text-slate-900">
                {CANCELLATION_WINDOW_MINUTES} minutes
              </strong>{' '}
              before your scheduled start time.
            </p>
          </div>

          <div className="inline-flex items-center gap-2 rounded-xl border border-blue-200/80 bg-blue-50/70 px-3 py-2 sm:px-3.5 sm:py-2.5 text-[11px] sm:text-xs text-blue-900">
            <span
              aria-hidden="true"
              className="inline-flex h-4 w-4 sm:h-5 sm:w-5 shrink-0 items-center justify-center rounded-full bg-blue-600 text-[10px] sm:text-[11px] font-bold text-white"
            >
              i
            </span>
            <span>
              <strong>30-Minute Rule:</strong> Cancel or reschedule free at least{' '}
              {CANCELLATION_WINDOW_MINUTES} mins prior to start.
            </span>
          </div>
        </div>

        {/* Action Feedback Toast */}
        {actionToast && (
          <div
            role="status"
            className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm ${
              actionToast.tone === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-red-200 bg-red-50 text-red-900'
            }`}
          >
            <span className="font-medium">{actionToast.message}</span>
            <button
              type="button"
              onClick={() => setActionToast(null)}
              aria-label="Dismiss notification"
              className="shrink-0 rounded-md px-1.5 py-0.5 text-xs font-semibold hover:bg-black/5 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* 4 Category Tabs + Search */}
        <section
          aria-label="Booking Categories and Filter"
          className="rounded-xl sm:rounded-2xl border border-slate-200/90 bg-white p-3 sm:p-4 shadow-2xs space-y-3 sm:space-y-4"
        >
          <div
            role="tablist"
            aria-label="Booking Status Categories"
            className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3"
          >
            {BOOKING_TABS.map((tab) => {
              const count = categorizedBookings[tab.id].length;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center justify-between gap-2 rounded-lg sm:rounded-xl border px-2.5 py-2 sm:px-4 sm:py-3 lg:px-5 lg:py-3.5 text-left transition-all cursor-pointer ${
                    isActive
                      ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-600/15'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                  }`}
                >
                  <div className="min-w-0">
                    <div
                      className={`text-[11px] xs:text-xs sm:text-sm lg:text-[15px] font-bold truncate ${
                        isActive ? 'text-blue-700' : 'text-slate-900'
                      }`}
                    >
                      {tab.label}{' '}
                      <span className="hidden xs:inline">Bookings</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500 hidden sm:block">
                      {tab.id === 'upcoming' && 'Scheduled ahead'}
                      {tab.id === 'active' && 'Live / in progress'}
                      {tab.id === 'completed' && 'Finished jobs'}
                      {tab.id === 'cancelled' && 'Cancelled / declined'}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 inline-flex h-5 min-w-5 sm:h-6 sm:min-w-6 items-center justify-center rounded-full px-1.5 sm:px-2 text-[10px] sm:text-xs font-bold ${
                      isActive
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 pt-1 border-t border-slate-100">
            <p className="text-[11px] sm:text-xs text-slate-600">
              <strong className="text-slate-900">
                {activeTabMeta.label} Bookings:
              </strong>{' '}
              {activeTabMeta.description}
            </p>

            <div className="relative w-full sm:w-72 shrink-0">
              <label htmlFor="bookings-search" className="sr-only">
                Search bookings
              </label>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              >
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
              </span>
              <input
                id="bookings-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by ID, service, city, person..."
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-9 pr-8 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded px-1 text-xs text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  ✕
                </button>
              ) : null}
            </div>
          </div>
        </section>

        {/* Booking Cards Grid / List */}
        {visibleBookings.length > 0 ? (
          <section
            aria-label={`${activeTabMeta.label} Bookings List`}
            className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-5"
          >
            {visibleBookings.map((booking) => {
              const timing = getBookingTimingInfo(booking, now);
              const isUpcomingTab = activeTab === 'upcoming';
              const bookingReview = reviewsByBookingId[booking.id];
              const showConsumerModifyActions =
                user.role === 'consumer' &&
                (booking.status === 'Requested' ||
                  booking.status === 'Accepted');
              const showWorkerCancelAction =
                user.role === 'worker' && booking.status === 'Accepted';

              return (
                <article
                  key={booking.id}
                  className="flex flex-col justify-between rounded-xl sm:rounded-2xl border border-slate-200/90 bg-white p-3.5 sm:p-5 shadow-2xs hover:border-blue-200 hover:shadow-md transition-all"
                >
                  <div>
                    {/* Top Row: Category, ID, Status */}
                    <div className="flex items-start justify-between gap-2.5 sm:gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                          <span className="inline-flex items-center rounded-full bg-slate-100 px-2 sm:px-2.5 py-0.5 text-[10px] sm:text-[11px] font-semibold text-slate-700">
                            {booking.categoryName}
                          </span>
                          <span className="text-[11px] sm:text-xs font-mono text-slate-500">
                            {booking.id}
                          </span>
                          {booking.rescheduleCount &&
                          booking.rescheduleCount > 0 ? (
                            <span className="inline-flex items-center rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold text-indigo-700">
                              Rescheduled
                            </span>
                          ) : null}
                        </div>

                        <h2 className="mt-1.5 sm:mt-2 font-display text-base sm:text-lg font-bold text-slate-900">
                          <button
                            type="button"
                            onClick={() => setSelectedBookingId(booking.id)}
                            className="text-left hover:text-blue-700 transition-colors cursor-pointer"
                          >
                            {booking.serviceTitle}
                          </button>
                        </h2>
                      </div>

                      <div className="shrink-0 flex flex-col items-end gap-1">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2 sm:px-2.5 py-0.5 sm:py-1 text-[11px] sm:text-xs font-semibold ${STATUS_BADGE_STYLES[booking.status]}`}
                        >
                          {booking.status === 'In Progress' && (
                            <span
                              aria-hidden="true"
                              className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse"
                            />
                          )}
                          <span>{booking.status}</span>
                        </span>
                        {booking.jobStage &&
                          booking.status === 'In Progress' && (
                            <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                              {booking.jobStage}
                            </span>
                          )}
                      </div>
                    </div>

                    {/* Schedule & Timing Strip */}
                    <div className="mt-3 rounded-xl bg-slate-50/90 border border-slate-100 p-2.5 sm:p-3 text-[11px] sm:text-xs space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          {booking.formattedDate} · {booking.timeSlot}
                        </span>
                        <span className="font-medium text-blue-700">
                          {timing.countdownLabel}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600">
                        <span>
                          {user.role === 'worker'
                            ? `Customer: ${booking.customerName}`
                            : `Worker: ${booking.workerName}`}
                        </span>
                        <span>{booking.city}</span>
                      </div>
                    </div>

                    {/* Address & Policy Status */}
                    <p className="mt-2.5 sm:mt-3 text-[11px] sm:text-xs text-slate-600 line-clamp-2">
                      <strong className="text-slate-700">Location:</strong>{' '}
                      {booking.location}
                    </p>

                    {booking.status === 'Cancelled' &&
                    booking.cancellationReason ? (
                      <p className="mt-2 text-[11px] sm:text-xs text-rose-700 bg-rose-50/70 rounded-lg px-2.5 py-1.5">
                        <strong>Reason:</strong> {booking.cancellationReason}
                      </p>
                    ) : null}

                    {booking.status === 'Declined' &&
                    booking.rejectionReason ? (
                      <p className="mt-2 text-[11px] sm:text-xs text-rose-700 bg-rose-50/70 rounded-lg px-2.5 py-1.5">
                        <strong>Rejection Reason:</strong>{' '}
                        {booking.rejectionReason}
                      </p>
                    ) : null}

                    {booking.status === 'Completed' &&
                    typeof booking.earningsAmount === 'number' ? (
                      <div className="mt-2.5 flex items-center justify-between rounded-lg border border-emerald-200/80 bg-emerald-50/70 px-3 py-1.5 text-xs">
                        <span className="font-medium text-emerald-900">
                          {user.role === 'worker'
                            ? 'Amount Collected'
                            : 'Amount Paid'}
                        </span>
                        <span className="font-bold text-emerald-800">
                          {formatInr(booking.earningsAmount)}
                        </span>
                      </div>
                    ) : null}

                    {booking.status === 'Completed' && bookingReview ? (
                      <div className="mt-2.5 sm:mt-3 rounded-xl border border-amber-200/80 bg-amber-50/50 p-2.5 sm:p-3 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <StarRatingDisplay
                            rating={bookingReview.rating}
                            totalReviews={1}
                            size="xs"
                            showCount={false}
                          />
                          <span className="text-[10px] sm:text-[11px] font-semibold text-amber-800">
                            {user.role === 'consumer'
                              ? 'Your Review'
                              : 'Customer Feedback'}
                          </span>
                        </div>
                        <p className="text-[11px] sm:text-xs text-slate-700 line-clamp-2">
                          &ldquo;{bookingReview.comment}&rdquo;
                        </p>
                      </div>
                    ) : null}

                    {isUpcomingTab ? (
                      <div className="mt-2.5 sm:mt-3 flex flex-wrap items-center justify-between gap-2">
                        {renderPolicyBadge(booking)}
                      </div>
                    ) : null}
                  </div>

                  {/* Card Footer Actions */}
                  <div className="mt-3.5 sm:mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedBookingId(booking.id)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700 transition-colors cursor-pointer"
                    >
                      View Details
                    </button>

                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      {/* Consumer Cancel / Reschedule with 30-minute guard */}
                      {showConsumerModifyActions ? (
                        <>
                          <button
                            type="button"
                            disabled={!timing.canModifyBeforeCutoff}
                            title={
                              timing.lockReason ??
                              'Reschedule date or time slot'
                            }
                            onClick={() => openRescheduleModal(booking)}
                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                              timing.canModifyBeforeCutoff
                                ? 'border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 cursor-pointer'
                                : 'border border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                            }`}
                          >
                            Reschedule
                          </button>
                          <button
                            type="button"
                            disabled={!timing.canModifyBeforeCutoff}
                            title={
                              timing.lockReason ?? 'Cancel this booking'
                            }
                            onClick={() => openCancelModal(booking)}
                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                              timing.canModifyBeforeCutoff
                                ? 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer'
                                : 'border border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                            }`}
                          >
                            Cancel
                          </button>
                        </>
                      ) : null}

                      {/* Worker Actions */}
                      {user.role === 'worker' &&
                      booking.status === 'Requested' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateBookingStatus(booking.id, 'Accepted');
                              setActionToast({
                                tone: 'success',
                                message: `Booking ${booking.id} accepted.`,
                              });
                            }}
                            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            onClick={() => setRejectTarget(booking)}
                            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer"
                          >
                            Reject
                          </button>
                        </>
                      ) : null}

                      {user.role === 'worker' &&
                      booking.status === 'Accepted' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateBookingStatus(booking.id, 'In Progress');
                              setActiveTab('active');
                              setActionToast({
                                tone: 'success',
                                message: `Booking ${booking.id} marked In Progress.`,
                              });
                            }}
                            className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 transition-colors cursor-pointer"
                          >
                            Start Service
                          </button>
                          {showWorkerCancelAction ? (
                            <button
                              type="button"
                              disabled={!timing.canModifyBeforeCutoff}
                              title={
                                timing.lockReason ??
                                'Cancel booking at least 30 minutes before start'
                              }
                              onClick={() => openCancelModal(booking)}
                              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                                timing.canModifyBeforeCutoff
                                  ? 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer'
                                  : 'border border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                              }`}
                            >
                              Cancel
                            </button>
                          ) : null}
                        </>
                      ) : null}

                      {user.role === 'worker' &&
                      booking.status === 'In Progress' ? (
                        <button
                          type="button"
                          onClick={() => setCompleteTarget(booking)}
                          className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
                        >
                          Mark Completed
                        </button>
                      ) : null}

                      {user.role === 'consumer' &&
                      booking.status === 'Completed' ? (
                        <button
                          type="button"
                          onClick={() => setReviewTargetId(booking.id)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                            bookingReview
                              ? 'border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                              : 'bg-amber-500 text-white hover:bg-amber-600 shadow-2xs'
                          }`}
                        >
                          {bookingReview ? 'Edit Review' : '★ Rate & Review'}
                        </button>
                      ) : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        ) : (
          /* Empty State */
          <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <h2 className="font-display text-lg font-bold text-slate-900">
              {normalizedQuery
                ? `No ${activeTabMeta.label.toLowerCase()} bookings match "${searchQuery.trim()}"`
                : `No ${activeTabMeta.label.toLowerCase()} bookings`}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
              {normalizedQuery
                ? 'Try clearing your search filter or switching to another booking status tab.'
                : activeTab === 'upcoming'
                  ? user.role === 'worker'
                    ? 'Incoming job requests and accepted future visits will appear here.'
                    : 'Request a service from the home page to schedule your first booking.'
                  : activeTab === 'active'
                    ? 'Bookings appear here when a service is in progress or inside its active scheduled time slot.'
                    : activeTab === 'completed'
                      ? 'Finished bookings will be archived here for your records.'
                      : 'Cancelled or declined bookings will appear here.'}
            </p>
            <div className="mt-5 flex justify-center gap-3">
              {normalizedQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Clear Search
                </button>
              ) : null}
              {user.role === 'consumer' && (
                <button
                  type="button"
                  onClick={onBack}
                  className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
                >
                  Browse Services
                </button>
              )}
            </div>
          </section>
        )}
      </main>

      {/* Booking Details Modal */}
      {selectedBooking && (() => {
        const timing = getBookingTimingInfo(selectedBooking, now);
        const serviceInfo = serviceById[selectedBooking.serviceId];
        const workerProfile = workerById[selectedBooking.workerId];
        const customerSummary = findCustomerForBooking(
          selectedBooking,
          customers
        );
        const customerContact = getCustomerContactInfo(
          selectedBooking,
          customerSummary
        );
        const selectedBookingReview = reviewsByBookingId[selectedBooking.id];
        const canConsumerModify =
          user.role === 'consumer' &&
          (selectedBooking.status === 'Requested' ||
            selectedBooking.status === 'Accepted');
        const canWorkerCancel =
          user.role === 'worker' && selectedBooking.status === 'Accepted';

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs px-3.5 sm:px-4 py-4 sm:py-6"
            role="dialog"
            aria-modal="true"
            aria-labelledby="booking-details-title"
            onClick={() => setSelectedBookingId(null)}
          >
            <div
              className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl max-h-[90dvh] flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="shrink-0 flex items-start justify-between gap-4 border-b border-slate-200/80 bg-white px-4 sm:px-6 py-3.5 sm:py-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                      {selectedBooking.categoryName}
                    </span>
                    <span className="text-xs font-mono text-slate-500">
                      {selectedBooking.id}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE_STYLES[selectedBooking.status]}`}
                    >
                      {selectedBooking.status}
                    </span>
                  </div>
                  <h2
                    id="booking-details-title"
                    className="mt-1.5 font-display text-lg sm:text-xl font-extrabold text-slate-900"
                  >
                    {selectedBooking.serviceTitle}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedBookingId(null)}
                  aria-label="Close booking details"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {/* Modal Body */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-sm">
                {/* Schedule & 30-Minute Rule Card */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Schedule &amp; 30-Minute Modification Policy
                    </h3>
                    <span className="text-xs font-semibold text-blue-700">
                      {timing.countdownLabel}
                    </span>
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs sm:text-sm">
                    <div>
                      <dt className="text-slate-500">Date</dt>
                      <dd className="mt-0.5 font-semibold text-slate-900">
                        {selectedBooking.formattedDate}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Time Slot</dt>
                      <dd className="mt-0.5 font-semibold text-slate-900">
                        {selectedBooking.timeSlot}
                      </dd>
                    </div>
                  </dl>

                  {selectedBooking.previousSchedule ? (
                    <div className="rounded-lg border border-indigo-200/80 bg-indigo-50/70 px-3 py-2 text-xs text-indigo-900">
                      <strong>Rescheduled</strong>
                      {selectedBooking.rescheduledAt
                        ? ` on ${selectedBooking.rescheduledAt}`
                        : ''}
                      {' · '}Previous slot:{' '}
                      {selectedBooking.previousSchedule.formattedDate} (
                      {selectedBooking.previousSchedule.timeSlot})
                    </div>
                  ) : null}

                  {(selectedBooking.status === 'Requested' ||
                    selectedBooking.status === 'Accepted') && (
                    <div
                      className={`rounded-lg border px-3 py-2.5 text-xs ${
                        timing.canModifyBeforeCutoff
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                          : 'border-amber-200 bg-amber-50 text-amber-900'
                      }`}
                    >
                      {timing.canModifyBeforeCutoff ? (
                        <span>
                          <strong>Eligible to cancel or reschedule:</strong>{' '}
                          Free changes are open until{' '}
                          <strong>
                            {timing.cutoffTime
                              ? formatDateTimeLabel(timing.cutoffTime)
                              : '30 minutes before start'}
                          </strong>
                          .
                        </span>
                      ) : (
                        <span>
                          <strong>Modification locked:</strong>{' '}
                          {timing.lockReason}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Location & Instructions */}
                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Location &amp; Service Information
                    </h3>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(
                              `${selectedBooking.location}, ${selectedBooking.city}`
                            );
                            setCopiedAddress(true);
                            window.setTimeout(
                              () => setCopiedAddress(false),
                              2000
                            );
                          } catch {
                            // Ignore clipboard failure
                          }
                        }}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        {copiedAddress ? '✓ Copied' : 'Copy Address'}
                      </button>
                      <a
                        href={buildGoogleMapsSearchUrl(
                          selectedBooking.location,
                          selectedBooking.city
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 transition-colors"
                      >
                        Open in Google Maps ↗
                      </a>
                    </div>
                  </div>
                  <dl className="space-y-2.5 text-xs sm:text-sm">
                    <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                      <dt className="text-slate-500">City</dt>
                      <dd className="font-semibold text-slate-900">
                        {selectedBooking.city}
                      </dd>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                      <dt className="text-slate-500 shrink-0">
                        Service Address
                      </dt>
                      <dd className="sm:text-right font-medium text-slate-900 max-w-md">
                        {selectedBooking.location}
                      </dd>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
                      <dt className="text-slate-500 shrink-0">
                        Special Instructions
                      </dt>
                      <dd className="sm:text-right text-slate-700 max-w-md">
                        {selectedBooking.specialInstructions || 'None provided'}
                      </dd>
                    </div>
                  </dl>

                  {serviceInfo?.includes && serviceInfo.includes.length > 0 ? (
                    <div className="pt-2 border-t border-slate-100">
                      <div className="text-xs font-semibold text-slate-700 mb-1.5">
                        What&apos;s Included
                      </div>
                      <ul className="space-y-1">
                        {serviceInfo.includes.map((point) => (
                          <li
                            key={point}
                            className="flex items-start gap-2 text-xs text-slate-600"
                          >
                            <span
                              aria-hidden="true"
                              className="text-emerald-600 font-bold"
                            >
                              ✓
                            </span>
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>

                {/* Participants & Timeline */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Participants
                    </h3>
                    <div className="text-xs sm:text-sm">
                      <div className="text-slate-500">Assigned Worker</div>
                      <div className="font-semibold text-slate-900">
                        {selectedBooking.workerName}
                      </div>
                      {workerProfile?.serviceDetails ? (
                        <div className="text-xs text-slate-500 mt-0.5">
                          {workerProfile.serviceDetails}
                        </div>
                      ) : null}
                      {workerProfile ? (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setProfileModalWorker(workerProfile)}
                            className="rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 transition-colors cursor-pointer"
                          >
                            View Worker Profile
                          </button>
                          {workerProfile.phone && (
                            <a
                              href={`tel:+91${workerProfile.phone}`}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-blue-200 hover:text-blue-700 transition-colors"
                            >
                              Call +91 {workerProfile.phone}
                            </a>
                          )}
                        </div>
                      ) : null}
                    </div>
                    <div className="pt-2 border-t border-slate-100 text-xs sm:text-sm space-y-1">
                      <div className="text-slate-500">Customer</div>
                      <div className="font-semibold text-slate-900">
                        {customerContact.name}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {customerContact.id}
                      </div>
                      {customerContact.phone ? (
                        <div className="text-xs text-slate-600">
                          Phone:{' '}
                          <a
                            href={`tel:+91${customerContact.phone}`}
                            className="font-semibold text-emerald-700 hover:underline"
                          >
                            +91 {customerContact.phone}
                          </a>
                        </div>
                      ) : null}
                      {customerContact.email ? (
                        <div className="text-xs text-slate-600 truncate">
                          Email:{' '}
                          <a
                            href={`mailto:${customerContact.email}`}
                            className="font-semibold text-blue-700 hover:underline"
                          >
                            {customerContact.email}
                          </a>
                        </div>
                      ) : (
                        <div className="text-xs text-slate-500">
                          {selectedBooking.customerIdentifier}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Booking Activity
                      </h3>
                      {selectedBooking.jobStage ? (
                        <span className="rounded-full bg-blue-50 border border-blue-200 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                          Stage: {selectedBooking.jobStage}
                        </span>
                      ) : null}
                    </div>
                    <ul className="space-y-2 text-xs text-slate-600">
                      <li>
                        <strong className="text-slate-800">Requested:</strong>{' '}
                        {selectedBooking.createdAt}
                      </li>
                      {selectedBooking.acceptedAt ? (
                        <li className="text-emerald-700">
                          <strong>Accepted:</strong> {selectedBooking.acceptedAt}
                          {selectedBooking.workerResponseNote
                            ? ` — "${selectedBooking.workerResponseNote}"`
                            : ''}
                        </li>
                      ) : null}
                      {selectedBooking.startedAt ? (
                        <li className="text-blue-700">
                          <strong>Service Started:</strong>{' '}
                          {selectedBooking.startedAt}
                        </li>
                      ) : null}
                      {selectedBooking.rescheduledAt ? (
                        <li>
                          <strong className="text-slate-800">
                            Rescheduled:
                          </strong>{' '}
                          {selectedBooking.rescheduledAt}
                          {selectedBooking.rescheduleCount
                            ? ` (${selectedBooking.rescheduleCount}x)`
                            : ''}
                        </li>
                      ) : null}
                      {selectedBooking.status === 'Declined' ? (
                        <li className="text-rose-700">
                          <strong>Rejected:</strong>{' '}
                          {selectedBooking.rejectedAt ?? 'Recorded'}
                          {selectedBooking.rejectionReason
                            ? ` — ${selectedBooking.rejectionReason}`
                            : ''}
                        </li>
                      ) : null}
                      {selectedBooking.status === 'Cancelled' ? (
                        <li className="text-rose-700">
                          <strong>Cancelled:</strong>{' '}
                          {selectedBooking.cancelledAt ?? 'Recorded'}
                          {selectedBooking.cancelledBy
                            ? ` by ${selectedBooking.cancelledBy}`
                            : ''}
                          {selectedBooking.cancellationReason
                            ? ` — ${selectedBooking.cancellationReason}`
                            : ''}
                        </li>
                      ) : null}
                      {selectedBooking.completionNote ? (
                        <li className="text-teal-800">
                          <strong>Completion Note:</strong>{' '}
                          {selectedBooking.completionNote}
                        </li>
                      ) : null}
                      {selectedBooking.status === 'Completed' ? (
                        <li className="text-emerald-800">
                          <strong>
                            {user.role === 'worker'
                              ? 'Amount Collected:'
                              : 'Amount Paid:'}
                          </strong>{' '}
                          {typeof selectedBooking.earningsAmount === 'number'
                            ? formatInr(selectedBooking.earningsAmount)
                            : 'Pending worker entry'}
                        </li>
                      ) : null}
                      <li>
                        <strong className="text-slate-800">
                          Current Status:
                        </strong>{' '}
                        {selectedBooking.status === 'Declined'
                          ? 'Rejected'
                          : selectedBooking.status}
                      </li>
                    </ul>

                    {selectedBooking.statusUpdates &&
                    selectedBooking.statusUpdates.length > 0 ? (
                      <div className="pt-2 border-t border-slate-100 space-y-1.5">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Status Timeline
                        </div>
                        <ul className="space-y-1.5 max-h-28 overflow-y-auto pr-1 text-[11px]">
                          {[...selectedBooking.statusUpdates]
                            .reverse()
                            .map((upd) => (
                              <li
                                key={upd.id}
                                className="rounded-lg bg-slate-50 border border-slate-100 px-2.5 py-1.5"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-slate-800">
                                    {upd.stage ?? upd.status}
                                  </span>
                                  <span className="text-[10px] text-slate-400">
                                    {upd.updatedAt}
                                  </span>
                                </div>
                                {upd.note ? (
                                  <p className="text-slate-600 mt-0.5">
                                    {upd.note}
                                  </p>
                                ) : null}
                              </li>
                            ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Service Feedback & Rating */}
                {selectedBooking.status === 'Completed' ? (
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Rating &amp; Service Feedback
                    </h3>
                    {selectedBookingReview ? (
                      <FeedbackCard
                        review={selectedBookingReview}
                        canEdit={user.role === 'consumer'}
                        canReply={
                          user.role === 'worker' &&
                          selectedBookingReview.workerId === user.id
                        }
                        onEdit={() => setReviewTargetId(selectedBooking.id)}
                        onReplySubmit={(reviewId, replyText) => {
                          const ok = onReplyToReview(reviewId, replyText);
                          if (ok) {
                            setActionToast({
                              tone: 'success',
                              message:
                                'Your response to customer feedback has been saved.',
                            });
                          }
                        }}
                        compact
                      />
                    ) : (
                      <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="text-xs text-slate-700">
                          {user.role === 'consumer' ? (
                            <>
                              <strong className="text-slate-900">
                                Share your feedback:
                              </strong>{' '}
                              Rate {selectedBooking.workerName} and write a review
                              for this completed service.
                            </>
                          ) : (
                            <span>
                              The customer has not submitted feedback for this
                              completed visit yet.
                            </span>
                          )}
                        </div>
                        {user.role === 'consumer' ? (
                          <button
                            type="button"
                            onClick={() => setReviewTargetId(selectedBooking.id)}
                            className="shrink-0 rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-600 transition-colors cursor-pointer"
                          >
                            ★ Rate &amp; Review Worker
                          </button>
                        ) : null}
                      </div>
                    )}
                  </div>
                ) : null}
              </div>

              {/* Modal Footer Actions */}
              <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 border-t border-slate-200/80 bg-slate-50/95 px-4 sm:px-6 py-3.5 sm:py-4">
                <div className="flex flex-wrap items-center gap-2">
                  {canConsumerModify ? (
                    <>
                      <button
                        type="button"
                        disabled={!timing.canModifyBeforeCutoff}
                        title={
                          timing.lockReason ?? 'Reschedule date or time slot'
                        }
                        onClick={() => openRescheduleModal(selectedBooking)}
                        className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-colors ${
                          timing.canModifyBeforeCutoff
                            ? 'bg-blue-600 text-white hover:bg-blue-700 cursor-pointer'
                            : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        Reschedule Booking
                      </button>
                      <button
                        type="button"
                        disabled={!timing.canModifyBeforeCutoff}
                        title={timing.lockReason ?? 'Cancel booking'}
                        onClick={() => openCancelModal(selectedBooking)}
                        className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-colors ${
                          timing.canModifyBeforeCutoff
                            ? 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer'
                            : 'border border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        Cancel Booking
                      </button>
                    </>
                  ) : null}

                  {user.role === 'worker' &&
                  selectedBooking.status === 'Requested' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateBookingStatus(selectedBooking.id, 'Accepted');
                          setActionToast({
                            tone: 'success',
                            message: `Booking ${selectedBooking.id} accepted.`,
                          });
                        }}
                        className="rounded-xl bg-emerald-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        Accept Request
                      </button>
                      <button
                        type="button"
                        onClick={() => setRejectTarget(selectedBooking)}
                        className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs sm:text-sm font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                      >
                        Reject Request
                      </button>
                    </>
                  ) : null}

                  {user.role === 'worker' &&
                  selectedBooking.status === 'Accepted' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateBookingStatus(
                            selectedBooking.id,
                            'In Progress'
                          );
                          setActiveTab('active');
                          setActionToast({
                            tone: 'success',
                            message: `Booking ${selectedBooking.id} marked In Progress.`,
                          });
                        }}
                        className="rounded-xl bg-amber-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-amber-700 cursor-pointer"
                      >
                        Start Service
                      </button>
                      <button
                        type="button"
                        onClick={() => setCompleteTarget(selectedBooking)}
                        className="rounded-xl bg-blue-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
                      >
                        Mark Completed
                      </button>
                      {canWorkerCancel ? (
                        <button
                          type="button"
                          disabled={!timing.canModifyBeforeCutoff}
                          title={
                            timing.lockReason ??
                            'Cancel booking at least 30 minutes before start'
                          }
                          onClick={() => openCancelModal(selectedBooking)}
                          className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-colors ${
                            timing.canModifyBeforeCutoff
                              ? 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer'
                              : 'border border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          Cancel
                        </button>
                      ) : null}
                    </>
                  ) : null}

                  {user.role === 'worker' &&
                  selectedBooking.status === 'In Progress' ? (
                    <button
                      type="button"
                      onClick={() => setCompleteTarget(selectedBooking)}
                      className="rounded-xl bg-blue-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
                    >
                      Mark Completed
                    </button>
                  ) : null}

                  {user.role === 'consumer' &&
                  selectedBooking.status === 'Completed' ? (
                    <button
                      type="button"
                      onClick={() => setReviewTargetId(selectedBooking.id)}
                      className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                        selectedBookingReview
                          ? 'border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                          : 'bg-amber-500 text-white hover:bg-amber-600'
                      }`}
                    >
                      {selectedBookingReview
                        ? 'Edit Review'
                        : '★ Rate & Review Worker'}
                    </button>
                  ) : null}
                  {onOpenHelpSupport ? (
                    <>
                      {user.role !== 'worker' ||
                      selectedBooking.status === 'Completed' ? (
                        <button
                          type="button"
                          onClick={() => {
                            const targetId = selectedBooking.id;
                            setSelectedBookingId(null);
                            onOpenHelpSupport({
                              tab: 'complaint',
                              bookingId: targetId,
                            });
                          }}
                          className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-xs sm:text-sm font-semibold text-amber-800 hover:bg-amber-100 transition-colors cursor-pointer"
                        >
                          Raise Complaint
                        </button>
                      ) : null}
                      {user.role === 'consumer' &&
                      selectedBooking.status === 'Completed' ? (
                        <button
                          type="button"
                          onClick={() => {
                            const targetBookingId = selectedBooking.id;
                            const targetWorkerId = selectedBooking.workerId;
                            setSelectedBookingId(null);
                            onOpenHelpSupport({
                              tab: 'report_worker',
                              bookingId: targetBookingId,
                              workerId: targetWorkerId,
                            });
                          }}
                          className="rounded-xl border border-rose-200 bg-rose-50/70 px-3.5 py-2 text-xs sm:text-sm font-semibold text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer"
                        >
                          Report Worker
                        </button>
                      ) : null}
                    </>
                  ) : null}
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedBookingId(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Cancel Booking Modal */}
      {cancelTarget && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/55 backdrop-blur-xs px-3.5 sm:px-4 py-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-booking-title"
          onClick={() => setCancelTargetId(null)}
        >
          <form
            onSubmit={handleConfirmCancel}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="inline-flex items-center rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                  Booking {cancelTarget.id}
                </span>
                <h2
                  id="cancel-booking-title"
                  className="mt-1.5 font-display text-lg font-bold text-slate-900"
                >
                  Cancel Booking?
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCancelTargetId(null)}
                aria-label="Close"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-xs text-slate-700 space-y-1">
              <div className="font-semibold text-slate-900">
                {cancelTarget.serviceTitle}
              </div>
              <div>
                {cancelTarget.formattedDate} · {cancelTarget.timeSlot}
              </div>
              <div>
                {user.role === 'worker'
                  ? `Customer: ${cancelTarget.customerName}`
                  : `Worker: ${cancelTarget.workerName}`}
              </div>
            </div>

            <div>
              <label
                htmlFor="cancel-reason-select"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5"
              >
                Reason for cancellation
              </label>
              <select
                id="cancel-reason-select"
                value={selectedReasonPreset}
                onChange={(e) => setSelectedReasonPreset(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              >
                {CANCELLATION_REASONS.map((reason) => (
                  <option key={reason} value={reason}>
                    {reason}
                  </option>
                ))}
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="cancel-custom-note"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5"
              >
                Additional note (optional)
              </label>
              <textarea
                id="cancel-custom-note"
                rows={2}
                maxLength={200}
                value={customCancelNote}
                onChange={(e) => setCustomCancelNote(e.target.value)}
                placeholder="Share a brief note..."
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setCancelTargetId(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Keep Booking
              </button>
              <button
                type="submit"
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 transition-colors cursor-pointer"
              >
                Confirm Cancellation
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reschedule Booking Modal */}
      {rescheduleTarget && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/55 backdrop-blur-xs px-3.5 sm:px-4 py-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reschedule-booking-title"
          onClick={() => setRescheduleTargetId(null)}
        >
          <form
            onSubmit={handleConfirmReschedule}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl max-h-[90dvh] overflow-y-auto space-y-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                  Booking {rescheduleTarget.id}
                </span>
                <h2
                  id="reschedule-booking-title"
                  className="mt-1.5 font-display text-lg font-bold text-slate-900"
                >
                  Reschedule Booking
                </h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  Current: {rescheduleTarget.formattedDate} ·{' '}
                  {rescheduleTarget.timeSlot}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRescheduleTargetId(null)}
                aria-label="Close"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* New Date */}
            <div className="space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                1. Choose New Date
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {quickDates.map((item) => {
                  const isSelected = rescheduleDate === item.iso;
                  return (
                    <button
                      key={item.iso}
                      type="button"
                      onClick={() => {
                        setRescheduleDate(item.iso);
                        setRescheduleError(null);
                      }}
                      className={`rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-600/15'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div
                        className={`text-xs font-semibold ${
                          isSelected ? 'text-blue-700' : 'text-slate-900'
                        }`}
                      >
                        {item.title}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {item.subtitle}
                      </div>
                    </button>
                  );
                })}
              </div>

              <input
                type="date"
                min={todayIso}
                value={rescheduleDate}
                onChange={(e) => {
                  setRescheduleDate(e.target.value);
                  setRescheduleError(null);
                }}
                aria-label="Choose custom reschedule date"
                className="w-full sm:w-56 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
              {rescheduleWorker &&
                getWorkerDateAvailability(rescheduleWorker, rescheduleDate)
                  .isBlocked && (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                    {
                      getWorkerDateAvailability(
                        rescheduleWorker,
                        rescheduleDate
                      ).reason
                    }
                  </p>
                )}
            </div>

            {/* New Time Slot */}
            <div className="space-y-2.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                2. Choose New Time Slot
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {TIME_SLOT_OPTIONS.map((slot) => {
                  const isSelected = rescheduleSlot === slot.label;
                  const evalResult = evaluateRescheduleTargetSlot(
                    rescheduleDate,
                    slot.label,
                    now
                  );
                  const isPastSlot = !evalResult.valid;
                  const isOutsideWorkerHours = rescheduleWorker
                    ? !isSlotEnabledForWorker(rescheduleWorker, slot.id)
                    : false;
                  const isDisabled = isPastSlot || isOutsideWorkerHours;

                  return (
                    <button
                      key={slot.id}
                      type="button"
                      disabled={isDisabled}
                      aria-disabled={isDisabled}
                      onClick={() => {
                        if (isDisabled) return;
                        setRescheduleSlot(slot.label);
                        setRescheduleError(null);
                      }}
                      title={
                        isPastSlot
                          ? 'This time slot has already passed'
                          : isOutsideWorkerHours
                            ? 'Outside worker hours'
                            : undefined
                      }
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                        isPastSlot
                          ? 'border-slate-200/80 bg-slate-100/85 text-slate-400 opacity-75 cursor-not-allowed select-none'
                          : isDisabled
                            ? 'border-slate-200 bg-slate-100 text-slate-400 opacity-75 cursor-not-allowed select-none'
                            : isSelected
                              ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-600/15 cursor-pointer'
                              : 'border-slate-200 bg-white hover:border-slate-300 cursor-pointer'
                      }`}
                    >
                      <div
                        style={
                          isPastSlot ? { filter: 'blur(2px)' } : undefined
                        }
                        className={
                          isPastSlot
                            ? 'blur-[2px] opacity-60 select-none pointer-events-none'
                            : undefined
                        }
                      >
                        <div
                          className={`text-xs sm:text-sm font-semibold ${
                            isPastSlot
                              ? 'text-slate-400 line-through decoration-slate-400/70'
                              : isDisabled
                                ? 'text-slate-400'
                                : isSelected
                                  ? 'text-blue-700'
                                  : 'text-slate-900'
                          }`}
                        >
                          {slot.label}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {isPastSlot
                            ? slot.period
                            : isOutsideWorkerHours
                              ? 'Outside worker hours'
                              : slot.period}
                        </div>
                      </div>
                      {isPastSlot ? (
                        <span className="shrink-0 rounded-full bg-slate-200/90 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          Past
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>

            {rescheduleSlotCheck?.valid &&
            rescheduleSlotCheck.withinCutoffWindow ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                <strong>Heads up:</strong> This selected slot starts within{' '}
                {CANCELLATION_WINDOW_MINUTES} minutes. Once rescheduled, you will not
                be able to cancel or reschedule it again.
              </div>
            ) : null}

            {rescheduleError ? (
              <p
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700"
              >
                {rescheduleError}
              </p>
            ) : null}

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setRescheduleTargetId(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
              >
                Confirm New Schedule
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Write / Edit Review Modal */}
      {reviewTarget ? (
        <WriteReviewModal
          booking={reviewTarget}
          existingReview={reviewsByBookingId[reviewTarget.id] ?? null}
          onClose={() => setReviewTargetId(null)}
          onSubmit={handleReviewModalSubmit}
        />
      ) : null}

      {profileModalWorker ? (
        <WorkerProfileModal
          worker={profileModalWorker}
          bookings={bookings}
          reviews={reviews}
          onClose={() => setProfileModalWorker(null)}
        />
      ) : null}

      {rejectTarget ? (
        <RejectBookingModal
          booking={rejectTarget}
          onClose={() => setRejectTarget(null)}
          onConfirmReject={(bookingId, reason) => {
            onUpdateBookingStatus(bookingId, 'Declined', undefined, {
              rejectionReason: reason,
            });
            setRejectTarget(null);
            setSelectedBookingId(null);
            setActiveTab('cancelled');
            setActionToast({
              tone: 'success',
              message: `Booking ${bookingId} rejected. Reason recorded.`,
            });
          }}
        />
      ) : null}

      {completeTarget ? (
        <CompleteJobModal
          key={completeTarget.id}
          booking={completeTarget}
          onClose={() => setCompleteTarget(null)}
          onConfirmComplete={(payload) => {
            onUpdateBookingStatus(
              payload.bookingId,
              'Completed',
              payload.earningsAmount,
              {
                jobStage: 'Completed',
                completionNote: payload.completionNote,
              }
            );
            setCompleteTarget(null);
            setSelectedBookingId(null);
            setActiveTab('completed');
            setActionToast({
              tone: 'success',
              message: `Booking ${payload.bookingId} marked Completed.`,
            });
          }}
        />
      ) : null}
    </div>
  );
}
