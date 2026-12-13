import { useEffect, useMemo, useState } from 'react';
import { getBookingTimingInfo } from '../utils/bookingSchedule';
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
import { AppHeader } from './AppHeader';
import type { AuthenticatedUser } from './AuthPage';
import {
  BookingRequestInspectorModal,
  buildGoogleMapsSearchUrl,
  getCustomerContactInfo,
  type BookingInspectorTab,
} from './BookingRequestInspectorModal';
import { CompleteJobModal } from './CompleteJobModal';
import { JobStatusModal } from './JobStatusModal';

type ActiveJobsFilterTab = 'active' | 'ready' | 'in_progress' | 'completed';
type ActiveJobsSortMode = 'schedule' | 'in_progress_first' | 'newest';

const TAB_CONFIG: {
  id: ActiveJobsFilterTab;
  label: string;
  description: string;
}[] = [
  {
    id: 'active',
    label: 'All Assigned',
    description:
      'All assigned jobs ready to start or currently in progress.',
  },
  {
    id: 'ready',
    label: 'Ready to Start',
    description:
      'Accepted bookings waiting for you to start service at the scheduled time.',
  },
  {
    id: 'in_progress',
    label: 'In Progress',
    description:
      'Services currently underway — update job status or mark completed.',
  },
  {
    id: 'completed',
    label: 'Completed',
    description:
      'Finished jobs with completion notes and logged earnings.',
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

interface ActiveJobsPageProps {
  user: AuthenticatedUser;
  workerProfile: WorkerProfile;
  bookings: BookingRecord[];
  customers: CustomerSummary[];
  reviews: ReviewRecord[];
  initialTab?: ActiveJobsFilterTab;
  onBack: () => void;
  onOpenMySchedule?: () => void;
  onOpenBookingRequests?: () => void;
  onOpenAllJobs: () => void;
  onOpenReviews: () => void;
  onOpenHelpSupport: (bookingId?: string) => void;
  onOpenProfile?: () => void;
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
  onUpdateJobProgress: (
    bookingId: string,
    updates: {
      status?: BookingStatus;
      jobStage?: JobProgressStage;
      note?: string;
      completionNote?: string;
      earningsAmount?: number;
    }
  ) => void;
}

export function ActiveJobsPage({
  user,
  workerProfile,
  bookings,
  customers,
  reviews,
  initialTab = 'active',
  onBack,
  onOpenMySchedule,
  onOpenBookingRequests,
  onOpenAllJobs,
  onOpenReviews,
  onOpenHelpSupport,
  onOpenProfile,
  onLogout,
  onUpdateBookingStatus,
  onUpdateJobProgress,
}: ActiveJobsPageProps) {
  const [activeTab, setActiveTab] = useState<ActiveJobsFilterTab>(initialTab);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortMode, setSortMode] = useState<ActiveJobsSortMode>('schedule');

  const [inspectorState, setInspectorState] = useState<{
    bookingId: string;
    tab: BookingInspectorTab;
  } | null>(null);
  const [statusModalBooking, setStatusModalBooking] =
    useState<BookingRecord | null>(null);
  const [completeModalBooking, setCompleteModalBooking] =
    useState<BookingRecord | null>(null);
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
    const ready = workerBookings.filter((bk) => bk.status === 'Accepted');
    const inProgress = workerBookings.filter(
      (bk) => bk.status === 'In Progress'
    );
    const active = [...inProgress, ...ready];
    const completed = workerBookings.filter((bk) => bk.status === 'Completed');

    return {
      active,
      ready,
      in_progress: inProgress,
      completed,
    };
  }, [workerBookings]);

  const pendingRequestsCount = useMemo(
    () => workerBookings.filter((bk) => bk.status === 'Requested').length,
    [workerBookings]
  );

  const visibleJobs = useMemo(() => {
    const base = [...grouped[activeTab]];
    const q = searchQuery.trim().toLowerCase();

    const filtered = q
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
            bk.status,
            bk.jobStage ?? '',
            contact.phone,
            contact.email,
          ].some((field) => field.toLowerCase().includes(q));
        })
      : base;

    filtered.sort((a, b) => {
      if (activeTab === 'completed') {
        const startA = getBookingTimingInfo(a, now).start?.getTime() ?? 0;
        const startB = getBookingTimingInfo(b, now).start?.getTime() ?? 0;
        return startB - startA;
      }
      if (sortMode === 'in_progress_first') {
        if (a.status !== b.status) {
          if (a.status === 'In Progress') return -1;
          if (b.status === 'In Progress') return 1;
        }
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

  const handleStartService = (booking: BookingRecord) => {
    onUpdateBookingStatus(booking.id, 'In Progress', undefined, {
      jobStage: 'Work in Progress',
      note: 'Service started by worker.',
    });
    setInspectorState(null);
    setActionToast({
      tone: 'success',
      message: `Service started for ${booking.id} (${booking.serviceTitle}). Status updated to In Progress.`,
    });
  };

  const handleSaveStatusUpdate = (payload: {
    bookingId: string;
    status: BookingStatus;
    jobStage: JobProgressStage;
    note?: string;
  }) => {
    onUpdateJobProgress(payload.bookingId, {
      status: payload.status,
      jobStage: payload.jobStage,
      note: payload.note,
    });
    setStatusModalBooking(null);
    setActionToast({
      tone: 'success',
      message: `Job ${payload.bookingId} updated to "${payload.jobStage}" (${payload.status}).`,
    });
  };

  const handleConfirmComplete = (payload: {
    bookingId: string;
    earningsAmount?: number;
    completionNote?: string;
  }) => {
    onUpdateBookingStatus(
      payload.bookingId,
      'Completed',
      payload.earningsAmount,
      {
        jobStage: 'Completed',
        completionNote: payload.completionNote,
      }
    );
    setCompleteModalBooking(null);
    setInspectorState(null);
    setActionToast({
      tone: 'success',
      message:
        typeof payload.earningsAmount === 'number'
          ? `Job ${payload.bookingId} marked Completed (${formatInr(payload.earningsAmount)} logged).`
          : `Job ${payload.bookingId} marked Completed.`,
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
            ...(onOpenMySchedule
              ? [
                  {
                    id: 'my-schedule',
                    label: 'My Schedule',
                    onClick: onOpenMySchedule,
                  },
                ]
              : []),
            ...(onOpenBookingRequests
              ? [
                  {
                    id: 'booking-requests',
                    label: 'Booking Requests',
                    badgeCount: pendingRequestsCount,
                    badgeTone: 'amber' as const,
                    onClick: onOpenBookingRequests,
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
                <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/20 border border-blue-400/30 px-2.5 py-0.5 text-blue-200">
                  Active Jobs Workspace
                </span>
                <span className="text-white/70">· {workerProfile.city}</span>
              </div>
              <h1 className="mt-2 font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                Active Jobs
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-slate-300 max-w-2xl">
                View your assigned jobs, start services on arrival, update live
                job status, and mark services completed.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 shrink-0">
              <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-3.5 py-2 text-center">
                <div className="font-display text-lg sm:text-xl font-extrabold text-emerald-200">
                  {grouped.ready.length}
                </div>
                <div className="text-[11px] font-medium text-emerald-100/80">
                  Ready to Start
                </div>
              </div>
              <div className="rounded-xl border border-blue-400/30 bg-blue-500/15 px-3.5 py-2 text-center">
                <div className="font-display text-lg sm:text-xl font-extrabold text-blue-200">
                  {grouped.in_progress.length}
                </div>
                <div className="text-[11px] font-medium text-blue-100/80">
                  In Progress
                </div>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-center">
                <div className="font-display text-lg sm:text-xl font-extrabold text-white">
                  {grouped.completed.length}
                </div>
                <div className="text-[11px] font-medium text-slate-300">
                  Completed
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
              aria-label="Active job categories"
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
                          : tab.id === 'in_progress' && count > 0
                            ? 'bg-blue-100 text-blue-800'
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
                  placeholder="Search ID, customer, stage, address..."
                  aria-label="Search assigned jobs"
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

              {activeTab !== 'completed' && (
                <select
                  aria-label="Sort assigned jobs"
                  value={sortMode}
                  onChange={(e) =>
                    setSortMode(e.target.value as ActiveJobsSortMode)
                  }
                  className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs sm:text-sm font-medium text-slate-700 focus:border-blue-600 focus:outline-none cursor-pointer"
                >
                  <option value="schedule">Sort: Soonest Schedule</option>
                  <option value="in_progress_first">
                    Sort: In Progress First
                  </option>
                  <option value="newest">Sort: Newest Assigned</option>
                </select>
              )}
            </div>
          </div>

          <p className="text-xs text-slate-500">{activeTabMeta.description}</p>
        </section>

        {/* Jobs Grid */}
        {visibleJobs.length > 0 ? (
          <section
            aria-label={activeTabMeta.label}
            className="grid grid-cols-1 lg:grid-cols-2 gap-4"
          >
            {visibleJobs.map((job) => {
              const timing = getBookingTimingInfo(job, now);
              const customer = findCustomerForBooking(job, customers);
              const contact = getCustomerContactInfo(job, customer);
              const currentStage =
                job.jobStage ??
                (job.status === 'In Progress'
                  ? 'Work in Progress'
                  : job.status === 'Completed'
                    ? 'Completed'
                    : 'Assigned');
              const latestUpdate =
                job.statusUpdates && job.statusUpdates.length > 0
                  ? job.statusUpdates[job.statusUpdates.length - 1]
                  : null;

              return (
                <article
                  key={job.id}
                  className={`flex flex-col justify-between rounded-2xl border p-4 sm:p-5 shadow-2xs space-y-4 transition-all ${
                    job.status === 'In Progress'
                      ? 'border-blue-300 bg-white ring-1 ring-blue-500/10 hover:shadow-md'
                      : 'border-slate-200/90 bg-white hover:border-blue-200 hover:shadow-sm'
                  }`}
                >
                  <div className="space-y-3">
                    {/* Top Row */}
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                            {job.categoryName}
                          </span>
                          <span className="font-mono text-[11px] text-slate-500">
                            {job.id}
                          </span>
                        </div>

                        <h2 className="mt-1.5 font-display text-base sm:text-lg font-bold text-slate-900">
                          {job.serviceTitle}
                        </h2>
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE_STYLES[job.status]}`}
                        >
                          {job.status === 'In Progress' && (
                            <span
                              aria-hidden="true"
                              className="h-1.5 w-1.5 rounded-full bg-blue-600 animate-pulse"
                            />
                          )}
                          <span>{job.status}</span>
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                          Stage: {currentStage}
                        </span>
                      </div>
                    </div>

                    {/* Schedule Banner */}
                    <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 px-3 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold text-slate-900">
                          {job.formattedDate} · {job.timeSlot}
                        </span>
                        {job.duration && (
                          <span className="ml-2 text-slate-500">
                            ({job.duration})
                          </span>
                        )}
                      </div>
                      <span className="font-semibold text-blue-700">
                        {timing.countdownLabel}
                      </span>
                    </div>

                    {/* Customer & Service Location */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 space-y-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Customer
                        </span>
                        <div className="font-semibold text-slate-900 truncate">
                          {contact.name}
                        </div>
                        <div className="text-slate-600 truncate">
                          {contact.phone ? (
                            <a
                              href={`tel:+91${contact.phone}`}
                              className="font-medium text-emerald-700 hover:underline"
                            >
                              +91 {contact.phone}
                            </a>
                          ) : (
                            contact.email || job.customerIdentifier
                          )}
                        </div>
                      </div>

                      <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Service Location
                          </span>
                          <a
                            href={buildGoogleMapsSearchUrl(
                              job.location,
                              job.city
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[10px] font-semibold text-blue-700 hover:underline"
                          >
                            Maps ↗
                          </a>
                        </div>
                        <div className="font-semibold text-slate-900">
                          {job.city}
                        </div>
                        <div className="text-slate-600 line-clamp-2">
                          {job.location}
                        </div>
                      </div>
                    </div>

                    {/* Special Instructions or Latest Status Note */}
                    {job.specialInstructions && (
                      <div className="rounded-lg border border-blue-100 bg-blue-50/40 px-3 py-2 text-xs text-slate-700">
                        <strong className="text-slate-900">
                          Customer Note:
                        </strong>{' '}
                        {job.specialInstructions}
                      </div>
                    )}

                    {latestUpdate && (
                      <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
                        <span className="min-w-0">
                          <strong className="text-slate-800">
                            Latest Update:
                          </strong>{' '}
                          {latestUpdate.stage ?? latestUpdate.status}
                          {latestUpdate.note ? ` — "${latestUpdate.note}"` : ''}
                        </span>
                        <span className="text-[11px] text-slate-400 shrink-0">
                          {latestUpdate.updatedAt}
                        </span>
                      </div>
                    )}

                    {job.status === 'Completed' &&
                      (job.completionNote ||
                        typeof job.earningsAmount === 'number') && (
                        <div className="rounded-lg border border-teal-200/80 bg-teal-50/50 px-3 py-2 text-xs text-teal-900 space-y-1">
                          {typeof job.earningsAmount === 'number' && (
                            <div>
                              <strong>Amount Collected:</strong>{' '}
                              {formatInr(job.earningsAmount)}
                            </div>
                          )}
                          {job.completionNote && (
                            <div>
                              <strong>Completion Note:</strong>{' '}
                              {job.completionNote}
                            </div>
                          )}
                        </div>
                      )}
                  </div>

                  {/* Card Action Footer */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setInspectorState({
                            bookingId: job.id,
                            tab: 'overview',
                          })
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors cursor-pointer"
                      >
                        Inspect Job
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setInspectorState({
                            bookingId: job.id,
                            tab: 'location',
                          })
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors cursor-pointer"
                      >
                        Address
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {job.status === 'Accepted' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleStartService(job)}
                            className="rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
                          >
                            Start Service
                          </button>
                          <button
                            type="button"
                            onClick={() => setStatusModalBooking(job)}
                            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors cursor-pointer"
                          >
                            Update Status
                          </button>
                          <button
                            type="button"
                            onClick={() => setCompleteModalBooking(job)}
                            className="rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 transition-colors cursor-pointer"
                          >
                            Mark Completed
                          </button>
                        </>
                      )}

                      {job.status === 'In Progress' && (
                        <>
                          <button
                            type="button"
                            onClick={() => setStatusModalBooking(job)}
                            className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition-colors cursor-pointer"
                          >
                            Update Status
                          </button>
                          <button
                            type="button"
                            onClick={() => setCompleteModalBooking(job)}
                            className="rounded-xl bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 transition-colors cursor-pointer"
                          >
                            Mark Completed
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        ) : (
          <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-3">
            <h2 className="font-display text-lg font-bold text-slate-900">
              {searchQuery.trim()
                ? `No matching jobs for "${searchQuery.trim()}"`
                : `No ${activeTabMeta.label.toLowerCase()} jobs right now`}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
              {searchQuery.trim()
                ? 'Try clearing your search filter or switching tabs.'
                : activeTab === 'active' || activeTab === 'ready'
                  ? 'Accept incoming bookings from Booking Requests to see your assigned jobs here.'
                  : activeTab === 'in_progress'
                    ? 'Click "Start Service" on any accepted job when you begin work.'
                    : 'Completed jobs will appear here.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              {searchQuery.trim() ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Clear Search
                </button>
              ) : onOpenBookingRequests ? (
                <button
                  type="button"
                  onClick={onOpenBookingRequests}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
                >
                  View Booking Requests ({pendingRequestsCount})
                </button>
              ) : null}
            </div>
          </section>
        )}
      </main>

      {/* Update Job Status Modal */}
      {statusModalBooking && (
        <JobStatusModal
          key={statusModalBooking.id}
          booking={statusModalBooking}
          onClose={() => setStatusModalBooking(null)}
          onSaveStatus={handleSaveStatusUpdate}
          onProceedToComplete={(bk) => {
            setStatusModalBooking(null);
            setCompleteModalBooking(bk);
          }}
        />
      )}

      {/* Complete Service Modal */}
      {completeModalBooking && (
        <CompleteJobModal
          key={completeModalBooking.id}
          booking={completeModalBooking}
          onClose={() => setCompleteModalBooking(null)}
          onConfirmComplete={handleConfirmComplete}
        />
      )}

      {/* Booking Inspector Modal */}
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
          onStartService={handleStartService}
          onUpdateStatus={(bk) => {
            setInspectorState(null);
            setStatusModalBooking(bk);
          }}
          onCompleteBooking={(bk) => {
            setInspectorState(null);
            setCompleteModalBooking(bk);
          }}
          onOpenSupport={(bkId) => {
            setInspectorState(null);
            onOpenHelpSupport(bkId);
          }}
        />
      )}
    </div>
  );
}
