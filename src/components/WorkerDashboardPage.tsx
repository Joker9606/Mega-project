import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { SITE_CONFIG } from '../config/site';
import { SERVICE_CATEGORIES } from '../data/servicesData';
import {
  formatReadableDate,
  getBookingTimingInfo,
} from '../utils/bookingSchedule';
import {
  findCustomerForBooking,
  normalizeAvailableSlotIds,
  normalizeBlockedDates,
  type BookingRecord,
  type BookingStatus,
  type CustomerSummary,
  type JobProgressStage,
  type ReviewRecord,
  type SavedAddress,
  type StoredAccount,
  type SupportTicketRecord,
  type SupportTicketStatus,
  type WorkerProfile,
  type WorkerProfileDetailsUpdate,
} from '../utils/networkStore';
import { getReviewForBooking } from '../utils/reviews';
import {
  computeWorkerDashboardMetrics,
  formatInr,
} from '../utils/workerStats';
import { ActiveJobsPage } from './ActiveJobsPage';
import { AppHeader } from './AppHeader';
import type { AuthenticatedUser } from './AuthPage';
import {
  BookingRequestInspectorModal,
  findScheduleConflicts,
  getCustomerContactInfo,
  type BookingInspectorTab,
} from './BookingRequestInspectorModal';
import { BookingRequestsPage } from './BookingRequestsPage';
import { CitySelector } from './CitySelector';
import { CompleteJobModal } from './CompleteJobModal';
import { HelpSupportPage, type HelpSupportTab } from './HelpSupportPage';
import { JobStatusModal } from './JobStatusModal';
import { MyBookingsPage } from './MyBookingsPage';
import { MySchedulePage, type ScheduleTab } from './MySchedulePage';
import { RejectBookingModal } from './RejectBookingModal';
import { ReviewsFeedbackPage, type ReviewsTab } from './ReviewsFeedbackPage';
import { RatingDistributionBars, StarRatingDisplay } from './StarRating';
import { useSupportNotifications } from './SupportNotificationContext';
import type {
  ActionResult,
  ContactInfoUpdate,
  PersonalDetailsUpdate,
} from './UserProfilePage';
import {
  WorkerProfilePage,
  type WorkerProfileSectionId,
} from './WorkerProfilePage';

type DashboardSectionFilter =
  | 'all'
  | 'active'
  | 'today'
  | 'pending'
  | 'completed'
  | 'earnings'
  | 'performance';

const SECTION_TABS: { id: DashboardSectionFilter; label: string }[] = [
  { id: 'all', label: 'Overview' },
  { id: 'active', label: 'Active Jobs' },
  { id: 'today', label: "Today's Bookings" },
  { id: 'pending', label: 'Pending Requests' },
  { id: 'completed', label: 'Completed Jobs' },
  { id: 'earnings', label: 'Total Earnings' },
  { id: 'performance', label: 'Performance Statistics' },
];

const STATUS_BADGE_STYLES: Record<BookingStatus, string> = {
  Requested: 'bg-amber-50 text-amber-800 border-amber-200/80',
  Accepted: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  'In Progress': 'bg-blue-50 text-blue-700 border-blue-200/80',
  Completed: 'bg-teal-50 text-teal-700 border-teal-200/80',
  Cancelled: 'bg-rose-50 text-rose-700 border-rose-200/80',
  Declined: 'bg-red-50 text-red-700 border-red-200/80',
};

interface WorkerDashboardPageProps {
  user: AuthenticatedUser;
  account: StoredAccount | null;
  workers: WorkerProfile[];
  customers: CustomerSummary[];
  bookings: BookingRecord[];
  reviews: ReviewRecord[];
  supportTickets: SupportTicketRecord[];
  supportNavigationRequest?: { ticketId: string; nonce: number } | null;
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
  onUpdateBookingEarnings: (bookingId: string, earningsAmount: number) => void;
  onCancelBooking: (bookingId: string, reason: string) => boolean;
  onReplyToReview: (reviewId: string, replyText: string) => boolean;
  onCreateSupportTicket: (ticket: SupportTicketRecord) => boolean;
  onAddSupportFollowUp: (ticketId: string, message: string) => boolean;
  onUpdateSupportTicketStatus: (
    ticketId: string,
    status: SupportTicketStatus,
    resolutionNote?: string
  ) => boolean;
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
  onUpdatePersonalDetails: (
    accountId: string,
    updates: PersonalDetailsUpdate
  ) => void;
  onUpdateContactInfo: (
    accountId: string,
    updates: ContactInfoUpdate
  ) => ActionResult;
  onSaveAddresses: (accountId: string, addresses: SavedAddress[]) => void;
  onChangePassword: (
    accountId: string,
    currentPassword: string,
    newPassword: string
  ) => Promise<ActionResult> | ActionResult;
  onLogout: () => void;
  onOpenInfoDialog: (dialog: 'about' | 'privacy' | 'terms' | 'faq') => void;
}

