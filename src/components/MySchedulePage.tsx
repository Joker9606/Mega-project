import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  WORKER_WORKING_DAYS,
  WORKER_WORKING_HOURS_PRESETS,
} from '../data/servicesData';
import {
  TIME_SLOT_OPTIONS,
  WORKING_HOUR_TIME_OPTIONS,
  addDaysToIsoDate,
  expandIsoDateRange,
  formatReadableDate,
  formatWorkingHoursWindow,
  getBookingTimingInfo,
  getQuickDates,
  getShortWeekdayFromIso,
  getWeekDatesFromIso,
  getWorkerDateAvailability,
  isSlotEnabledForWorker,
  parseWorkingHoursWindow,
  toLocalDateInputValue,
} from '../utils/bookingSchedule';
import {
  findCustomerForBooking,
  normalizeBlockedDates,
  type BlockedDateEntry,
  type BookingRecord,
  type BookingStatus,
  type CustomerSummary,
  type JobProgressStage,
  type ReviewRecord,
  type WorkerProfile,
  type WorkerProfileDetailsUpdate,
} from '../utils/networkStore';
import { formatInr } from '../utils/workerStats';
import { AppHeader } from './AppHeader';
import type { AuthenticatedUser } from './AuthPage';
import {
  BookingRequestInspectorModal,
  findScheduleConflicts,
  getCustomerContactInfo,
  type BookingInspectorTab,
} from './BookingRequestInspectorModal';
import { CompleteJobModal } from './CompleteJobModal';
import { RejectBookingModal } from './RejectBookingModal';

export type ScheduleTab = 'daily' | 'weekly' | 'hours' | 'blocked';

