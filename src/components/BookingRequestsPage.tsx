import { useEffect, useMemo, useState } from 'react';
import { getBookingTimingInfo } from '../utils/bookingSchedule';
import {
  findCustomerForBooking,
  type BookingRecord,
  type BookingStatus,
  type CustomerSummary,
  type ReviewRecord,
  type WorkerProfile,
} from '../utils/networkStore';
import { AppHeader } from './AppHeader';
import type { AuthenticatedUser } from './AuthPage';
import {
  BookingRequestInspectorModal,
  buildGoogleMapsSearchUrl,
  findScheduleConflicts,
  getCustomerContactInfo,
  type BookingInspectorTab,
} from './BookingRequestInspectorModal';
import { RejectBookingModal } from './RejectBookingModal';

type RequestFilterTab = 'new' | 'accepted' | 'rejected' | 'all';
type RequestSortMode = 'schedule' | 'newest' | 'customer';

const TAB_CONFIG: {
  id: RequestFilterTab;
  label: string;
  description: string;
}[] = [
  {
    id: 'new',
    label: 'New Requests',
    description: 'Incoming customer booking requests awaiting your decision.',
  },
  {
    id: 'accepted',
    label: 'Accepted',
    description: 'Bookings you have accepted and confirmed for service.',
  },
  {
    id: 'rejected',
    label: 'Rejected',
    description: 'Requests you declined with recorded reasons.',
  },
  {
    id: 'all',
    label: 'All Requests',
    description: 'Complete history of all booking requests sent to you.',
  },
];

const STATUS_BADGE_STYLES: Record<BookingStatus, string> = {
  Requested: 'bg-amber-50 text-amber-800 border-amber-200/80',
  Accepted: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  'In Progress': 'bg-blue-50 text-blue-700 border-blue-200/80',
  Completed: 'bg-teal-50 text-teal-700 border-teal-200/80',
  Cancelled: 'bg-rose-50 text-rose-700 border-rose-200/80',
  Declined: 'bg-red-50 text-red-700 border-red-200/80',
};

interface BookingRequestsPageProps {
  user: AuthenticatedUser;
  workerProfile: WorkerProfile;
  bookings: BookingRecord[];
  customers: CustomerSummary[];
  reviews: ReviewRecord[];
  initialTab?: RequestFilterTab;
  onBack: () => void;
  onOpenActiveJobs?: () => void;
  onOpenMySchedule?: () => void;
  onOpenAllJobs: () => void;
  onOpenReviews: () => void;
  onOpenHelpSupport: (bookingId?: string) => void;
  onOpenProfile?: () => void;
  onLogout: () => void;
  onUpdateBookingStatus: (
    bookingId: string,
    status: BookingStatus,
    earningsAmount?: number,
    options?: { note?: string; rejectionReason?: string }
  ) => void;
}