export function WorkerDashboardPage({
  user,
  account,
  workers,
  customers,
  bookings,
  reviews,
  supportTickets,
  supportNavigationRequest,
  onUpdateBookingStatus,
  onUpdateJobProgress,
  onUpdateBookingEarnings,
  onCancelBooking,
  onReplyToReview,
  onCreateSupportTicket,
  onAddSupportFollowUp,
  onUpdateSupportTicketStatus,
  onUpdateWorkerProfile,
  onUpdateWorkerProfileDetails,
  onUpdateContactInfo,
  onChangePassword,
  onLogout,
  onOpenInfoDialog,
}: WorkerDashboardPageProps) {
  const [activeSection, setActiveSection] =
    useState<DashboardSectionFilter>('all');
  const [showSetupDrawer, setShowSetupDrawer] = useState<boolean>(false);
  const [completedSearch, setCompletedSearch] = useState<string>('');
  const [inspectorState, setInspectorState] = useState<{
    bookingId: string;
    tab: BookingInspectorTab;
  } | null>(null);
  const [rejectTarget, setRejectTarget] = useState<BookingRecord | null>(null);

  // Sub-views (kept strictly scoped to this worker)
  const [showActiveJobsPage, setShowActiveJobsPage] = useState<boolean>(false);
  const [myScheduleTab, setMyScheduleTab] = useState<ScheduleTab | null>(null);
  const [showBookingRequestsPage, setShowBookingRequestsPage] =
    useState<boolean>(false);
  const [showAllJobsPage, setShowAllJobsPage] = useState<boolean>(false);
  const [profileSection, setProfileSection] =
    useState<WorkerProfileSectionId | null>(null);
  const [reviewsScope, setReviewsScope] = useState<{
    tab: ReviewsTab;
    workerId: string;
  } | null>(null);
  const [supportScope, setSupportScope] = useState<{
    tab: HelpSupportTab;
    bookingId: string;
    ticketId?: string;
    nonce?: number;
  } | null>(null);
  const supportNotifications = useSupportNotifications();
  const unreadSupportRepliesCount = supportNotifications?.unreadCount ?? 0;

  // Status update & completion modals
  const [statusModalBooking, setStatusModalBooking] =
    useState<BookingRecord | null>(null);
  const [completeModalBooking, setCompleteModalBooking] =
    useState<BookingRecord | null>(null);

  // Edit earnings modal state (for already-completed jobs)
  const [earningsModalBooking, setEarningsModalBooking] = useState<{
    booking: BookingRecord;
    mode: 'complete' | 'edit';
  } | null>(null);
  const [earningsInput, setEarningsInput] = useState<string>('');
  const [earningsError, setEarningsError] = useState<string | null>(null);

  const [actionToast, setActionToast] = useState<{
    tone: 'success' | 'info';
    message: string;
  } | null>(null);

  // Live clock tick so today's slot indicators stay current
  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!supportNavigationRequest) return;
    setShowActiveJobsPage(false);
    setMyScheduleTab(null);
    setShowBookingRequestsPage(false);
    setShowAllJobsPage(false);
    setProfileSection(null);
    setReviewsScope(null);
    setSupportScope({
      tab: 'tickets',
      bookingId: '',
      ticketId: supportNavigationRequest.ticketId,
      nonce: supportNavigationRequest.nonce,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [supportNavigationRequest?.nonce]);

  const workerProfile = useMemo<WorkerProfile>(() => {
    const found = workers.find((w) => w.id === user.id);
    if (found) return found;
    return {
      id: user.id,
      name: user.name || user.identifier,
      city: user.city,
      serviceCategoryIds: account?.serviceCategoryIds ?? [],
      serviceDetails: account?.serviceDetails ?? '',
      isAvailable: account?.isAvailable ?? true,
      isBlocked: Boolean(account?.isBlocked),
      workerApprovalStatus: account?.workerApprovalStatus ?? 'Approved',
      workerApprovalNote: account?.workerApprovalNote,
      isVerifiedByAdmin: Boolean(account?.isVerifiedByAdmin),
      phone: account?.phone ?? '',
      email: account?.email ?? '',
      alternatePhone: account?.alternatePhone,
      whatsappAvailable: account?.whatsappAvailable ?? false,
      preferredContactMethod: account?.preferredContactMethod ?? 'Phone Call',
      bio: account?.bio ?? '',
      skills: account?.skills ?? [],
      experienceYears: account?.experienceYears,
      languages: account?.languages ?? [],
      serviceAreas: account?.serviceAreas ?? [],
      workingDays: account?.workingDays ?? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      workingHours: account?.workingHours ?? '8:00 AM – 8:00 PM',
      availableSlotIds: normalizeAvailableSlotIds(account?.availableSlotIds),
      blockedDates: normalizeBlockedDates(account?.blockedDates),
      startingRate: account?.startingRate,
      toolsAvailable: account?.toolsAvailable ?? false,
      emergencyAvailable: account?.emergencyAvailable ?? false,
      isAadhaarVerified: Boolean(account?.aadhaarLast4),
      joinedAt: account?.createdAt ?? '',
      avatarTone: account?.avatarTone ?? 'blue',
    };
  }, [account, user.city, user.id, user.identifier, user.name, workers]);

  const workerBookings = useMemo(
    () => bookings.filter((bk) => bk.workerId === user.id),
    [bookings, user.id]
  );

  const metrics = useMemo(
    () => computeWorkerDashboardMetrics(user.id, bookings, reviews, now),
    [bookings, now, reviews, user.id]
  );

  const openSupportTicketCount = useMemo(
    () =>
      supportTickets.filter(
        (t) =>
          (t.userId === user.id || t.userIdentifier === user.identifier) &&
          (t.status === 'Open' || t.status === 'Under Review')
      ).length,
    [supportTickets, user.id, user.identifier]
  );

  const workerReviewsCount = useMemo(
    () => reviews.filter((rev) => rev.workerId === user.id).length,
    [reviews, user.id]
  );

  const assignedActiveJobs = useMemo(
    () =>
      workerBookings
        .filter((bk) => bk.status === 'In Progress' || bk.status === 'Accepted')
        .sort((a, b) => {
          if (a.status !== b.status) {
            if (a.status === 'In Progress') return -1;
            if (b.status === 'In Progress') return 1;
          }
          const startA =
            getBookingTimingInfo(a, now).start?.getTime() ??
            Number.MAX_SAFE_INTEGER;
          const startB =
            getBookingTimingInfo(b, now).start?.getTime() ??
            Number.MAX_SAFE_INTEGER;
          return startA - startB;
        }),
    [now, workerBookings]
  );

  const filteredCompletedJobs = useMemo(() => {
    const q = completedSearch.trim().toLowerCase();
    if (!q) return metrics.completedJobs;
    return metrics.completedJobs.filter(
      (job) =>
        job.id.toLowerCase().includes(q) ||
        job.serviceTitle.toLowerCase().includes(q) ||
        job.customerName.toLowerCase().includes(q) ||
        job.location.toLowerCase().includes(q) ||
        job.categoryName.toLowerCase().includes(q)
    );
  }, [completedSearch, metrics.completedJobs]);

  const inspectedBooking = useMemo(
    () =>
      inspectorState
        ? workerBookings.find((bk) => bk.id === inspectorState.bookingId) ??
          null
        : null,
    [inspectorState, workerBookings]
  );

  const displayName = workerProfile.name || user.identifier;
  const formattedToday = formatReadableDate(metrics.todayIso);

  const openEarningsModal = (
    booking: BookingRecord,
    mode: 'complete' | 'edit'
  ) => {
    if (mode === 'complete') {
      setCompleteModalBooking(booking);
      return;
    }
    setEarningsModalBooking({ booking, mode });
    setEarningsInput(
      typeof booking.earningsAmount === 'number'
        ? String(booking.earningsAmount)
        : ''
    );
    setEarningsError(null);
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
    setActionToast({
      tone: 'success',
      message:
        typeof payload.earningsAmount === 'number'
          ? `Job ${payload.bookingId} completed and ${formatInr(payload.earningsAmount)} added to Total Earnings.`
          : `Job ${payload.bookingId} marked as Completed.`,
    });
  };

  const handleSaveEarningsModal = (e: FormEvent) => {
    e.preventDefault();
    if (!earningsModalBooking) return;

    const trimmed = earningsInput.trim();
    if (trimmed === '') {
      setEarningsError(
        'Please enter how much you took from the customer (e.g. 450).'
      );
      return;
    }
    const numeric = Number(trimmed);
    if (!Number.isFinite(numeric) || numeric < 0 || numeric > 1_000_000) {
      setEarningsError(
        'Enter a valid non-negative amount in rupees (e.g. 450).'
      );
      return;
    }
    const parsedAmount = Math.round(numeric);

    const { booking } = earningsModalBooking;
    onUpdateBookingEarnings(booking.id, parsedAmount);
    setActionToast({
      tone: 'success',
      message: `Amount collected updated to ${formatInr(parsedAmount)} for job ${booking.id}.`,
    });
    setEarningsModalBooking(null);
  };

  const handleAcceptRequest = (booking: BookingRecord, note?: string) => {
    onUpdateBookingStatus(booking.id, 'Accepted', undefined, { note });
    setInspectorState(null);
    setActionToast({
      tone: 'success',
      message: `Request ${booking.id} accepted for ${booking.formattedDate} (${booking.timeSlot}).`,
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

  const handleResetSubViews = () => {
    setShowActiveJobsPage(false);
    setMyScheduleTab(null);
    setShowBookingRequestsPage(false);
    setShowAllJobsPage(false);
    setProfileSection(null);
    setReviewsScope(null);
    setSupportScope(null);
  };

  const openActiveJobs = () => {
    handleResetSubViews();
    setShowActiveJobsPage(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openMySchedule = (tab: ScheduleTab = 'daily') => {
    handleResetSubViews();
    setMyScheduleTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openProfileSection = (section: WorkerProfileSectionId = 'profile') => {
    handleResetSubViews();
    setProfileSection(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Dedicated Worker Sub-Views (always return to WorkerDashboardPage)
  if (showActiveJobsPage) {
    return (
      <ActiveJobsPage
        user={user}
        workerProfile={workerProfile}
        bookings={bookings}
        customers={customers}
        reviews={reviews}
        onBack={() => setShowActiveJobsPage(false)}
        onOpenMySchedule={() => openMySchedule('daily')}
        onOpenBookingRequests={() => {
          handleResetSubViews();
          setShowBookingRequestsPage(true);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenAllJobs={() => {
          handleResetSubViews();
          setShowAllJobsPage(true);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenReviews={() => {
          handleResetSubViews();
          setReviewsScope({ tab: 'feedback', workerId: user.id });
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenHelpSupport={(bookingId) => {
          handleResetSubViews();
          setSupportScope({ tab: 'contact', bookingId: bookingId ?? '' });
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenProfile={
          account ? () => openProfileSection('profile') : undefined
        }
        onLogout={onLogout}
        onUpdateBookingStatus={onUpdateBookingStatus}
        onUpdateJobProgress={onUpdateJobProgress}
      />
    );
  }

  if (myScheduleTab) {
    return (
      <MySchedulePage
        key={myScheduleTab}
        user={user}
        workerProfile={workerProfile}
        bookings={bookings}
        customers={customers}
        reviews={reviews}
        initialTab={myScheduleTab}
        onBack={() => setMyScheduleTab(null)}
        onOpenActiveJobs={openActiveJobs}
        onOpenBookingRequests={() => {
          handleResetSubViews();
          setShowBookingRequestsPage(true);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenAllJobs={() => {
          handleResetSubViews();
          setShowAllJobsPage(true);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenReviews={() => {
          handleResetSubViews();
          setReviewsScope({ tab: 'feedback', workerId: user.id });
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenHelpSupport={(bookingId) => {
          handleResetSubViews();
          setSupportScope({ tab: 'contact', bookingId: bookingId ?? '' });
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenProfile={
          account ? () => openProfileSection('profile') : undefined
        }
        onLogout={onLogout}
        onUpdateBookingStatus={onUpdateBookingStatus}
        onUpdateWorkerProfile={onUpdateWorkerProfile}
        onUpdateWorkerProfileDetails={onUpdateWorkerProfileDetails}
      />
    );
  }

  if (supportScope) {
    return (
      <HelpSupportPage
        key={`${supportScope.tab}-${supportScope.bookingId}-${supportScope.ticketId ?? ''}-${supportScope.nonce ?? 0}`}
        user={user}
        account={account}
        selectedCity={workerProfile.city}
        workers={workers}
        bookings={bookings}
        tickets={supportTickets}
        initialTab={supportScope.tab}
        initialBookingId={supportScope.bookingId}
        initialTicketId={supportScope.ticketId}
        onBack={() => setSupportScope(null)}
        onOpenMyBookings={() => {
          handleResetSubViews();
          setShowAllJobsPage(true);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenReviews={() => {
          handleResetSubViews();
          setReviewsScope({ tab: 'feedback', workerId: user.id });
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenProfile={
          account ? () => openProfileSection('profile') : undefined
        }
        onLogout={onLogout}
        onCreateTicket={onCreateSupportTicket}
        onAddFollowUp={onAddSupportFollowUp}
        onUpdateTicketStatus={onUpdateSupportTicketStatus}
      />
    );
  }

  if (profileSection && account) {
    return (
      <WorkerProfilePage
        key={profileSection}
        account={account}
        bookings={bookings}
        reviews={reviews}
        initialSection={profileSection}
        onBack={() => setProfileSection(null)}
        onOpenMySchedule={() => openMySchedule('hours')}
        onOpenAllJobs={() => {
          handleResetSubViews();
          setShowAllJobsPage(true);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenReviews={() => {
          handleResetSubViews();
          setReviewsScope({ tab: 'feedback', workerId: user.id });
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenHelpSupport={() => {
          handleResetSubViews();
          setSupportScope({ tab: 'contact', bookingId: '' });
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onLogout={onLogout}
        onUpdateWorkerProfileDetails={onUpdateWorkerProfileDetails}
        onUpdateContactInfo={onUpdateContactInfo}
        onChangePassword={onChangePassword}
        onReplyToReview={onReplyToReview}
      />
    );
  }

  if (reviewsScope) {
    return (
      <ReviewsFeedbackPage
        key={`${reviewsScope.tab}-${reviewsScope.workerId}`}
        user={user}
        selectedCity={workerProfile.city}
        bookings={bookings}
        workers={workers}
        reviews={reviews}
        initialTab={reviewsScope.tab}
        initialWorkerId={reviewsScope.workerId}
        onBack={() => setReviewsScope(null)}
        onOpenMyBookings={() => {
          handleResetSubViews();
          setShowAllJobsPage(true);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenProfile={
          account ? () => openProfileSection('profile') : undefined
        }
        onOpenHelpSupport={(opts) => {
          handleResetSubViews();
          setSupportScope({ tab: opts?.tab ?? 'contact', bookingId: '' });
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onLogout={onLogout}
        onSubmitReview={() => false}
        onReplyToReview={onReplyToReview}
      />
    );
  }

  if (showBookingRequestsPage) {
    return (
      <BookingRequestsPage
        user={user}
        workerProfile={workerProfile}
        bookings={bookings}
        customers={customers}
        reviews={reviews}
        onBack={() => setShowBookingRequestsPage(false)}
        onOpenActiveJobs={openActiveJobs}
        onOpenMySchedule={() => openMySchedule('daily')}
        onOpenAllJobs={() => {
          handleResetSubViews();
          setShowAllJobsPage(true);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenReviews={() => {
          handleResetSubViews();
          setReviewsScope({ tab: 'feedback', workerId: user.id });
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenHelpSupport={(bookingId) => {
          handleResetSubViews();
          setSupportScope({ tab: 'contact', bookingId: bookingId ?? '' });
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenProfile={
          account ? () => openProfileSection('profile') : undefined
        }
        onLogout={onLogout}
        onUpdateBookingStatus={onUpdateBookingStatus}
      />
    );
  }

  if (showAllJobsPage) {
    return (
      <MyBookingsPage
        user={user}
        bookings={workerBookings}
        workers={workers}
        customers={customers}
        reviews={reviews}
        onBack={() => setShowAllJobsPage(false)}
        onOpenProfile={
          account ? () => openProfileSection('profile') : undefined
        }
        onOpenHelpSupport={(opts) => {
          handleResetSubViews();
          setSupportScope({
            tab: opts?.tab ?? 'contact',
            bookingId: opts?.bookingId ?? '',
          });
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onLogout={onLogout}
        onUpdateBookingStatus={onUpdateBookingStatus}
        onCancelBooking={onCancelBooking}
        onRescheduleBooking={() => false}
        onSubmitReview={() => false}
        onReplyToReview={onReplyToReview}
      />
    );
  }

  const showActive = activeSection === 'all' || activeSection === 'active';
  const showToday = activeSection === 'all' || activeSection === 'today';
  const showPending = activeSection === 'all' || activeSection === 'pending';
  const showCompleted = activeSection === 'all' || activeSection === 'completed';
  const showEarnings = activeSection === 'all' || activeSection === 'earnings';
  const showPerformance =
    activeSection === 'all' || activeSection === 'performance';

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
            className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
          >
            Start Service
          </button>
          <button
            type="button"
            onClick={() => setStatusModalBooking(booking)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors cursor-pointer"
          >
            Update Status
          </button>
          <button
            type="button"
            onClick={() => openEarningsModal(booking, 'complete')}
            className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 transition-colors cursor-pointer"
          >
            Mark Completed
          </button>
        </>
      );
    }

    if (booking.status === 'In Progress') {
      return (
        <>
          <button
            type="button"
            onClick={() => setStatusModalBooking(booking)}
            className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition-colors cursor-pointer"
          >
            Update Status
          </button>
          <button
            type="button"
            onClick={() => openEarningsModal(booking, 'complete')}
            className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 transition-colors cursor-pointer"
          >
            Mark Completed
          </button>
        </>
      );
    }

    if (booking.status === 'Completed') {
      return (
        <button
          type="button"
          onClick={() => openEarningsModal(booking, 'edit')}
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors cursor-pointer"
        >
          {typeof booking.earningsAmount === 'number'
            ? `Edit Amount (${formatInr(booking.earningsAmount)})`
            : 'Add Amount (₹)'}
        </button>
      );
    }

    return null;
  };

  return (
    <div className="min-h-dvh flex flex-col bg-slate-50 text-slate-900">
      {/* Dedicated Worker Portal Header */}
      <section className="relative bg-slate-900 text-white pb-8 sm:pb-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_75%_at_20%_15%,rgba(37,99,235,0.28),rgba(15,23,42,0.96)_68%,#0f172a_100%)]" />
        </div>

        <AppHeader
          variant="dark"
          navItems={[
            {
              id: 'all-jobs',
              label: 'All Jobs',
              badgeCount: workerBookings.length,
              badgeTone: 'blue',
              onClick: () => {
                setShowAllJobsPage(true);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              },
            },
            {
              id: 'my-reviews',
              label: 'My Reviews',
              badgeCount: workerReviewsCount,
              badgeTone: 'subtle',
              onClick: () => {
                setReviewsScope({ tab: 'feedback', workerId: user.id });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              },
            },
            {
              id: 'help',
              label: 'Help & Support',
              badgeCount:
                unreadSupportRepliesCount > 0
                  ? unreadSupportRepliesCount
                  : openSupportTicketCount,
              badgeTone: unreadSupportRepliesCount > 0 ? 'amber' : 'emerald',
              badgeTitle:
                unreadSupportRepliesCount > 0
                  ? `${unreadSupportRepliesCount} unread reply from Support`
                  : openSupportTicketCount > 0
                    ? `${openSupportTicketCount} open support ticket(s)`
                    : undefined,
              onClick: () => {
                setSupportScope({
                  tab: unreadSupportRepliesCount > 0 ? 'tickets' : 'contact',
                  bookingId: '',
                });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              },
            },
          ]}
          profile={
            account
              ? {
                  displayName,
                  roleLabel: 'Worker',
                  onClick: () => openProfileSection('profile'),
                }
              : undefined
          }
          onLogout={onLogout}
          logoutVariant="translucent"
        />

        {/* Worker Hero Bar */}
        <div className="relative z-10 mx-auto max-w-6xl xl:max-w-7xl px-3.5 xs:px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/20 border border-blue-400/30 px-2.5 py-0.5 text-blue-200">
                  Worker Dashboard
                </span>
                <span className="inline-flex items-center rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-white/85">
                  {user.id}
                </span>
                <span className="text-white/70">· {workerProfile.city}</span>
              </div>

              <h1 className="mt-2 font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                Welcome back, {displayName}
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-slate-300">
                Today is <span className="font-semibold text-white">{formattedToday}</span> · Track today&apos;s bookings, incoming requests, completed jobs, earnings, and performance.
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

          {/* Secondary Quick Action Row */}
          <div className="mt-4 pt-4 border-t border-white/10 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={openActiveJobs}
              className="rounded-xl border border-blue-400/45 bg-blue-600/80 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-blue-600 transition-colors cursor-pointer"
            >
              Active Jobs ({assignedActiveJobs.length})
            </button>

            <button
              type="button"
              onClick={() => openMySchedule('daily')}
              className="rounded-xl border border-blue-400/35 bg-blue-500/20 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-blue-500/30 transition-colors cursor-pointer"
            >
              My Schedule
            </button>

            <button
              type="button"
              onClick={() => setShowSetupDrawer((prev) => !prev)}
              aria-expanded={showSetupDrawer}
              className="rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-white/20 transition-colors cursor-pointer"
            >
              {showSetupDrawer ? 'Hide Service Setup' : 'City & Job Info'}
            </button>
          </div>

          {/* Collapsible Worker City & Locked Job Info */}
          {showSetupDrawer && (
            <div className="mt-5 rounded-2xl border border-white/15 bg-white text-slate-900 p-4 sm:p-5 shadow-xl grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-5">
                <label
                  htmlFor="worker-dashboard-city"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5"
                >
                  Active Service City
                </label>
                <CitySelector
                  id="worker-dashboard-city"
                  value={workerProfile.city}
                  onChange={(city) =>
                    onUpdateWorkerProfile(workerProfile.id, { city })
                  }
                  variant="form"
                />
              </div>
              <div className="md:col-span-7">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Your Registered Job
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                    <svg
                      aria-hidden="true"
                      className="h-3 w-3 text-slate-400"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                    Locked at registration
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
                  {workerProfile.serviceCategoryIds.length > 0 ? (
                    (() => {
                      const catId = workerProfile.serviceCategoryIds[0];
                      const cat = SERVICE_CATEGORIES.find(
                        (item) => item.id === catId
                      );
                      return (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-3 py-1 text-xs font-semibold text-white">
                          {cat?.name ?? catId}
                        </span>
                      );
                    })()
                  ) : (
                    <span className="text-xs text-slate-500">
                      No job selected
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Main Worker Dashboard Content */}
      <main className="flex-1 mx-auto w-full max-w-6xl xl:max-w-7xl px-3.5 xs:px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {account?.workerApprovalStatus === 'Pending' && (
          <div
            role="status"
            className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs sm:text-sm text-amber-900"
          >
            <strong>Approval Pending:</strong> Your worker profile is awaiting
            platform admin review. Once approved, residents in your city will be
            able to book your services.
          </div>
        )}
        {account?.workerApprovalStatus === 'Rejected' && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs sm:text-sm text-rose-900"
          >
            <strong>Profile Not Approved:</strong>{' '}
            {account.workerApprovalNote ||
              'Your worker listing is currently hidden from public directories. Please update your profile or contact platform support.'}
          </div>
        )}

        {/* Action Toast */}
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

        {/* 5 Core KPI Cards */}
        <section
          aria-label="Worker Summary Metrics"
          className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4"
        >
          <button
            type="button"
            onClick={() => setActiveSection('today')}
            className="rounded-2xl border border-slate-200/90 bg-white p-4 text-left shadow-2xs hover:border-blue-300 hover:shadow-sm transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Today&apos;s Bookings
              </span>
              <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
            </div>
            <div className="mt-2 font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
              {metrics.todaysBookings.length}
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {metrics.todaysRemainingCount} remaining ·{' '}
              {metrics.todaysCompletedCount} done
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('pending')}
            className={`rounded-2xl border p-4 text-left shadow-2xs hover:shadow-sm transition-all cursor-pointer ${
              metrics.pendingRequests.length > 0
                ? 'border-amber-300 bg-amber-50/40 hover:border-amber-400'
                : 'border-slate-200/90 bg-white hover:border-blue-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Pending Requests
              </span>
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  metrics.pendingRequests.length > 0
                    ? 'bg-amber-500 animate-pulse'
                    : 'bg-slate-300'
                }`}
              />
            </div>
            <div className="mt-2 font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
              {metrics.pendingRequests.length}
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {metrics.pendingRequests.length > 0
                ? 'Awaiting your accept / decline'
                : 'All requests reviewed'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('completed')}
            className="rounded-2xl border border-slate-200/90 bg-white p-4 text-left shadow-2xs hover:border-blue-300 hover:shadow-sm transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Completed Jobs
              </span>
              <span className="h-2.5 w-2.5 rounded-full bg-teal-600" />
            </div>
            <div className="mt-2 font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
              {metrics.completedJobs.length}
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {metrics.performance.uniqueCustomersCount}{' '}
              {metrics.performance.uniqueCustomersCount === 1
                ? 'customer'
                : 'customers'}{' '}
              served
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('earnings')}
            className="rounded-2xl border border-slate-200/90 bg-white p-4 text-left shadow-2xs hover:border-blue-300 hover:shadow-sm transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Earnings
              </span>
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
            </div>
            <div className="mt-2 font-display text-2xl sm:text-3xl font-extrabold text-emerald-700">
              {formatInr(metrics.earnings.totalEarnings)}
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Today: {formatInr(metrics.earnings.todaysEarnings)}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('performance')}
            className="xs:col-span-2 lg:col-span-1 rounded-2xl border border-slate-200/90 bg-white p-4 text-left shadow-2xs hover:border-blue-300 hover:shadow-sm transition-all cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Performance
              </span>
              <span className="text-xs font-bold text-amber-500">★</span>
            </div>
            <div className="mt-2 font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
              {metrics.performance.ratingSummary.averageRating !== null
                ? `${metrics.performance.ratingSummary.averageRating.toFixed(1)}★`
                : metrics.performance.completionRate !== null
                  ? `${metrics.performance.completionRate}%`
                  : 'New'}
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {metrics.performance.completionRate !== null
                ? `${metrics.performance.completionRate}% completion rate`
                : 'No finalized jobs yet'}
            </p>
          </button>
        </section>

        {/* Section Filter Bar */}
        <nav
          aria-label="Worker Dashboard Sections"
          className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1"
        >
          {SECTION_TABS.map((tab) => {
            const isActive = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSection(tab.id)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Active Jobs */}
        {showActive && (
          <section
            aria-labelledby="active-jobs-heading"
            className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 shadow-2xs space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h2
                    id="active-jobs-heading"
                    className="font-display text-lg sm:text-xl font-bold text-slate-900"
                  >
                    Active Jobs
                  </h2>
                  <span
                    className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-2 text-xs font-bold ${
                      assignedActiveJobs.length > 0
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {assignedActiveJobs.length}
                  </span>
                </div>
                <p className="mt-0.5 text-xs sm:text-sm text-slate-600">
                  Assigned jobs ready to start or in progress. Start service,
                  update live status, or mark completed.
                </p>
              </div>
              <button
                type="button"
                onClick={openActiveJobs}
                className="self-start sm:self-auto text-xs font-semibold text-blue-700 hover:underline underline-offset-4 cursor-pointer"
              >
                Open Active Jobs Workspace →
              </button>
            </div>

            {assignedActiveJobs.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
                {assignedActiveJobs.map((job) => {
                  const timing = getBookingTimingInfo(job, now);
                  const customer = findCustomerForBooking(job, customers);
                  const contact = getCustomerContactInfo(job, customer);
                  const currentStage =
                    job.jobStage ??
                    (job.status === 'In Progress'
                      ? 'Work in Progress'
                      : 'Assigned');
                  return (
                    <article
                      key={job.id}
                      className={`flex flex-col justify-between rounded-xl border p-4 space-y-3 ${
                        job.status === 'In Progress'
                          ? 'border-blue-300 bg-blue-50/25'
                          : 'border-slate-200/90 bg-slate-50/40'
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 border border-slate-200/80">
                                {job.categoryName}
                              </span>
                              <span className="font-mono text-[11px] text-slate-500">
                                {job.id}
                              </span>
                            </div>
                            <h3 className="mt-1.5 font-display text-base font-bold text-slate-900">
                              {job.serviceTitle}
                            </h3>
                          </div>

                          <div className="flex flex-col items-end gap-1 shrink-0">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE_STYLES[job.status]}`}
                            >
                              {job.status === 'In Progress' && (
                                <span
                                  aria-hidden="true"
                                  className="h-1.5 w-1.5 rounded-full bg-blue-600 animate-pulse"
                                />
                              )}
                              <span>{job.status}</span>
                            </span>
                            <span className="text-[10px] font-semibold text-slate-600">
                              {currentStage}
                            </span>
                          </div>
                        </div>

                        <div className="rounded-lg bg-white border border-slate-200/70 p-2.5 text-xs space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-slate-900">
                            <span>
                              {job.formattedDate} · {job.timeSlot}
                            </span>
                            <span className="text-blue-700">
                              {timing.countdownLabel}
                            </span>
                          </div>
                          <div className="text-slate-600">
                            <strong>Customer:</strong> {contact.name}
                            {contact.phone ? ` · +91 ${contact.phone}` : ''}
                          </div>
                          <div className="text-slate-600">
                            <strong>Location:</strong> {job.location}, {job.city}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setInspectorState({
                                bookingId: job.id,
                                tab: 'overview',
                              })
                            }
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors cursor-pointer"
                          >
                            Details
                          </button>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {renderBookingActions(job)}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center text-xs sm:text-sm text-slate-500">
                No assigned active jobs right now. Accept a booking request to
                manage it here.
              </div>
            )}
          </section>
        )}

        {/* 1. Pending Requests */}
        {showPending && (
          <section
            aria-labelledby="pending-requests-heading"
            className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 shadow-2xs space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h2
                    id="pending-requests-heading"
                    className="font-display text-lg sm:text-xl font-bold text-slate-900"
                  >
                    Pending Requests
                  </h2>
                  <span
                    className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-2 text-xs font-bold ${
                      metrics.pendingRequests.length > 0
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {metrics.pendingRequests.length}
                  </span>
                </div>
                <p className="mt-0.5 text-xs sm:text-sm text-slate-600">
                  Incoming customer bookings waiting for your confirmation.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowBookingRequestsPage(true);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="self-start sm:self-auto text-xs font-semibold text-blue-700 hover:underline underline-offset-4 cursor-pointer"
              >
                Open Booking Requests Center →
              </button>
            </div>

            {metrics.pendingRequests.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
                {metrics.pendingRequests.map((req) => {
                  const timing = getBookingTimingInfo(req, now);
                  const customer = findCustomerForBooking(req, customers);
                  const contact = getCustomerContactInfo(req, customer);
                  const conflicts = findScheduleConflicts(req, workerBookings);
                  return (
                    <article
                      key={req.id}
                      className="flex flex-col justify-between rounded-xl border border-amber-200/80 bg-amber-50/30 p-4 space-y-3"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                                New
                              </span>
                              <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 border border-slate-200/80">
                                {req.categoryName}
                              </span>
                              <span className="font-mono text-[11px] text-slate-500">
                                {req.id}
                              </span>
                            </div>
                            <h3 className="mt-1.5 font-display text-base font-bold text-slate-900">
                              {req.serviceTitle}
                            </h3>
                          </div>
                          <span
                            className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE_STYLES[req.status]}`}
                          >
                            {req.status}
                          </span>
                        </div>

                        {conflicts.length > 0 && (
                          <div className="rounded-lg border border-amber-300 bg-amber-100/70 px-2.5 py-1.5 text-[11px] font-medium text-amber-950">
                            ⚠ Overlaps with {conflicts.map((c) => c.id).join(', ')} on{' '}
                            {req.formattedDate}
                          </div>
                        )}

                        <div className="rounded-lg bg-white border border-slate-200/70 p-2.5 text-xs space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-slate-900">
                            <span>
                              {req.formattedDate} · {req.timeSlot}
                            </span>
                            <span className="text-blue-700">
                              {timing.countdownLabel}
                            </span>
                          </div>
                          <div className="text-slate-600">
                            <strong>Customer:</strong> {contact.name}
                            {contact.phone ? ` · +91 ${contact.phone}` : ''}
                          </div>
                          <div className="text-slate-600">
                            <strong>Location:</strong> {req.location}, {req.city}
                          </div>
                          {req.specialInstructions && (
                            <div className="text-slate-600">
                              <strong>Note:</strong> {req.specialInstructions}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-amber-200/60">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setInspectorState({
                                bookingId: req.id,
                                tab: 'customer',
                              })
                            }
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors cursor-pointer"
                          >
                            Customer Details
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setInspectorState({
                                bookingId: req.id,
                                tab: 'location',
                              })
                            }
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors cursor-pointer"
                          >
                            Service Location
                          </button>
                        </div>
                        <div className="flex items-center gap-2">
                          {renderBookingActions(req)}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center text-xs sm:text-sm text-slate-500">
                No pending requests right now. New customer booking requests for{' '}
                <strong className="text-slate-700">{workerProfile.city}</strong>{' '}
                will appear here automatically.
              </div>
            )}
          </section>
        )}

        {/* 2. Today's Bookings */}
        {showToday && (
          <section
            aria-labelledby="todays-bookings-heading"
            className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 shadow-2xs space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h2
                    id="todays-bookings-heading"
                    className="font-display text-lg sm:text-xl font-bold text-slate-900"
                  >
                    Today&apos;s Bookings
                  </h2>
                  <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-blue-50 px-2 text-xs font-bold text-blue-700">
                    {metrics.todaysBookings.length}
                  </span>
                </div>
                <p className="mt-0.5 text-xs sm:text-sm text-slate-600">
                  Schedule for {formattedToday} ({metrics.todaysRemainingCount}{' '}
                  active/upcoming · {metrics.todaysCompletedCount} completed)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => openMySchedule('weekly')}
                  className="text-xs font-semibold text-slate-600 hover:text-blue-700 hover:underline underline-offset-4 cursor-pointer"
                >
                  Weekly View
                </button>
                <button
                  type="button"
                  onClick={() => openMySchedule('hours')}
                  className="text-xs font-semibold text-slate-600 hover:text-blue-700 hover:underline underline-offset-4 cursor-pointer"
                >
                  Set Hours
                </button>
                <button
                  type="button"
                  onClick={() => openMySchedule('blocked')}
                  className="text-xs font-semibold text-rose-700 hover:underline underline-offset-4 cursor-pointer"
                >
                  Block Dates
                </button>
                <button
                  type="button"
                  onClick={() => openMySchedule('daily')}
                  className="text-xs font-semibold text-blue-700 hover:underline underline-offset-4 cursor-pointer"
                >
                  Open My Schedule →
                </button>
              </div>
            </div>

            {metrics.todaysBookings.length > 0 ? (
              <div className="space-y-3">
                {metrics.todaysBookings.map((job) => {
                  const timing = getBookingTimingInfo(job, now);
                  return (
                    <article
                      key={job.id}
                      className="rounded-xl border border-slate-200/90 bg-slate-50/40 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:border-blue-200 transition-colors"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white">
                            {job.timeSlot}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE_STYLES[job.status]}`}
                          >
                            {job.status === 'In Progress' && (
                              <span
                                aria-hidden="true"
                                className="h-1.5 w-1.5 rounded-full bg-blue-600 animate-pulse"
                              />
                            )}
                            <span>{job.status}</span>
                          </span>
                          <span className="text-xs font-medium text-blue-700">
                            {timing.countdownLabel}
                          </span>
                          <span className="font-mono text-xs text-slate-400">
                            {job.id}
                          </span>
                        </div>

                        <h3 className="font-display text-base font-bold text-slate-900">
                          {job.serviceTitle}
                        </h3>

                        <p className="text-xs sm:text-sm text-slate-600">
                          <strong className="text-slate-800">
                            {job.customerName}
                          </strong>{' '}
                          · {job.location}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setInspectorState({
                              bookingId: job.id,
                              tab: 'customer',
                            })
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors cursor-pointer"
                        >
                          Customer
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
                          Location
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setInspectorState({
                              bookingId: job.id,
                              tab: 'overview',
                            })
                          }
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors cursor-pointer"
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
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center text-xs sm:text-sm text-slate-500">
                No bookings scheduled for today ({formattedToday}).
                {metrics.upcomingAcceptedJobs.length > 0
                  ? ` You have ${metrics.upcomingAcceptedJobs.length} accepted booking(s) coming up on future dates.`
                  : ''}
              </div>
            )}
          </section>
        )}

        {/* 3 & 4. Total Earnings & Completed Jobs */}
        {(showEarnings || showCompleted) && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Total Earnings */}
            {showEarnings && (
              <section
                aria-labelledby="total-earnings-heading"
                className={`${
                  showCompleted ? 'lg:col-span-5' : 'lg:col-span-12'
                } rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 shadow-2xs space-y-5`}
              >
                <div>
                  <h2
                    id="total-earnings-heading"
                    className="font-display text-lg sm:text-xl font-bold text-slate-900"
                  >
                    Total Earnings
                  </h2>
                  <p className="mt-0.5 text-xs sm:text-sm text-slate-600">
                    Calculated directly from your completed jobs.
                  </p>
                </div>

                <div className="rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 p-5 text-white shadow-sm">
                  <span className="text-xs font-semibold uppercase tracking-wider text-emerald-100">
                    Cumulative Recorded Earnings
                  </span>
                  <div className="mt-1.5 font-display text-3xl sm:text-4xl font-extrabold">
                    {formatInr(metrics.earnings.totalEarnings)}
                  </div>
                  <p className="mt-2 text-xs text-emerald-100">
                    Across {metrics.earnings.loggedJobsCount} of{' '}
                    {metrics.completedJobs.length} completed{' '}
                    {metrics.completedJobs.length === 1 ? 'job' : 'jobs'}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                    <div className="text-[11px] font-medium text-slate-500">
                      Today
                    </div>
                    <div className="mt-1 font-display text-base font-bold text-slate-900">
                      {formatInr(metrics.earnings.todaysEarnings)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                    <div className="text-[11px] font-medium text-slate-500">
                      This Month
                    </div>
                    <div className="mt-1 font-display text-base font-bold text-slate-900">
                      {formatInr(metrics.earnings.thisMonthEarnings)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                    <div className="text-[11px] font-medium text-slate-500">
                      Avg / Job
                    </div>
                    <div className="mt-1 font-display text-base font-bold text-slate-900">
                      {formatInr(metrics.earnings.averageEarningPerJob)}
                    </div>
                  </div>
                </div>

                {metrics.earnings.unloggedJobsCount > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
                    <strong>{metrics.earnings.unloggedJobsCount}</strong>{' '}
                    completed{' '}
                    {metrics.earnings.unloggedJobsCount === 1 ? 'job' : 'jobs'}{' '}
                    {metrics.earnings.unloggedJobsCount === 1 ? 'has' : 'have'}{' '}
                    no amount logged yet. Click{' '}
                    <strong>Add Amount (₹)</strong> in Completed Jobs to
                    update your total.
                  </div>
                )}

                <div className="space-y-2.5 pt-2 border-t border-slate-100">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Earnings by Service Category
                  </h3>
                  {metrics.earnings.byCategory.length > 0 ? (
                    <div className="space-y-2.5">
                      {metrics.earnings.byCategory.map((item) => {
                        const pct =
                          metrics.earnings.totalEarnings > 0
                            ? Math.round(
                                (item.amount / metrics.earnings.totalEarnings) *
                                  100
                              )
                            : 0;
                        return (
                          <div key={item.categoryName} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium text-slate-800 truncate">
                                {item.categoryName} ({item.jobCount})
                              </span>
                              <span className="font-semibold text-slate-900 shrink-0">
                                {formatInr(item.amount)}
                              </span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-emerald-500"
                                style={{ width: `${Math.max(4, pct)}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Category earnings breakdown will appear once you complete
                      jobs and record earnings.
                    </p>
                  )}
                </div>
              </section>
            )}

            {/* Completed Jobs */}
            {showCompleted && (
              <section
                aria-labelledby="completed-jobs-heading"
                className={`${
                  showEarnings ? 'lg:col-span-7' : 'lg:col-span-12'
                } rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 shadow-2xs space-y-4`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2
                        id="completed-jobs-heading"
                        className="font-display text-lg sm:text-xl font-bold text-slate-900"
                      >
                        Completed Jobs
                      </h2>
                      <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-teal-50 px-2 text-xs font-bold text-teal-700">
                        {metrics.completedJobs.length}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs sm:text-sm text-slate-600">
                      Finished visits, logged earnings, and customer feedback.
                    </p>
                  </div>

                  {metrics.completedJobs.length > 0 && (
                    <input
                      type="text"
                      value={completedSearch}
                      onChange={(e) => setCompletedSearch(e.target.value)}
                      placeholder="Filter completed jobs..."
                      aria-label="Filter completed jobs"
                      className="h-9 w-full sm:w-52 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                    />
                  )}
                </div>

                {filteredCompletedJobs.length > 0 ? (
                  <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
                    {filteredCompletedJobs.map((job) => {
                      const review = getReviewForBooking(reviews, job.id);
                      const hasEarnings =
                        typeof job.earningsAmount === 'number' &&
                        job.earningsAmount >= 0;
                      return (
                        <article
                          key={job.id}
                          className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 sm:p-4 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-[11px] text-slate-500">
                                  {job.id}
                                </span>
                                <span className="rounded-full bg-white border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                                  {job.categoryName}
                                </span>
                              </div>
                              <h3 className="mt-1 font-display text-sm sm:text-base font-bold text-slate-900">
                                {job.serviceTitle}
                              </h3>
                              <p className="text-xs text-slate-600">
                                {job.customerName} · {job.formattedDate} ·{' '}
                                {job.timeSlot}
                              </p>
                            </div>

                            <div className="text-right shrink-0">
                              <span
                                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                  hasEarnings
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-slate-200 text-slate-700'
                                }`}
                              >
                                {hasEarnings
                                  ? formatInr(job.earningsAmount as number)
                                  : 'Earnings not logged'}
                              </span>
                            </div>
                          </div>

                          {review && (
                            <div className="rounded-lg border border-amber-200/80 bg-amber-50/50 p-2.5 text-xs space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <StarRatingDisplay
                                  rating={review.rating}
                                  totalReviews={1}
                                  size="xs"
                                  showCount={false}
                                />
                                <span className="text-[11px] font-semibold text-amber-800">
                                  {review.workerReply
                                    ? 'Replied'
                                    : 'Customer Review'}
                                </span>
                              </div>
                              <p className="text-slate-700 line-clamp-2">
                                &ldquo;{review.comment}&rdquo;
                              </p>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setInspectorState({
                                    bookingId: job.id,
                                    tab: 'overview',
                                  })
                                }
                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors cursor-pointer"
                              >
                                Details
                              </button>
                              {review && !review.workerReply && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setReviewsScope({
                                      tab: 'feedback',
                                      workerId: user.id,
                                    })
                                  }
                                  className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100 transition-colors cursor-pointer"
                                >
                                  Reply to Review
                                </button>
                              )}
                            </div>

                            {renderBookingActions(job)}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-8 text-center text-xs sm:text-sm text-slate-500">
                    {metrics.completedJobs.length === 0
                      ? 'No completed jobs yet. When you finish an active job and mark it completed, it will appear here.'
                      : 'No completed jobs match your search filter.'}
                  </div>
                )}
              </section>
            )}
          </div>
        )}

        {/* 5. Performance Statistics */}
        {showPerformance && (
          <section
            aria-labelledby="performance-stats-heading"
            className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 shadow-2xs space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2
                  id="performance-stats-heading"
                  className="font-display text-lg sm:text-xl font-bold text-slate-900"
                >
                  Performance Statistics
                </h2>
                <p className="mt-0.5 text-xs sm:text-sm text-slate-600">
                  Real service reliability, customer satisfaction, and job
                  pipeline metrics.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setReviewsScope({ tab: 'feedback', workerId: user.id })
                }
                className="self-start sm:self-auto text-xs font-semibold text-blue-700 hover:underline underline-offset-4 cursor-pointer"
              >
                View All Customer Reviews →
              </button>
            </div>

            {/* Key Performance Rates */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 space-y-2">
                <div className="text-xs font-semibold text-slate-500">
                  Completion Rate
                </div>
                <div className="font-display text-2xl font-extrabold text-slate-900">
                  {metrics.performance.completionRate !== null
                    ? `${metrics.performance.completionRate}%`
                    : '—'}
                </div>
                <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-teal-600 transition-all"
                    style={{
                      width: `${metrics.performance.completionRate ?? 0}%`,
                    }}
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  {metrics.performance.completedCount} completed jobs
                </p>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 space-y-2">
                <div className="text-xs font-semibold text-slate-500">
                  Acceptance Rate
                </div>
                <div className="font-display text-2xl font-extrabold text-slate-900">
                  {metrics.performance.acceptanceRate !== null
                    ? `${metrics.performance.acceptanceRate}%`
                    : '—'}
                </div>
                <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-blue-600 transition-all"
                    style={{
                      width: `${metrics.performance.acceptanceRate ?? 0}%`,
                    }}
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  {metrics.performance.declinedCount} declined out of{' '}
                  {metrics.performance.completedCount +
                    metrics.performance.inProgressCount +
                    metrics.performance.acceptedCount +
                    metrics.performance.declinedCount}{' '}
                  decided
                </p>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 space-y-2">
                <div className="text-xs font-semibold text-slate-500">
                  Customer Rating
                </div>
                <div className="font-display text-2xl font-extrabold text-slate-900">
                  {metrics.performance.ratingSummary.averageRating !== null
                    ? `${metrics.performance.ratingSummary.averageRating.toFixed(1)} / 5.0`
                    : 'No ratings'}
                </div>
                <StarRatingDisplay
                  rating={metrics.performance.ratingSummary.averageRating}
                  totalReviews={metrics.performance.ratingSummary.totalReviews}
                  size="xs"
                />
                <p className="text-[11px] text-slate-500">
                  Based on {metrics.performance.ratingSummary.totalReviews}{' '}
                  {metrics.performance.ratingSummary.totalReviews === 1
                    ? 'review'
                    : 'reviews'}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 space-y-2">
                <div className="text-xs font-semibold text-slate-500">
                  Review Response Rate
                </div>
                <div className="font-display text-2xl font-extrabold text-slate-900">
                  {metrics.performance.reviewReplyRate !== null
                    ? `${metrics.performance.reviewReplyRate}%`
                    : '—'}
                </div>
                <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-indigo-600 transition-all"
                    style={{
                      width: `${metrics.performance.reviewReplyRate ?? 0}%`,
                    }}
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  {metrics.performance.repliedReviewsCount} of{' '}
                  {metrics.performance.ratingSummary.totalReviews} replied
                </p>
              </div>
            </div>

            {/* Rating Distribution & Job Pipeline Breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2 border-t border-slate-100">
              <div className="lg:col-span-6 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Rating Breakdown &amp; Customer Praise
                </h3>
                {metrics.performance.ratingSummary.totalReviews > 0 ? (
                  <div className="space-y-4">
                    <RatingDistributionBars
                      distribution={
                        metrics.performance.ratingSummary.distribution
                      }
                      totalReviews={
                        metrics.performance.ratingSummary.totalReviews
                      }
                    />
                    {metrics.performance.ratingSummary.topTags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {metrics.performance.ratingSummary.topTags
                          .slice(0, 6)
                          .map((item) => (
                            <span
                              key={item.tag}
                              className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200/70 px-2.5 py-0.5 text-xs font-medium text-blue-800"
                            >
                              <span>{item.tag}</span>
                              <span className="text-blue-600 font-bold">
                                ({item.count})
                              </span>
                            </span>
                          ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs sm:text-sm text-slate-500">
                    Customer star breakdown and praise tags will populate here
                    after your completed bookings receive reviews.
                  </p>
                )}
              </div>

              <div className="lg:col-span-6 space-y-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Job Status Summary ({metrics.performance.totalBookings} Total)
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="rounded-lg border border-slate-200 p-2.5">
                    <span className="text-slate-500">Completed</span>
                    <div className="mt-0.5 font-display text-lg font-bold text-teal-700">
                      {metrics.performance.completedCount}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-2.5">
                    <span className="text-slate-500">In Progress</span>
                    <div className="mt-0.5 font-display text-lg font-bold text-blue-700">
                      {metrics.performance.inProgressCount}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-2.5">
                    <span className="text-slate-500">Accepted</span>
                    <div className="mt-0.5 font-display text-lg font-bold text-emerald-700">
                      {metrics.performance.acceptedCount}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-2.5">
                    <span className="text-slate-500">Pending Request</span>
                    <div className="mt-0.5 font-display text-lg font-bold text-amber-700">
                      {metrics.performance.requestedCount}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-2.5">
                    <span className="text-slate-500">Cancelled</span>
                    <div className="mt-0.5 font-display text-lg font-bold text-rose-700">
                      {metrics.performance.cancelledCount}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-2.5">
                    <span className="text-slate-500">Declined</span>
                    <div className="mt-0.5 font-display text-lg font-bold text-slate-700">
                      {metrics.performance.declinedCount}
                    </div>
                  </div>
                </div>

                {metrics.performance.topCategories.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Jobs by Service Category
                    </h4>
                    <div className="space-y-1.5">
                      {metrics.performance.topCategories.slice(0, 4).map((cat) => (
                        <div
                          key={cat.categoryName}
                          className="flex items-center justify-between text-xs rounded-lg bg-slate-50 px-3 py-1.5 border border-slate-100"
                        >
                          <span className="font-medium text-slate-800">
                            {cat.categoryName}
                          </span>
                          <span className="text-slate-600">
                            {cat.completedJobs} completed / {cat.totalJobs} total
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Clean Worker Portal Footer */}
      <footer className="border-t border-slate-200/80 bg-white">
        <div className="mx-auto max-w-6xl xl:max-w-7xl px-3.5 xs:px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-500">
          <span>
            © {SITE_CONFIG.copyrightYear} {SITE_CONFIG.brandName} · Worker Portal
          </span>
          <nav
            aria-label="Worker Footer Navigation"
            className="flex flex-wrap items-center gap-x-5 gap-y-2 text-slate-600"
          >
            <button
              type="button"
              onClick={() => onOpenInfoDialog('about')}
              className="hover:text-blue-600 transition-colors cursor-pointer"
            >
              About Us
            </button>
            <button
              type="button"
              onClick={() => onOpenInfoDialog('privacy')}
              className="hover:text-blue-600 transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onOpenInfoDialog('terms')}
              className="hover:text-blue-600 transition-colors cursor-pointer"
            >
              Terms &amp; Conditions
            </button>
            <button
              type="button"
              onClick={() => setSupportScope({ tab: 'contact', bookingId: '' })}
              className="hover:text-blue-600 transition-colors cursor-pointer"
            >
              Worker Support
            </button>
          </nav>
        </div>
      </footer>

      {/* Complete Job / Edit Earnings Modal */}
      {earningsModalBooking && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs px-4 py-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="earnings-modal-title"
          onClick={() => setEarningsModalBooking(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="earnings-modal-title"
                  className="font-display text-lg font-bold text-slate-900"
                >
                  {earningsModalBooking.mode === 'complete'
                    ? 'Complete Job & Log Amount'
                    : 'Update Amount Collected'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  {earningsModalBooking.booking.serviceTitle} ·{' '}
                  {earningsModalBooking.booking.customerName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEarningsModalBooking(null)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEarningsModal} className="space-y-4">
              <div>
                <label
                  htmlFor="job-earnings-input"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
                >
                  Amount Collected from Customer (₹ INR){' '}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  id="job-earnings-input"
                  type="number"
                  min={0}
                  max={1_000_000}
                  step={1}
                  required
                  inputMode="numeric"
                  value={earningsInput}
                  onChange={(e) => {
                    setEarningsInput(e.target.value);
                    setEarningsError(null);
                  }}
                  placeholder="e.g. 500"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
                {earningsError ? (
                  <p className="mt-1.5 text-xs font-medium text-red-600">
                    {earningsError}
                  </p>
                ) : (
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Enter how much you took from the customer for this work.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEarningsModalBooking(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-teal-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-teal-700 cursor-pointer"
                >
                  {earningsModalBooking.mode === 'complete'
                    ? 'Confirm Completed'
                    : 'Save Amount'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Booking Request Inspector Modal (Overview / Customer Details / Service Location) */}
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
            onUpdateBookingStatus(bk.id, 'In Progress', undefined, {
              jobStage: 'Work in Progress',
              note: 'Service started by worker.',
            });
            setInspectorState(null);
            setActionToast({
              tone: 'success',
              message: `Job ${bk.id} started and marked In Progress.`,
            });
          }}
          onUpdateStatus={(bk) => {
            setInspectorState(null);
            setStatusModalBooking(bk);
          }}
          onCompleteBooking={(bk) => {
            setInspectorState(null);
            openEarningsModal(bk, 'complete');
          }}
          onOpenSupport={(bkId) => {
            setInspectorState(null);
            setSupportScope({ tab: 'contact', bookingId: bkId });
          }}
        />
      )}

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