const SCHEDULE_TABS: {
  id: ScheduleTab;
  label: string;
  subtitle: string;
}[] = [
  {
    id: 'daily',
    label: 'Daily Schedule',
    subtitle: 'Hour-by-hour slot timeline for any day',
  },
  {
    id: 'weekly',
    label: 'Weekly Schedule',
    subtitle: '7-day overview across Mon–Sun',
  },
  {
    id: 'hours',
    label: 'Set Available Hours',
    subtitle: 'Working days, hours & customer slots',
  },
  {
    id: 'blocked',
    label: 'Block Unavailable Dates',
    subtitle: 'Holidays, leave & off-days',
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

const BLOCK_REASON_PRESETS = [
  'Personal Leave',
  'Festival / Holiday',
  'Out of Station',
  'Family Event',
  'Medical Appointment',
];

interface MySchedulePageProps {
  user: AuthenticatedUser;
  workerProfile: WorkerProfile;
  bookings: BookingRecord[];
  customers: CustomerSummary[];
  reviews: ReviewRecord[];
  initialTab?: ScheduleTab;
  onBack: () => void;
  onOpenActiveJobs?: () => void;
  onOpenBookingRequests: () => void;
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
  onUpdateWorkerProfile: (
    workerId: string,
    updates: Partial<
      Pick<WorkerProfile, 'city' | 'serviceCategoryIds' | 'isAvailable'>
    >
  ) => void;
  onUpdateWorkerProfileDetails: (
    accountId: string,
    updates: WorkerProfileDetailsUpdate
  ) => void;
}

export function MySchedulePage({
  user,
  workerProfile,
  bookings,
  customers,
  reviews,
  initialTab = 'daily',
  onBack,
  onOpenActiveJobs,
  onOpenBookingRequests,
  onOpenAllJobs,
  onOpenReviews,
  onOpenHelpSupport,
  onOpenProfile,
  onLogout,
  onUpdateBookingStatus,
  onUpdateWorkerProfile,
  onUpdateWorkerProfileDetails,
}: MySchedulePageProps) {
  const [activeTab, setActiveTab] = useState<ScheduleTab>(initialTab);
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const todayIso = toLocalDateInputValue(now);
  const quickDates = useMemo(() => getQuickDates(now), [now]);

  // Daily & Weekly navigation state
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [weekAnchorDate, setWeekAnchorDate] = useState<string>(todayIso);
  const [includeCancelledInTimeline, setIncludeCancelledInTimeline] =
    useState<boolean>(false);

  // Set Available Hours form state
  const [workingDays, setWorkingDays] = useState<string[]>(
    workerProfile.workingDays
  );
  const [workingHours, setWorkingHours] = useState<string>(
    workerProfile.workingHours || '8:00 AM – 8:00 PM'
  );
  const parsedWindow = parseWorkingHoursWindow(
    workerProfile.workingHours || '8:00 AM – 8:00 PM'
  );
  const [windowStart, setWindowStart] = useState<string>(
    parsedWindow?.start ?? '8:00 AM'
  );
  const [windowEnd, setWindowEnd] = useState<string>(
    parsedWindow?.end ?? '8:00 PM'
  );
  const [availableSlotIds, setAvailableSlotIds] = useState<string[]>(
    workerProfile.availableSlotIds
  );
  const [emergencyAvailable, setEmergencyAvailable] = useState<boolean>(
    workerProfile.emergencyAvailable
  );
  const [hoursError, setHoursError] = useState<string | null>(null);

  // Sync local form state when profile updates externally
  useEffect(() => {
    setWorkingDays(workerProfile.workingDays);
    setWorkingHours(workerProfile.workingHours || '8:00 AM – 8:00 PM');
    const parsed = parseWorkingHoursWindow(
      workerProfile.workingHours || '8:00 AM – 8:00 PM'
    );
    if (parsed) {
      setWindowStart(parsed.start);
      setWindowEnd(parsed.end);
    }
    setAvailableSlotIds(workerProfile.availableSlotIds);
    setEmergencyAvailable(workerProfile.emergencyAvailable);
  }, [
    workerProfile.workingDays,
    workerProfile.workingHours,
    workerProfile.availableSlotIds,
    workerProfile.emergencyAvailable,
  ]);

  // Block Unavailable Dates form state
  const [blockMode, setBlockMode] = useState<'single' | 'range'>('single');
  const [blockStartDate, setBlockStartDate] = useState<string>(() =>
    addDaysToIsoDate(todayIso, 1)
  );
  const [blockEndDate, setBlockEndDate] = useState<string>(() =>
    addDaysToIsoDate(todayIso, 2)
  );
  const [blockReason, setBlockReason] = useState<string>('');
  const [blockError, setBlockError] = useState<string | null>(null);

  // Modals & toast
  const [inspectorState, setInspectorState] = useState<{
    bookingId: string;
    tab: BookingInspectorTab;
  } | null>(null);
  const [rejectTarget, setRejectTarget] = useState<BookingRecord | null>(null);
  const [completeModalBooking, setCompleteModalBooking] =
    useState<BookingRecord | null>(null);
  const [actionToast, setActionToast] = useState<{
    tone: 'success' | 'info' | 'warning';
    message: string;
  } | null>(null);

  const workerBookings = useMemo(
    () => bookings.filter((bk) => bk.workerId === user.id),
    [bookings, user.id]
  );

  const pendingRequestsCount = useMemo(
    () => workerBookings.filter((bk) => bk.status === 'Requested').length,
    [workerBookings]
  );

  const blockedDates = useMemo(
    () => normalizeBlockedDates(workerProfile.blockedDates),
    [workerProfile.blockedDates]
  );

  const upcomingBlockedDates = useMemo(
    () => blockedDates.filter((entry) => entry.date >= todayIso),
    [blockedDates, todayIso]
  );

  const pastBlockedDates = useMemo(
    () => blockedDates.filter((entry) => entry.date < todayIso),
    [blockedDates, todayIso]
  );

  const blockedDateMap = useMemo(
    () => new Map(blockedDates.map((entry) => [entry.date, entry])),
    [blockedDates]
  );

  const inspectedBooking = useMemo(
    () =>
      inspectorState
        ? workerBookings.find((bk) => bk.id === inspectorState.bookingId) ??
          null
        : null,
    [inspectorState, workerBookings]
  );

  // Daily schedule computations
  const selectedDayBookings = useMemo(() => {
    return workerBookings
      .filter((bk) => {
        if (bk.date !== selectedDate) return false;
        if (
          !includeCancelledInTimeline &&
          (bk.status === 'Cancelled' || bk.status === 'Declined')
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const startA =
          getBookingTimingInfo(a, now).start?.getTime() ??
          Number.MAX_SAFE_INTEGER;
        const startB =
          getBookingTimingInfo(b, now).start?.getTime() ??
          Number.MAX_SAFE_INTEGER;
        return startA - startB;
      });
  }, [includeCancelledInTimeline, now, selectedDate, workerBookings]);

  const selectedDayAvailability = useMemo(
    () => getWorkerDateAvailability(workerProfile, selectedDate),
    [selectedDate, workerProfile]
  );

  const selectedDaySummary = useMemo(() => {
    const activeOrConfirmed = selectedDayBookings.filter(
      (bk) => bk.status === 'Accepted' || bk.status === 'In Progress'
    ).length;
    const pending = selectedDayBookings.filter(
      (bk) => bk.status === 'Requested'
    ).length;
    const completed = selectedDayBookings.filter(
      (bk) => bk.status === 'Completed'
    ).length;
    const standardLabels = new Set(TIME_SLOT_OPTIONS.map((s) => s.label));
    const customSlotBookings = selectedDayBookings.filter(
      (bk) => !standardLabels.has(bk.timeSlot)
    );
    return {
      activeOrConfirmed,
      pending,
      completed,
      customSlotBookings,
    };
  }, [selectedDayBookings]);

  // Weekly schedule computations
  const weekDays = useMemo(
    () => getWeekDatesFromIso(weekAnchorDate),
    [weekAnchorDate]
  );

  const weekStartIso = weekDays[0]?.iso ?? todayIso;
  const weekEndIso = weekDays[6]?.iso ?? todayIso;

  const currentWeekDays = useMemo(
    () => getWeekDatesFromIso(todayIso),
    [todayIso]
  );
  const currentWeekStartIso = currentWeekDays[0]?.iso ?? todayIso;
  const currentWeekEndIso = currentWeekDays[6]?.iso ?? todayIso;

  const thisWeekBookingsCount = useMemo(
    () =>
      workerBookings.filter(
        (bk) =>
          bk.date >= currentWeekStartIso &&
          bk.date <= currentWeekEndIso &&
          bk.status !== 'Cancelled' &&
          bk.status !== 'Declined'
      ).length,
    [currentWeekEndIso, currentWeekStartIso, workerBookings]
  );

  const weeklyStats = useMemo(() => {
    const inWeek = workerBookings.filter(
      (bk) =>
        bk.date >= weekStartIso &&
        bk.date <= weekEndIso &&
        bk.status !== 'Cancelled' &&
        bk.status !== 'Declined'
    );
    const confirmed = inWeek.filter(
      (bk) => bk.status === 'Accepted' || bk.status === 'In Progress'
    ).length;
    const pending = inWeek.filter((bk) => bk.status === 'Requested').length;
    const completed = inWeek.filter((bk) => bk.status === 'Completed').length;
    const blockedInWeek = weekDays.filter((d) =>
      blockedDateMap.has(d.iso)
    ).length;
    const workingInWeek = weekDays.filter(
      (d) =>
        !blockedDateMap.has(d.iso) &&
        workerProfile.workingDays.includes(d.weekday)
    ).length;
    const earned = inWeek
      .filter((bk) => bk.status === 'Completed' && typeof bk.earningsAmount === 'number')
      .reduce((sum, bk) => sum + (bk.earningsAmount ?? 0), 0);

    return {
      total: inWeek.length,
      confirmed,
      pending,
      completed,
      blockedInWeek,
      workingInWeek,
      earned,
    };
  }, [
    blockedDateMap,
    weekDays,
    weekEndIso,
    weekStartIso,
    workerBookings,
    workerProfile.workingDays,
  ]);

  // Conflict check for dates pending block
  const candidateBlockDates = useMemo(() => {
    if (blockMode === 'single') {
      return blockStartDate ? [blockStartDate] : [];
    }
    return expandIsoDateRange(blockStartDate, blockEndDate, 90);
  }, [blockEndDate, blockMode, blockStartDate]);

  const conflictingBookingsOnBlockDates = useMemo(() => {
    if (candidateBlockDates.length === 0) return [];
    const dateSet = new Set(candidateBlockDates);
    return workerBookings.filter(
      (bk) =>
        dateSet.has(bk.date) &&
        (bk.status === 'Requested' ||
          bk.status === 'Accepted' ||
          bk.status === 'In Progress')
    );
  }, [candidateBlockDates, workerBookings]);

  // Handlers
  const handleToggleDateBlock = (isoDate: string, defaultReason?: string) => {
    const existing = blockedDateMap.get(isoDate);
    if (existing) {
      const next = blockedDates.filter((entry) => entry.date !== isoDate);
      onUpdateWorkerProfileDetails(user.id, { blockedDates: next });
      setActionToast({
        tone: 'info',
        message: `Unblocked ${formatReadableDate(isoDate)}. You can receive bookings on this date again.`,
      });
      return;
    }

    const next = normalizeBlockedDates([
      ...blockedDates,
      {
        date: isoDate,
        reason: defaultReason?.trim() || 'Marked unavailable',
        blockedAt: new Date().toISOString(),
      },
    ]);
    onUpdateWorkerProfileDetails(user.id, { blockedDates: next });
    setActionToast({
      tone: 'success',
      message: `${formatReadableDate(isoDate)} blocked as unavailable.`,
    });
  };

  const handleToggleWorkingDay = (day: string) => {
    setHoursError(null);
    setWorkingDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleToggleSlotId = (slotId: string) => {
    setHoursError(null);
    setAvailableSlotIds((prev) =>
      prev.includes(slotId)
        ? prev.filter((id) => id !== slotId)
        : [...prev, slotId]
    );
  };

  const handleTimeSelectChange = (nextStart: string, nextEnd: string) => {
    setWindowStart(nextStart);
    setWindowEnd(nextEnd);
    setWorkingHours(formatWorkingHoursWindow(nextStart, nextEnd));
    setHoursError(null);
  };

  const handleSaveAvailableHours = (e: FormEvent) => {
    e.preventDefault();
    if (workingDays.length === 0) {
      setHoursError('Select at least one working day in your weekly schedule.');
      return;
    }
    if (!workingHours.trim()) {
      setHoursError('Specify your daily working hours window.');
      return;
    }
    if (availableSlotIds.length === 0) {
      setHoursError(
        'Enable at least one customer booking time slot so residents can schedule you.'
      );
      return;
    }

    const orderedDays = WORKER_WORKING_DAYS.filter((d) =>
      workingDays.includes(d)
    );
    const orderedSlots = TIME_SLOT_OPTIONS.map((s) => s.id).filter((id) =>
      availableSlotIds.includes(id)
    );

    onUpdateWorkerProfileDetails(user.id, {
      workingDays: orderedDays,
      workingHours: workingHours.trim(),
      availableSlotIds: orderedSlots,
      emergencyAvailable,
    });

    setHoursError(null);
    setActionToast({
      tone: 'success',
      message: `Available hours saved (${orderedDays.join(', ')} · ${workingHours.trim()} · ${orderedSlots.length} active slots).`,
    });
  };

  const handleBlockDatesSubmit = (e: FormEvent) => {
    e.preventDefault();
    setBlockError(null);

    if (!blockStartDate) {
      setBlockError('Select a date to block.');
      return;
    }
    if (blockStartDate < todayIso) {
      setBlockError('You can only block today or upcoming dates.');
      return;
    }

    let datesToBlock: string[] = [];
    if (blockMode === 'single') {
      datesToBlock = [blockStartDate];
    } else {
      if (!blockEndDate) {
        setBlockError('Select an end date for the unavailable range.');
        return;
      }
      if (blockEndDate < blockStartDate) {
        setBlockError('End date must be on or after the start date.');
        return;
      }
      datesToBlock = expandIsoDateRange(blockStartDate, blockEndDate, 90);
      if (datesToBlock.length === 0) {
        setBlockError('Enter a valid date range.');
        return;
      }
    }

    const nowIso = new Date().toISOString();
    const cleanReason = blockReason.trim();
    const updatedMap = new Map(blockedDates.map((item) => [item.date, item]));
    for (const dateIso of datesToBlock) {
      updatedMap.set(dateIso, {
        date: dateIso,
        ...(cleanReason ? { reason: cleanReason } : {}),
        blockedAt: nowIso,
      });
    }

    const nextBlocked = normalizeBlockedDates(Array.from(updatedMap.values()));
    onUpdateWorkerProfileDetails(user.id, { blockedDates: nextBlocked });

    setBlockReason('');
    setActionToast({
      tone: 'success',
      message:
        datesToBlock.length === 1
          ? `Blocked ${formatReadableDate(datesToBlock[0])} as unavailable.`
          : `Blocked ${datesToBlock.length} dates (${formatReadableDate(datesToBlock[0])} – ${formatReadableDate(datesToBlock[datesToBlock.length - 1])}).`,
    });
  };

  const handleClearPastBlockedDates = () => {
    const next = blockedDates.filter((entry) => entry.date >= todayIso);
    onUpdateWorkerProfileDetails(user.id, { blockedDates: next });
    setActionToast({
      tone: 'info',
      message: `Cleared ${pastBlockedDates.length} past blocked ${pastBlockedDates.length === 1 ? 'date' : 'dates'}.`,
    });
  };

  const handleAcceptRequest = (booking: BookingRecord, note?: string) => {
    onUpdateBookingStatus(booking.id, 'Accepted', undefined, { note });
    setInspectorState(null);
    setActionToast({
      tone: 'success',
      message: `Booking ${booking.id} accepted for ${booking.formattedDate} (${booking.timeSlot}).`,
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
      message: `Booking ${bookingId} declined. Reason recorded for the customer.`,
    });
  };

  const openCompleteModal = (booking: BookingRecord) => {
    setCompleteModalBooking(booking);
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
    setActionToast({
      tone: 'success',
      message:
        typeof payload.earningsAmount === 'number'
          ? `Job ${payload.bookingId} completed and ${formatInr(payload.earningsAmount)} collected recorded.`
          : `Job ${payload.bookingId} marked as Completed.`,
    });
    setCompleteModalBooking(null);
  };

  const renderBookingActions = (booking: BookingRecord) => {
    if (booking.status === 'Requested') {
      const conflicts = findScheduleConflicts(booking, workerBookings);
      return (
        <>
          <button
            type="button"
            onClick={() => {
              if (conflicts.length > 0) {
                setInspectorState({ bookingId: booking.id, tab: 'overview' });
              } else {
                handleAcceptRequest(booking);
              }
            }}
            className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
          >
            Accept
          </button>
          <button
            type="button"
            onClick={() => setRejectTarget(booking)}
            className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer"
          >
            Reject
          </button>
        </>
      );
    }
    if (booking.status === 'Accepted') {
      return (
        <>
          <button
            type="button"
            onClick={() => {
              onUpdateBookingStatus(booking.id, 'In Progress', undefined, {
                jobStage: 'Work in Progress',
                note: 'Service started by worker.',
              });
              setActionToast({
                tone: 'success',
                message: `Job ${booking.id} started and marked In Progress.`,
              });
            }}
            className="rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
          >
            Start Service
          </button>
          <button
            type="button"
            onClick={() => openCompleteModal(booking)}
            className="rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 transition-colors cursor-pointer"
          >
            Complete
          </button>
        </>
      );
    }
    if (booking.status === 'In Progress') {
      return (
        <button
          type="button"
          onClick={() => openCompleteModal(booking)}
          className="rounded-lg bg-teal-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 transition-colors cursor-pointer"
        >
          Complete &amp; Log ₹
        </button>
      );
    }
    return null;
  };

  return (
    <div className="min-h-dvh flex flex-col bg-slate-50 text-slate-900">
      {/* Dark Worker Portal Header */}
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
            {
              id: 'booking-requests',
              label: 'Booking Requests',
              badgeCount: pendingRequestsCount,
              badgeTone: 'amber',
              onClick: onOpenBookingRequests,
            },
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
              <div className="inline-flex items-center gap-2 rounded-full bg-blue-500/20 border border-blue-400/30 px-3 py-1 text-xs font-semibold text-blue-200">
                <span>My Schedule</span>
                <span className="text-blue-300/70">·</span>
                <span>{workerProfile.city}</span>
              </div>
              <h1 className="mt-2 font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                Manage Your Work Schedule
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-slate-300">
                View your daily and weekly job calendar, set your available hours
                and booking slots, and block dates when you are unavailable.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  onUpdateWorkerProfile(workerProfile.id, {
                    isAvailable: !workerProfile.isAvailable,
                  })
                }
                aria-pressed={workerProfile.isAvailable}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  workerProfile.isAvailable
                    ? 'bg-emerald-500 text-white hover:bg-emerald-600 shadow-sm'
                    : 'bg-slate-700 text-slate-200 hover:bg-slate-600'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${
                    workerProfile.isAvailable ? 'bg-white' : 'bg-slate-400'
                  }`}
                />
                <span>
                  {workerProfile.isAvailable
                    ? 'Available for Bookings'
                    : 'Currently Unavailable'}
                </span>
              </button>
            </div>
          </div>

          {/* 4 Schedule Summary Pills */}
          <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedDate(todayIso);
                setActiveTab('daily');
              }}
              className="rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-left hover:bg-white/15 transition-colors cursor-pointer"
            >
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                Today ({formatReadableDate(todayIso).split(',')[0]})
              </div>
              <div className="mt-1 font-display text-xl font-extrabold text-white">
                {
                  workerBookings.filter(
                    (bk) =>
                      bk.date === todayIso &&
                      bk.status !== 'Cancelled' &&
                      bk.status !== 'Declined'
                  ).length
                }{' '}
                Jobs
              </div>
              <div className="mt-0.5 text-[11px] text-blue-200">
                {blockedDateMap.has(todayIso)
                  ? 'Today is blocked'
                  : workerProfile.workingDays.includes(
                        getShortWeekdayFromIso(todayIso) ?? ''
                      )
                    ? 'Open working day'
                    : 'Regular weekly off'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setWeekAnchorDate(todayIso);
                setActiveTab('weekly');
              }}
              className="rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-left hover:bg-white/15 transition-colors cursor-pointer"
            >
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                This Week
              </div>
              <div className="mt-1 font-display text-xl font-extrabold text-white">
                {thisWeekBookingsCount} Scheduled
              </div>
              <div className="mt-0.5 text-[11px] text-slate-300">
                Mon–Sun weekly view
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('hours')}
              className="rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-left hover:bg-white/15 transition-colors cursor-pointer"
            >
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                Available Hours
              </div>
              <div className="mt-1 font-display text-base sm:text-lg font-extrabold text-white truncate">
                {workerProfile.workingHours}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-300 truncate">
                {workerProfile.workingDays.length} days ·{' '}
                {workerProfile.availableSlotIds.length} active slots
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('blocked')}
              className="rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-left hover:bg-white/15 transition-colors cursor-pointer"
            >
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                Blocked Dates
              </div>
              <div className="mt-1 font-display text-xl font-extrabold text-white">
                {upcomingBlockedDates.length} Upcoming
              </div>
              <div className="mt-0.5 text-[11px] text-slate-300">
                {upcomingBlockedDates.length > 0
                  ? `Next: ${formatReadableDate(upcomingBlockedDates[0].date)}`
                  : 'No blocked dates'}
              </div>
            </button>
          </div>
        </div>
      </section>

      {/* Main Schedule Content */}
      <main className="flex-1 mx-auto w-full max-w-6xl xl:max-w-7xl px-3.5 xs:px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {actionToast && (
          <div
            role="status"
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs sm:text-sm font-medium ${
              actionToast.tone === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : actionToast.tone === 'warning'
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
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

        {/* Schedule Section Tabs */}
        <nav
          aria-label="My Schedule Views"
          className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3"
        >
          {SCHEDULE_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-pressed={isActive}
                className={`rounded-2xl border p-3.5 sm:p-4 text-left transition-all cursor-pointer ${
                  isActive
                    ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                    : 'border-slate-200/90 bg-white text-slate-800 hover:border-blue-300 hover:bg-blue-50/30'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm sm:text-base font-bold">
                    {tab.label}
                  </span>
                  {tab.id === 'blocked' && upcomingBlockedDates.length > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {upcomingBlockedDates.length}
                    </span>
                  )}
                </div>
                <p
                  className={`mt-1 text-[11px] sm:text-xs ${
                    isActive ? 'text-blue-100' : 'text-slate-500'
                  }`}
                >
                  {tab.subtitle}
                </p>
              </button>
            );
          })}
        </nav>

        {/* =============================================================== */}
        {/* 1. DAILY SCHEDULE                                               */}
        {/* =============================================================== */}
        {activeTab === 'daily' && (
          <section
            aria-labelledby="daily-schedule-heading"
            className="space-y-5"
          >
            {/* Date Navigator & Quick Dates */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 shadow-2xs space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <h2
                    id="daily-schedule-heading"
                    className="font-display text-lg sm:text-xl font-bold text-slate-900"
                  >
                    Daily Schedule — {formatReadableDate(selectedDate)}
                  </h2>
                  <p className="mt-0.5 text-xs sm:text-sm text-slate-600">
                    {selectedDaySummary.activeOrConfirmed} confirmed/active ·{' '}
                    {selectedDaySummary.pending} pending ·{' '}
                    {selectedDaySummary.completed} completed
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedDate((prev) => addDaysToIsoDate(prev, -1))
                    }
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors cursor-pointer"
                  >
                    ← Prev Day
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedDate(todayIso)}
                    className={`rounded-xl px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      selectedDate === todayIso
                        ? 'bg-slate-900 text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:border-blue-300'
                    }`}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedDate((prev) => addDaysToIsoDate(prev, 1))
                    }
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors cursor-pointer"
                  >
                    Next Day →
                  </button>
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => {
                      if (e.target.value) setSelectedDate(e.target.value);
                    }}
                    aria-label="Jump to date in daily schedule"
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs sm:text-sm text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                  />
                </div>
              </div>

              {/* Quick Dates Row */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-100">
                <div className="flex flex-wrap gap-2">
                  {quickDates.map((item) => {
                    const active = selectedDate === item.iso;
                    const dayBlocked = blockedDateMap.has(item.iso);
                    return (
                      <button
                        key={item.iso}
                        type="button"
                        onClick={() => setSelectedDate(item.iso)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-blue-600 text-white'
                            : 'border border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-300'
                        }`}
                      >
                        <span>
                          {item.title} ({item.subtitle})
                        </span>
                        {dayBlocked && (
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                              active
                                ? 'bg-white/20 text-white'
                                : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            Blocked
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeCancelledInTimeline}
                    onChange={(e) =>
                      setIncludeCancelledInTimeline(e.target.checked)
                    }
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>Show cancelled / declined</span>
                </label>
              </div>

              {/* Day Availability Status Banner */}
              <div
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs sm:text-sm ${
                  selectedDayAvailability.isBlocked
                    ? 'border-rose-200 bg-rose-50/80 text-rose-900'
                    : !selectedDayAvailability.isWorkingDay
                      ? 'border-amber-200 bg-amber-50/70 text-amber-900'
                      : !workerProfile.isAvailable
                        ? 'border-slate-300 bg-slate-100 text-slate-800'
                        : 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="font-semibold">
                    {selectedDayAvailability.isBlocked
                      ? `Date Blocked — ${selectedDayAvailability.blockedEntry?.reason || 'Marked Unavailable'}`
                      : !selectedDayAvailability.isWorkingDay
                        ? `Weekly Off Day (${selectedDayAvailability.weekday})`
                        : !workerProfile.isAvailable
                          ? 'Global Status: Currently Unavailable'
                          : `Working Day (${selectedDayAvailability.weekday}) · ${workerProfile.workingHours}`}
                  </div>
                  <p className="text-xs opacity-90">
                    {selectedDayAvailability.isBlocked
                      ? 'Customers cannot book new jobs on this blocked date.'
                      : !selectedDayAvailability.isWorkingDay
                        ? 'This weekday is currently unchecked in your Available Hours.'
                        : `${workerProfile.availableSlotIds.length} of ${TIME_SLOT_OPTIONS.length} booking time slots enabled.`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {selectedDate >= todayIso && (
                    <button
                      type="button"
                      onClick={() => handleToggleDateBlock(selectedDate)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        selectedDayAvailability.isBlocked
                          ? 'bg-white border border-rose-200 text-rose-700 hover:bg-rose-100'
                          : 'bg-rose-600 text-white hover:bg-rose-700'
                      }`}
                    >
                      {selectedDayAvailability.isBlocked
                        ? 'Unblock This Date'
                        : 'Block This Date'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveTab('hours')}
                    className="rounded-lg border border-black/10 bg-white/80 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-white transition-colors cursor-pointer"
                  >
                    Edit Hours
                  </button>
                </div>
              </div>
            </div>

            {/* Slot-by-Slot Timeline */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 shadow-2xs space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base sm:text-lg font-bold text-slate-900">
                  Time Slot Timeline
                </h3>
                <span className="text-xs text-slate-500">
                  {selectedDayBookings.length}{' '}
                  {selectedDayBookings.length === 1 ? 'booking' : 'bookings'} on{' '}
                  {formatReadableDate(selectedDate)}
                </span>
              </div>

              <div className="space-y-3">
                {TIME_SLOT_OPTIONS.map((slot) => {
                  const slotBookings = selectedDayBookings.filter(
                    (bk) => bk.timeSlot === slot.label
                  );
                  const slotEnabled = isSlotEnabledForWorker(
                    workerProfile,
                    slot.id
                  );
                  const activeCount = slotBookings.filter(
                    (bk) =>
                      bk.status === 'Accepted' || bk.status === 'In Progress'
                  ).length;

                  return (
                    <div
                      key={slot.id}
                      className={`rounded-xl border p-3.5 sm:p-4 transition-colors ${
                        slotBookings.length > 0
                          ? 'border-blue-200/90 bg-blue-50/25'
                          : selectedDayAvailability.isBlocked || !slotEnabled
                            ? 'border-slate-200/70 bg-slate-50/70'
                            : 'border-slate-200/90 bg-white'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-200/70">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white">
                            {slot.label}
                          </span>
                          <span className="text-xs font-semibold text-slate-600">
                            {slot.period}
                          </span>
                          {activeCount > 1 && (
                            <span className="rounded-full bg-amber-100 border border-amber-300 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                              ⚠ {activeCount} Overlapping Active Jobs
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {selectedDayAvailability.isBlocked ? (
                            <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                              Day Blocked
                            </span>
                          ) : !slotEnabled ? (
                            <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                              Disabled in Available Hours
                            </span>
                          ) : !selectedDayAvailability.isWorkingDay ? (
                            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                              Weekly Off Day
                            </span>
                          ) : slotBookings.length === 0 ? (
                            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                              Open Slot
                            </span>
                          ) : (
                            <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-bold text-blue-800">
                              {slotBookings.length}{' '}
                              {slotBookings.length === 1 ? 'Job' : 'Jobs'}
                            </span>
                          )}
                        </div>
                      </div>

                      {slotBookings.length > 0 ? (
                        <div className="mt-3 space-y-2.5">
                          {slotBookings.map((job) => {
                            const timing = getBookingTimingInfo(job, now);
                            const customer = findCustomerForBooking(
                              job,
                              customers
                            );
                            const contact = getCustomerContactInfo(
                              job,
                              customer
                            );
                            const conflicts = findScheduleConflicts(
                              job,
                              workerBookings
                            );

                            return (
                              <article
                                key={job.id}
                                className="rounded-xl border border-slate-200 bg-white p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                              >
                                <div className="space-y-1 min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span
                                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE_STYLES[job.status]}`}
                                    >
                                      {job.status}
                                    </span>
                                    <span className="font-mono text-xs text-slate-500">
                                      {job.id}
                                    </span>
                                    <span className="text-xs font-medium text-blue-700">
                                      {timing.countdownLabel}
                                    </span>
                                    {conflicts.length > 0 && (
                                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                                        Conflict ({conflicts.length})
                                      </span>
                                    )}
                                  </div>
                                  <h4 className="font-display text-sm sm:text-base font-bold text-slate-900">
                                    {job.serviceTitle}
                                  </h4>
                                  <p className="text-xs text-slate-600">
                                    <strong className="text-slate-800">
                                      {contact.name}
                                    </strong>
                                    {contact.phone
                                      ? ` · +91 ${contact.phone}`
                                      : ''}{' '}
                                    · {job.location}
                                  </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 shrink-0">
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
                                    Details
                                  </button>
                                  {renderBookingActions(job)}
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="mt-2.5 text-xs text-slate-500">
                          {selectedDayAvailability.isBlocked
                            ? 'This date is blocked — no new bookings accepted.'
                            : !slotEnabled
                              ? 'Slot disabled in Set Available Hours.'
                              : 'No bookings scheduled in this window.'}
                        </p>
                      )}
                    </div>
                  );
                })}

                {/* Custom / Non-standard time slot bookings if any */}
                {selectedDaySummary.customSlotBookings.length > 0 && (
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-2.5">
                    <div className="text-xs font-bold uppercase tracking-wider text-indigo-800">
                      Other Scheduled Time Windows
                    </div>
                    {selectedDaySummary.customSlotBookings.map((job) => (
                      <article
                        key={job.id}
                        className="rounded-xl border border-slate-200 bg-white p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-lg bg-slate-900 px-2 py-0.5 text-xs font-semibold text-white">
                              {job.timeSlot}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${STATUS_BADGE_STYLES[job.status]}`}
                            >
                              {job.status}
                            </span>
                            <span className="font-mono text-xs text-slate-500">
                              {job.id}
                            </span>
                          </div>
                          <div className="font-display text-sm font-bold text-slate-900">
                            {job.serviceTitle}
                          </div>
                          <div className="text-xs text-slate-600">
                            {job.customerName} · {job.location}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setInspectorState({
                                bookingId: job.id,
                                tab: 'overview',
                              })
                            }
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 cursor-pointer"
                          >
                            Details
                          </button>
                          {renderBookingActions(job)}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* =============================================================== */}
        {/* 2. WEEKLY SCHEDULE                                              */}
        {/* =============================================================== */}
        {activeTab === 'weekly' && (
          <section
            aria-labelledby="weekly-schedule-heading"
            className="space-y-5"
          >
            {/* Week Header & Stats */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 shadow-2xs space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <h2
                    id="weekly-schedule-heading"
                    className="font-display text-lg sm:text-xl font-bold text-slate-900"
                  >
                    Weekly Schedule ({weekDays[0]?.shortLabel} –{' '}
                    {weekDays[6]?.shortLabel})
                  </h2>
                  <p className="mt-0.5 text-xs sm:text-sm text-slate-600">
                    {weeklyStats.total} scheduled{' '}
                    {weeklyStats.total === 1 ? 'job' : 'jobs'} ·{' '}
                    {weeklyStats.workingInWeek} working days ·{' '}
                    {weeklyStats.blockedInWeek} blocked
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setWeekAnchorDate((prev) => addDaysToIsoDate(prev, -7))
                    }
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors cursor-pointer"
                  >
                    ← Prev Week
                  </button>
                  <button
                    type="button"
                    onClick={() => setWeekAnchorDate(todayIso)}
                    className={`rounded-xl px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      weekStartIso === currentWeekStartIso
                        ? 'bg-slate-900 text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:border-blue-300'
                    }`}
                  >
                    This Week
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setWeekAnchorDate((prev) => addDaysToIsoDate(prev, 7))
                    }
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors cursor-pointer"
                  >
                    Next Week →
                  </button>
                  <input
                    type="date"
                    value={weekAnchorDate}
                    onChange={(e) => {
                      if (e.target.value) setWeekAnchorDate(e.target.value);
                    }}
                    aria-label="Jump to week containing date"
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs sm:text-sm text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2 border-t border-slate-100">
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                  <div className="text-[11px] font-medium text-slate-500">
                    Total Jobs
                  </div>
                  <div className="mt-0.5 font-display text-lg font-bold text-slate-900">
                    {weeklyStats.total}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                  <div className="text-[11px] font-medium text-slate-500">
                    Confirmed / Active
                  </div>
                  <div className="mt-0.5 font-display text-lg font-bold text-emerald-700">
                    {weeklyStats.confirmed}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                  <div className="text-[11px] font-medium text-slate-500">
                    Pending Requests
                  </div>
                  <div className="mt-0.5 font-display text-lg font-bold text-amber-700">
                    {weeklyStats.pending}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                  <div className="text-[11px] font-medium text-slate-500">
                    Completed
                  </div>
                  <div className="mt-0.5 font-display text-lg font-bold text-teal-700">
                    {weeklyStats.completed}
                  </div>
                </div>
                <div className="col-span-2 sm:col-span-1 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                  <div className="text-[11px] font-medium text-slate-500">
                    Week Earnings
                  </div>
                  <div className="mt-0.5 font-display text-lg font-bold text-emerald-700">
                    {formatInr(weeklyStats.earned)}
                  </div>
                </div>
              </div>
            </div>

            {/* 7-Day Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-3">
              {weekDays.map((day) => {
                const isToday = day.iso === todayIso;
                const isPast = day.iso < todayIso;
                const blockedEntry = blockedDateMap.get(day.iso);
                const isWorkingDay = workerProfile.workingDays.includes(
                  day.weekday
                );
                const dayJobs = workerBookings
                  .filter(
                    (bk) =>
                      bk.date === day.iso &&
                      bk.status !== 'Cancelled' &&
                      bk.status !== 'Declined'
                  )
                  .sort((a, b) => {
                    const startA =
                      getBookingTimingInfo(a, now).start?.getTime() ??
                      Number.MAX_SAFE_INTEGER;
                    const startB =
                      getBookingTimingInfo(b, now).start?.getTime() ??
                      Number.MAX_SAFE_INTEGER;
                    return startA - startB;
                  });

                return (
                  <div
                    key={day.iso}
                    className={`flex flex-col justify-between rounded-2xl border p-3.5 shadow-2xs transition-all ${
                      isToday
                        ? 'border-blue-500 bg-blue-50/30 ring-2 ring-blue-500/15'
                        : blockedEntry
                          ? 'border-rose-200 bg-rose-50/40'
                          : isWorkingDay
                            ? 'border-slate-200/90 bg-white'
                            : 'border-slate-200/80 bg-slate-50/80'
                    }`}
                  >
                    <div className="space-y-3">
                      {/* Day Header */}
                      <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-200/70">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-display text-sm font-bold text-slate-900">
                              {day.weekday}
                            </span>
                            {isToday && (
                              <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                                Today
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500">
                            {day.shortLabel}
                          </div>
                        </div>

                        {blockedEntry ? (
                          <span className="rounded-full bg-rose-100 border border-rose-200 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                            Blocked
                          </span>
                        ) : isWorkingDay ? (
                          <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                            Open
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                            Off
                          </span>
                        )}
                      </div>

                      {blockedEntry && (
                        <div className="rounded-lg bg-rose-100/70 px-2.5 py-1.5 text-[11px] font-medium text-rose-800">
                          {blockedEntry.reason || 'Unavailable'}
                        </div>
                      )}

                      {/* Day Bookings List */}
                      {dayJobs.length > 0 ? (
                        <div className="space-y-2">
                          {dayJobs.map((job) => (
                            <button
                              key={job.id}
                              type="button"
                              onClick={() =>
                                setInspectorState({
                                  bookingId: job.id,
                                  tab: 'overview',
                                })
                              }
                              className="w-full rounded-xl border border-slate-200/90 bg-white p-2.5 text-left hover:border-blue-300 hover:shadow-2xs transition-all cursor-pointer space-y-1"
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[10px] font-bold text-slate-700 truncate">
                                  {job.timeSlot.split('–')[0]?.trim()}
                                </span>
                                <span
                                  className={`rounded-full border px-1.5 py-0.5 text-[9px] font-bold ${STATUS_BADGE_STYLES[job.status]}`}
                                >
                                  {job.status}
                                </span>
                              </div>
                              <div className="text-xs font-semibold text-slate-900 line-clamp-1">
                                {job.serviceTitle}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate">
                                {job.customerName}
                              </div>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="py-4 text-center text-[11px] text-slate-400">
                          {blockedEntry
                            ? 'No bookings'
                            : isWorkingDay
                              ? 'No jobs yet'
                              : 'Weekly off'}
                        </div>
                      )}
                    </div>

                    {/* Day Footer Actions */}
                    <div className="mt-3 pt-2.5 border-t border-slate-200/70 flex items-center justify-between gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDate(day.iso);
                          setActiveTab('daily');
                        }}
                        className="text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
                      >
                        Daily View →
                      </button>

                      {!isPast && (
                        <button
                          type="button"
                          onClick={() => handleToggleDateBlock(day.iso)}
                          className={`rounded-lg px-2 py-1 text-[10px] font-semibold transition-colors cursor-pointer ${
                            blockedEntry
                              ? 'bg-rose-100 text-rose-700 hover:bg-rose-200'
                              : 'border border-slate-200 bg-white text-slate-600 hover:border-rose-300 hover:text-rose-700'
                          }`}
                        >
                          {blockedEntry ? 'Unblock' : 'Block'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* =============================================================== */}
        {/* 3. SET AVAILABLE HOURS                                          */}
        {/* =============================================================== */}
        {activeTab === 'hours' && (
          <section
            aria-labelledby="available-hours-heading"
            className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 lg:p-7 shadow-2xs"
          >
            <div className="border-b border-slate-100 pb-4">
              <h2
                id="available-hours-heading"
                className="font-display text-lg sm:text-xl font-bold text-slate-900"
              >
                Set Available Hours &amp; Working Days
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-600">
                Choose the days of the week you work, your daily service window,
                and which customer booking slots are open.
              </p>
            </div>

            <form
              onSubmit={handleSaveAvailableHours}
              noValidate
              className="mt-5 space-y-6"
            >
              {/* Working Days */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-sm font-semibold text-slate-900">
                      1. Weekly Working Days{' '}
                      <span className="text-red-500">*</span>
                    </span>
                    <p className="text-xs text-slate-500">
                      Select the days you normally accept service requests.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setWorkingDays(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
                        setHoursError(null);
                      }}
                      className="font-semibold text-blue-600 hover:underline cursor-pointer"
                    >
                      Mon–Fri
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() => {
                        setWorkingDays([
                          'Mon',
                          'Tue',
                          'Wed',
                          'Thu',
                          'Fri',
                          'Sat',
                        ]);
                        setHoursError(null);
                      }}
                      className="font-semibold text-blue-600 hover:underline cursor-pointer"
                    >
                      Mon–Sat
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() => {
                        setWorkingDays([...WORKER_WORKING_DAYS]);
                        setHoursError(null);
                      }}
                      className="font-semibold text-blue-600 hover:underline cursor-pointer"
                    >
                      All 7 Days
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {WORKER_WORKING_DAYS.map((day) => {
                    const active = workingDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => handleToggleWorkingDay(day)}
                        aria-pressed={active}
                        className={`rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                          active
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'border border-slate-200 bg-white text-slate-600 hover:border-blue-300'
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Daily Working Hours Window */}
              <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/60 p-4">
                <div>
                  <span className="text-sm font-semibold text-slate-900">
                    2. Daily Working Hours Window{' '}
                    <span className="text-red-500">*</span>
                  </span>
                  <p className="text-xs text-slate-500">
                    Pick a preset, choose custom start/end times, or enter a
                    custom label shown on your profile.
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {WORKER_WORKING_HOURS_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setWorkingHours(preset);
                        const parsed = parseWorkingHoursWindow(preset);
                        if (parsed) {
                          setWindowStart(parsed.start);
                          setWindowEnd(parsed.end);
                        }
                        setHoursError(null);
                      }}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                        workingHours === preset
                          ? 'bg-slate-900 text-white'
                          : 'border border-slate-200 bg-white text-slate-600 hover:border-blue-300'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label
                      htmlFor="schedule-start-time"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Start Time
                    </label>
                    <select
                      id="schedule-start-time"
                      value={windowStart}
                      onChange={(e) =>
                        handleTimeSelectChange(e.target.value, windowEnd)
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                    >
                      {WORKING_HOUR_TIME_OPTIONS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="schedule-end-time"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      End Time
                    </label>
                    <select
                      id="schedule-end-time"
                      value={windowEnd}
                      onChange={(e) =>
                        handleTimeSelectChange(windowStart, e.target.value)
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                    >
                      {WORKING_HOUR_TIME_OPTIONS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="schedule-hours-label"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Displayed Hours Label
                    </label>
                    <input
                      id="schedule-hours-label"
                      type="text"
                      value={workingHours}
                      onChange={(e) => {
                        setWorkingHours(e.target.value);
                        setHoursError(null);
                      }}
                      placeholder="e.g., 8:00 AM – 8:00 PM"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                    />
                  </div>
                </div>
              </div>

              {/* Bookable Customer Time Slots */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-sm font-semibold text-slate-900">
                      3. Open Booking Time Slots ({availableSlotIds.length}/
                      {TIME_SLOT_OPTIONS.length})
                    </span>
                    <p className="text-xs text-slate-500">
                      Customers can only pick enabled slots when booking you.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setAvailableSlotIds(
                          TIME_SLOT_OPTIONS.map((s) => s.id)
                        );
                        setHoursError(null);
                      }}
                      className="font-semibold text-blue-600 hover:underline cursor-pointer"
                    >
                      All Slots
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAvailableSlotIds(['slot-1', 'slot-2', 'slot-3']);
                        setHoursError(null);
                      }}
                      className="font-semibold text-blue-600 hover:underline cursor-pointer"
                    >
                      Daytime Only
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAvailableSlotIds(['slot-1', 'slot-4', 'slot-5']);
                        setHoursError(null);
                      }}
                      className="font-semibold text-blue-600 hover:underline cursor-pointer"
                    >
                      Morning &amp; Evening
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {TIME_SLOT_OPTIONS.map((slot) => {
                    const enabled = availableSlotIds.includes(slot.id);
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => handleToggleSlotId(slot.id)}
                        aria-pressed={enabled}
                        className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition-all cursor-pointer ${
                          enabled
                            ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-600/15'
                            : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
                        }`}
                      >
                        <div>
                          <div
                            className={`text-xs sm:text-sm font-semibold ${
                              enabled ? 'text-blue-800' : 'text-slate-600'
                            }`}
                          >
                            {slot.label}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {slot.period}
                          </div>
                        </div>
                        <span
                          className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold ${
                            enabled
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-slate-300 bg-white text-transparent'
                          }`}
                        >
                          ✓
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Same-day / Urgent visits toggle */}
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    Same-Day &amp; Urgent Requests
                  </div>
                  <p className="text-xs text-slate-500">
                    Show an &ldquo;Urgent / Same-Day Visits&rdquo; badge on your
                    profile for neighbors needing quick help.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={emergencyAvailable}
                  onClick={() => setEmergencyAvailable((prev) => !prev)}
                  className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer ${
                    emergencyAvailable ? 'bg-emerald-600' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform mt-0.5 ${
                      emergencyAvailable ? 'translate-x-5.5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              {hoursError && (
                <p
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
                >
                  {hoursError}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-slate-100">
                <button
                  type="submit"
                  className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 shadow-xs transition-colors cursor-pointer"
                >
                  Save Available Hours
                </button>
              </div>
            </form>
          </section>
        )}

        {/* =============================================================== */}
        {/* 4. BLOCK UNAVAILABLE DATES                                      */}
        {/* =============================================================== */}
        {activeTab === 'blocked' && (
          <section
            aria-labelledby="block-dates-heading"
            className="grid grid-cols-1 lg:grid-cols-12 gap-6"
          >
            {/* Left: Block Dates Form */}
            <div className="lg:col-span-5 rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 shadow-2xs space-y-5">
              <div>
                <h2
                  id="block-dates-heading"
                  className="font-display text-lg sm:text-xl font-bold text-slate-900"
                >
                  Block Unavailable Dates
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-slate-600">
                  Block days you are on leave, traveling, or unavailable.
                  Customers will see these dates as unavailable when booking.
                </p>
              </div>

              <form
                onSubmit={handleBlockDatesSubmit}
                noValidate
                className="space-y-4"
              >
                {/* Single vs Range Toggle */}
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setBlockMode('single');
                      setBlockError(null);
                    }}
                    className={`rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer ${
                      blockMode === 'single'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Single Date
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBlockMode('range');
                      if (blockEndDate < blockStartDate) {
                        setBlockEndDate(addDaysToIsoDate(blockStartDate, 1));
                      }
                      setBlockError(null);
                    }}
                    className={`rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer ${
                      blockMode === 'range'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Date Range
                  </button>
                </div>

                {/* Quick Pickers */}
                <div className="flex flex-wrap gap-1.5">
                  {quickDates.slice(0, 3).map((item) => (
                    <button
                      key={item.iso}
                      type="button"
                      onClick={() => {
                        setBlockMode('single');
                        setBlockStartDate(item.iso);
                        setBlockError(null);
                      }}
                      className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-blue-300 cursor-pointer"
                    >
                      {item.title} ({item.subtitle})
                    </button>
                  ))}
                </div>

                <div
                  className={`grid gap-3 ${
                    blockMode === 'range' ? 'grid-cols-1 sm:grid-cols-2' : ''
                  }`}
                >
                  <div>
                    <label
                      htmlFor="block-start-date"
                      className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5"
                    >
                      {blockMode === 'range' ? 'From Date' : 'Select Date'}
                    </label>
                    <input
                      id="block-start-date"
                      type="date"
                      min={todayIso}
                      value={blockStartDate}
                      onChange={(e) => {
                        setBlockStartDate(e.target.value);
                        if (e.target.value > blockEndDate) {
                          setBlockEndDate(e.target.value);
                        }
                        setBlockError(null);
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                    />
                  </div>

                  {blockMode === 'range' && (
                    <div>
                      <label
                        htmlFor="block-end-date"
                        className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5"
                      >
                        To Date
                      </label>
                      <input
                        id="block-end-date"
                        type="date"
                        min={blockStartDate || todayIso}
                        value={blockEndDate}
                        onChange={(e) => {
                          setBlockEndDate(e.target.value);
                          setBlockError(null);
                        }}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                      />
                    </div>
                  )}
                </div>

                {/* Reason */}
                <div>
                  <label
                    htmlFor="block-reason"
                    className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5"
                  >
                    Reason (Optional)
                  </label>
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {BLOCK_REASON_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setBlockReason(preset)}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                          blockReason === preset
                            ? 'bg-slate-900 text-white'
                            : 'border border-slate-200 bg-white text-slate-600 hover:border-blue-300'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                  <input
                    id="block-reason"
                    type="text"
                    maxLength={80}
                    value={blockReason}
                    onChange={(e) => setBlockReason(e.target.value)}
                    placeholder="e.g., Festival leave, out of town..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                  />
                </div>

                {/* Warning if existing bookings overlap */}
                {conflictingBookingsOnBlockDates.length > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-950 space-y-1">
                    <div className="font-bold">
                      ⚠ {conflictingBookingsOnBlockDates.length} existing{' '}
                      {conflictingBookingsOnBlockDates.length === 1
                        ? 'booking'
                        : 'bookings'}{' '}
                      on selected date(s):
                    </div>
                    <ul className="space-y-0.5 text-[11px]">
                      {conflictingBookingsOnBlockDates.slice(0, 3).map((bk) => (
                        <li key={bk.id}>
                          • {bk.formattedDate} ({bk.timeSlot}) —{' '}
                          {bk.serviceTitle} ({bk.status})
                        </li>
                      ))}
                    </ul>
                    <p className="text-[11px] text-amber-800">
                      Blocking prevents new requests; remember to review or
                      update existing bookings above.
                    </p>
                  </div>
                )}

                {blockError && (
                  <p
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700"
                  >
                    {blockError}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 shadow-xs transition-colors cursor-pointer"
                >
                  {blockMode === 'range' && candidateBlockDates.length > 1
                    ? `Block ${candidateBlockDates.length} Selected Dates`
                    : 'Block Selected Date'}
                </button>
              </form>
            </div>

            {/* Right: Upcoming & Past Blocked Dates List */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 shadow-2xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base sm:text-lg font-bold text-slate-900">
                    Upcoming Blocked Dates ({upcomingBlockedDates.length})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Click Unblock to reopen any date for neighborhood bookings.
                  </p>
                </div>
                {pastBlockedDates.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearPastBlockedDates}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-slate-300 hover:text-slate-900 cursor-pointer"
                  >
                    Clear {pastBlockedDates.length} Past Date(s)
                  </button>
                )}
              </div>

              {upcomingBlockedDates.length > 0 ? (
                <div className="space-y-2.5">
                  {upcomingBlockedDates.map((entry: BlockedDateEntry) => {
                    const existingJobsOnDate = workerBookings.filter(
                      (bk) =>
                        bk.date === entry.date &&
                        bk.status !== 'Cancelled' &&
                        bk.status !== 'Declined'
                    );
                    return (
                      <div
                        key={entry.date}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-rose-200/80 bg-rose-50/40 px-4 py-3"
                      >
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-sm font-bold text-slate-900">
                              {formatReadableDate(entry.date)}
                            </span>
                            {entry.date === todayIso && (
                              <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                                Today
                              </span>
                            )}
                            {existingJobsOnDate.length > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedDate(entry.date);
                                  setActiveTab('daily');
                                }}
                                className="rounded-full bg-amber-100 border border-amber-300 px-2 py-0.5 text-[10px] font-bold text-amber-900 hover:bg-amber-200 cursor-pointer"
                              >
                                {existingJobsOnDate.length} existing job(s) →
                              </button>
                            )}
                          </div>
                          <p className="text-xs text-slate-600">
                            {entry.reason || 'Marked unavailable'}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedDate(entry.date);
                              setActiveTab('daily');
                            }}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 cursor-pointer"
                          >
                            View Day
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleDateBlock(entry.date)}
                            className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer"
                          >
                            Unblock
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-8 text-center space-y-1.5">
                  <div className="text-sm font-semibold text-slate-700">
                    No upcoming blocked dates
                  </div>
                  <p className="text-xs text-slate-500">
                    You are open for bookings on all your regular working days (
                    {workerProfile.workingDays.join(', ')}).
                  </p>
                </div>
              )}

              {pastBlockedDates.length > 0 && (
                <div className="pt-3 border-t border-slate-100">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    Past Blocked Dates ({pastBlockedDates.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {pastBlockedDates.map((entry) => (
                      <span
                        key={entry.date}
                        className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] text-slate-600"
                      >
                        {formatReadableDate(entry.date)}
                        {entry.reason ? ` · ${entry.reason}` : ''}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      {/* Booking Request Inspector Modal */}
      {inspectedBooking && (
        <BookingRequestInspectorModal
          booking={inspectedBooking}
          customer={findCustomerForBooking(inspectedBooking, customers)}
          workerProfile={workerProfile}
          workerBookings={workerBookings}
          reviews={reviews}
          initialTab={inspectorState?.tab ?? 'overview'}
          onClose={() => setInspectorState(null)}
          onAcceptBooking={handleAcceptRequest}
          onRejectBooking={(bk) => setRejectTarget(bk)}
          onStartService={(bk) => {
            onUpdateBookingStatus(bk.id, 'In Progress');
            setInspectorState(null);
            setActionToast({
              tone: 'success',
              message: `Job ${bk.id} started and marked In Progress.`,
            });
          }}
          onCompleteBooking={(bk) => {
            setInspectorState(null);
            openCompleteModal(bk);
          }}
          onOpenSupport={(bookingId) => {
            setInspectorState(null);
            onOpenHelpSupport(bookingId);
          }}
        />
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <RejectBookingModal
          booking={rejectTarget}
          onClose={() => setRejectTarget(null)}
          onConfirmReject={handleConfirmReject}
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
    </div>
  );
}