export function BookingRequestsPage({
  user,
  workerProfile,
  bookings,
  customers,
  reviews,
  initialTab = 'new',
  onBack,
  onOpenActiveJobs,
  onOpenMySchedule,
  onOpenAllJobs,
  onOpenReviews,
  onOpenHelpSupport,
  onOpenProfile,
  onLogout,
  onUpdateBookingStatus,
}: BookingRequestsPageProps) {
  const [activeTab, setActiveTab] = useState<RequestFilterTab>(initialTab);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortMode, setSortMode] = useState<RequestSortMode>('schedule');
  const [inspectorState, setInspectorState] = useState<{
    bookingId: string;
    tab: BookingInspectorTab;
  } | null>(null);
  const [rejectTarget, setRejectTarget] = useState<BookingRecord | null>(null);
  const [actionToast, setActionToast] = useState<{
    tone: 'success' | 'info';
    message: string;
  } | null>(null);

  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const workerBookings = useMemo(
    () => bookings.filter((bk) => bk.workerId === user.id),
    [bookings, user.id]
  );

  const grouped = useMemo(() => {
    const newList = workerBookings.filter((bk) => bk.status === 'Requested');
    const acceptedList = workerBookings.filter(
      (bk) => bk.status === 'Accepted'
    );
    const rejectedList = workerBookings.filter(
      (bk) => bk.status === 'Declined'
    );
    return {
      new: newList,
      accepted: acceptedList,
      rejected: rejectedList,
      all: workerBookings,
    };
  }, [workerBookings]);

  const visibleRequests = useMemo(() => {
    const base = [...grouped[activeTab]];
    const query = searchQuery.trim().toLowerCase();

    const filtered = query
      ? base.filter((bk) => {
          const customer = findCustomerForBooking(bk, customers);
          const contact = getCustomerContactInfo(bk, customer);
          return [
            bk.id,
            bk.serviceTitle,
            bk.categoryName,
            bk.customerName,
            bk.city,
            bk.location,
            contact.phone,
            contact.email,
            contact.id,
          ].some((field) => field.toLowerCase().includes(query));
        })
      : base;

    filtered.sort((a, b) => {
      if (sortMode === 'customer') {
        return a.customerName.localeCompare(b.customerName);
      }
      if (sortMode === 'newest') {
        return b.id.localeCompare(a.id);
      }
      const startA =
        getBookingTimingInfo(a, now).start?.getTime() ??
        Number.MAX_SAFE_INTEGER;
      const startB =
        getBookingTimingInfo(b, now).start?.getTime() ??
        Number.MAX_SAFE_INTEGER;
      return startA - startB;
    });

    return filtered;
  }, [activeTab, customers, grouped, now, searchQuery, sortMode]);

  const inspectedBooking = useMemo(
    () =>
      inspectorState
        ? workerBookings.find((bk) => bk.id === inspectorState.bookingId) ??
          null
        : null,
    [inspectorState, workerBookings]
  );

  const handleAcceptRequest = (booking: BookingRecord, note?: string) => {
    onUpdateBookingStatus(booking.id, 'Accepted', undefined, { note });
    setInspectorState(null);
    setActionToast({
      tone: 'success',
      message: `Booking ${booking.id} (${booking.serviceTitle}) accepted for ${booking.formattedDate} · ${booking.timeSlot}.`,
    });
  };

  const handleConfirmReject = (bookingId: string, reason: string) => {
    onUpdateBookingStatus(bookingId, 'Declined', undefined, {
      rejectionReason: reason,
    });
    setRejectTarget(null);
    setInspectorState(null);
    setActionToast({
      tone: 'info',
      message: `Booking ${bookingId} rejected. Reason recorded for the customer.`,
    });
  };

  const activeTabMeta =
    TAB_CONFIG.find((t) => t.id === activeTab) ?? TAB_CONFIG[0];

  return (
    <div className="min-h-dvh flex flex-col bg-slate-50 text-slate-900">
      {/* Dark Worker Header */}
      <section className="relative bg-slate-900 text-white pb-7 sm:pb-9">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_75%_at_20%_15%,rgba(37,99,235,0.28),rgba(15,23,42,0.96)_68%,#0f172a_100%)]" />
        </div>

        <AppHeader
          variant="dark"
          backLabel="Back to Dashboard"
          onBack={onBack}
          navItems={[
            ...(onOpenActiveJobs
              ? [
                  {
                    id: 'active-jobs',
                    label: 'Active Jobs',
                    onClick: onOpenActiveJobs,
                  },
                ]
              : []),
            ...(onOpenMySchedule
              ? [
                  {
                    id: 'my-schedule',
                    label: 'My Schedule',
                    onClick: onOpenMySchedule,
                  },
                ]
              : []),
            {
              id: 'all-jobs',
              label: 'All Jobs',
              badgeCount: workerBookings.length,
              badgeTone: 'blue',
              onClick: onOpenAllJobs,
            },
            {
              id: 'my-reviews',
              label: 'My Reviews',
              onClick: onOpenReviews,
            },
            {
              id: 'help',
              label: 'Help & Support',
              onClick: () => onOpenHelpSupport(),
            },
          ]}
          profile={
            onOpenProfile
              ? {
                  displayName: workerProfile.name || user.identifier,
                  roleLabel: 'Worker',
                  onClick: onOpenProfile,
                }
              : undefined
          }
          onLogout={onLogout}
          logoutVariant="translucent"
        />

        <div className="relative z-10 mx-auto max-w-6xl xl:max-w-7xl px-3.5 xs:px-4 sm:px-6 lg:px-8 pt-4 sm:pt-5">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 border border-amber-400/30 px-2.5 py-0.5 text-amber-200">
                  Booking Requests Center
                </span>
                <span className="text-white/70">· {workerProfile.city}</span>
              </div>
              <h1 className="mt-2 font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                Booking Requests
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-slate-300 max-w-2xl">
                Review new incoming requests, inspect customer contact details and
                service locations, and accept or reject bookings.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 shrink-0">
              <div className="rounded-xl border border-amber-400/30 bg-amber-500/15 px-3.5 py-2 text-center">
                <div className="font-display text-lg sm:text-xl font-extrabold text-amber-200">
                  {grouped.new.length}
                </div>
                <div className="text-[11px] font-medium text-amber-100/80">
                  New
                </div>
              </div>
              <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-3.5 py-2 text-center">
                <div className="font-display text-lg sm:text-xl font-extrabold text-emerald-200">
                  {grouped.accepted.length}
                </div>
                <div className="text-[11px] font-medium text-emerald-100/80">
                  Accepted
                </div>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-center">
                <div className="font-display text-lg sm:text-xl font-extrabold text-white">
                  {grouped.rejected.length}
                </div>
                <div className="text-[11px] font-medium text-slate-300">
                  Rejected
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-6xl xl:max-w-7xl px-3.5 xs:px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
        {actionToast && (
          <div
            role="status"
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs sm:text-sm font-medium ${
              actionToast.tone === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-slate-200 bg-white text-slate-800'
            }`}
          >
            <span>{actionToast.message}</span>
            <button
              type="button"
              onClick={() => setActionToast(null)}
              aria-label="Dismiss message"
              className="rounded px-1.5 py-0.5 text-xs hover:bg-black/5 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* Filter Tabs + Search & Sort */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-3.5 sm:p-4 shadow-2xs space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Booking request categories"
              className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0"
            >
              {TAB_CONFIG.map((tab) => {
                const count = grouped[tab.id].length;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveTab(tab.id)}
                    className={`shrink-0 inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                      isActive
                        ? 'bg-slate-900 text-white shadow-2xs'
                        : 'border border-slate-200 bg-slate-50/80 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : tab.id === 'new' && count > 0
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-200/80 text-slate-700'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col xs:flex-row items-stretch xs:items-center gap-2">
              <div className="relative flex-1 sm:w-64">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search customer, service, location..."
                  aria-label="Search booking requests"
                  className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 pr-8 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    ✕
                  </button>
                ) : null}
              </div>

              <select
                aria-label="Sort booking requests"
                value={sortMode}
                onChange={(e) =>
                  setSortMode(e.target.value as RequestSortMode)
                }
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs sm:text-sm font-medium text-slate-700 focus:border-blue-600 focus:outline-none cursor-pointer"
              >
                <option value="schedule">Sort: Soonest Schedule</option>
                <option value="newest">Sort: Newest Received</option>
                <option value="customer">Sort: Customer Name</option>
              </select>
            </div>
          </div>

          <p className="text-xs text-slate-500">{activeTabMeta.description}</p>
        </section>

        {/* Requests Grid */}
        {visibleRequests.length > 0 ? (
          <section
            aria-label={activeTabMeta.label}
            className="grid grid-cols-1 lg:grid-cols-2 gap-4"
          >
            {visibleRequests.map((req) => {
              const timing = getBookingTimingInfo(req, now);
              const customer = findCustomerForBooking(req, customers);
              const contact = getCustomerContactInfo(req, customer);
              const conflicts = findScheduleConflicts(req, workerBookings);
              const isNew = req.status === 'Requested';
              const priorCount = workerBookings.filter(
                (other) =>
                  other.id !== req.id &&
                  ((req.customerId && other.customerId === req.customerId) ||
                    other.customerIdentifier.trim().toLowerCase() ===
                      req.customerIdentifier.trim().toLowerCase())
              ).length;

              return (
                <article
                  key={req.id}
                  className={`flex flex-col justify-between rounded-2xl border p-4 sm:p-5 shadow-2xs space-y-4 transition-all ${
                    isNew
                      ? 'border-amber-200/90 bg-white hover:border-amber-300 hover:shadow-md'
                      : 'border-slate-200/90 bg-white hover:border-blue-200 hover:shadow-sm'
                  }`}
                >
                  <div className="space-y-3">
                    {/* Top Row */}
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isNew && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                              <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                              New
                            </span>
                          )}
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                            {req.categoryName}
                          </span>
                          <span className="font-mono text-[11px] text-slate-500">
                            {req.id}
                          </span>
                        </div>
                        <h2 className="mt-1.5 font-display text-base sm:text-lg font-bold text-slate-900">
                          {req.serviceTitle}
                        </h2>
                      </div>

                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE_STYLES[req.status]}`}
                      >
                        {req.status === 'Declined' ? 'Rejected' : req.status}
                      </span>
                    </div>

                    {/* Schedule Banner */}
                    <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 px-3 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold text-slate-900">
                          {req.formattedDate} · {req.timeSlot}
                        </span>
                        <span className="ml-2 text-slate-500">
                          (Requested at {req.createdAt})
                        </span>
                      </div>
                      <span className="font-semibold text-blue-700">
                        {timing.countdownLabel}
                      </span>
                    </div>

                    {/* Overlap Warning */}
                    {isNew && conflicts.length > 0 && (
                      <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                        <strong>Slot conflict:</strong> Overlaps with{' '}
                        {conflicts.map((c) => c.id).join(', ')} on this date &amp;
                        time slot.
                      </div>
                    )}

                    {/* Customer Details & Service Location Preview Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 flex flex-col justify-between gap-2">
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              Customer Details
                            </span>
                            {priorCount > 0 && (
                              <span className="rounded-full bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                                Repeat ({priorCount})
                              </span>
                            )}
                          </div>
                          <div className="mt-1 font-semibold text-slate-900 truncate">
                            {contact.name}
                          </div>
                          <div className="text-slate-600 truncate">
                            {contact.phone
                              ? `+91 ${contact.phone}`
                              : contact.email || req.customerIdentifier}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setInspectorState({
                              bookingId: req.id,
                              tab: 'customer',
                            })
                          }
                          className="self-start text-[11px] font-semibold text-blue-700 hover:underline underline-offset-2 cursor-pointer"
                        >
                          View Customer Details →
                        </button>
                      </div>

                      <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 flex flex-col justify-between gap-2">
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              Service Location
                            </span>
                            <a
                              href={buildGoogleMapsSearchUrl(
                                req.location,
                                req.city
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[10px] font-semibold text-blue-700 hover:underline"
                            >
                              Maps ↗
                            </a>
                          </div>
                          <div className="mt-1 font-semibold text-slate-900">
                            {req.city}
                          </div>
                          <div className="text-slate-600 line-clamp-2">
                            {req.location}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setInspectorState({
                              bookingId: req.id,
                              tab: 'location',
                            })
                          }
                          className="self-start text-[11px] font-semibold text-blue-700 hover:underline underline-offset-2 cursor-pointer"
                        >
                          View Service Location →
                        </button>
                      </div>
                    </div>

                    {req.specialInstructions && (
                      <div className="rounded-lg border border-blue-100 bg-blue-50/40 px-3 py-2 text-xs text-slate-700">
                        <strong className="text-slate-900">Note:</strong>{' '}
                        {req.specialInstructions}
                      </div>
                    )}

                    {req.status === 'Declined' && req.rejectionReason && (
                      <div className="rounded-lg border border-rose-200/80 bg-rose-50/60 px-3 py-2 text-xs text-rose-800">
                        <strong>Rejection Reason:</strong> {req.rejectionReason}
                        {req.rejectedAt ? ` (${req.rejectedAt})` : ''}
                      </div>
                    )}
                  </div>

                  {/* Card Action Footer */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() =>
                        setInspectorState({
                          bookingId: req.id,
                          tab: 'overview',
                        })
                      }
                      className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors cursor-pointer"
                    >
                      Inspect Request
                    </button>

                    <div className="flex flex-wrap items-center gap-2">
                      {isNew ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setRejectTarget(req)}
                            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer"
                          >
                            Reject
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (conflicts.length > 0) {
                                setInspectorState({
                                  bookingId: req.id,
                                  tab: 'overview',
                                });
                              } else {
                                handleAcceptRequest(req);
                              }
                            }}
                            className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
                          >
                            Accept Booking
                          </button>
                        </>
                      ) : req.status === 'Accepted' && req.acceptedAt ? (
                        <span className="text-[11px] font-medium text-emerald-700">
                          Accepted {req.acceptedAt}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        ) : (
          <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-2">
            <h2 className="font-display text-lg font-bold text-slate-900">
              {searchQuery.trim()
                ? `No matching requests for "${searchQuery.trim()}"`
                : `No ${activeTabMeta.label.toLowerCase()} right now`}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
              {searchQuery.trim()
                ? 'Try clearing your search filter or switching request tabs.'
                : activeTab === 'new'
                  ? `When consumers in ${workerProfile.city} request your service, new requests will appear here for you to review, accept, or reject.`
                  : 'Requests in this category will appear here as you review bookings.'}
            </p>
            {searchQuery.trim() ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="mt-2 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Clear Search
              </button>
            ) : null}
          </section>
        )}
      </main>

      {/* Request Inspector Modal */}
      {inspectedBooking && inspectorState && (
        <BookingRequestInspectorModal
          key={`${inspectedBooking.id}-${inspectorState.tab}`}
          booking={inspectedBooking}
          customer={findCustomerForBooking(inspectedBooking, customers)}
          workerProfile={workerProfile}
          workerBookings={workerBookings}
          reviews={reviews}
          initialTab={inspectorState.tab}
          onClose={() => setInspectorState(null)}
          onAcceptBooking={(bk, note) => handleAcceptRequest(bk, note)}
          onRejectBooking={(bk) => setRejectTarget(bk)}
          onStartService={(bk) => {
            onUpdateBookingStatus(bk.id, 'In Progress');
            setInspectorState(null);
            setActionToast({
              tone: 'success',
              message: `Job ${bk.id} started and marked In Progress.`,
            });
          }}
          onOpenSupport={(bkId) => {
            setInspectorState(null);
            onOpenHelpSupport(bkId);
          }}
        />
      )}

      {/* Reject Booking Modal */}
      {rejectTarget && (
        <RejectBookingModal
          booking={rejectTarget}
          onClose={() => setRejectTarget(null)}
          onConfirmReject={handleConfirmReject}
        />
      )}
    </div>
  );
}
