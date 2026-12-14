import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { SITE_CONFIG } from '../config/site';
import { SERVICE_CATEGORIES, type CategoryId } from '../data/servicesData';
import { sanitizePhone } from '../utils/authValidation';
import { toLocalDateInputValue } from '../utils/bookingSchedule';
import type {
  BookingRecord,
  PreferredContactMethod,
  StoredAccount,
  SupportPriority,
  SupportTicketRecord,
  SupportTicketStatus,
  SupportTicketType,
  WorkerProfile,
} from '../utils/networkStore';
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_RESOLUTIONS,
  CONTACT_SUPPORT_TOPICS,
  HELP_FAQ_ITEMS,
  TICKET_PRIORITY_STYLES,
  TICKET_STATUS_META,
  TICKET_TYPE_META,
  WORKER_REPORT_REASONS,
  formatSupportTimestamp,
  generateTicketId,
  isCompletedConsumerBookingForUser,
  validateSupportSubmission,
  type SupportFormErrors,
  type SupportFormValues,
} from '../utils/support';
import { getLatestAdminReplyForTicket } from '../utils/supportNotifications';
import type { AuthenticatedUser } from './AuthPage';
import { AppHeader } from './AppHeader';
import { useSupportNotifications } from './SupportNotificationContext';

export type HelpSupportTab = 'contact' | 'complaint' | 'report_worker' | 'tickets';

interface HelpSupportPageProps {
  user: AuthenticatedUser;
  account: StoredAccount | null;
  selectedCity: string;
  workers: WorkerProfile[];
  bookings: BookingRecord[];
  tickets: SupportTicketRecord[];
  initialTab?: HelpSupportTab;
  initialBookingId?: string;
  initialWorkerId?: string;
  initialTicketId?: string;
  onBack: () => void;
  onOpenMyBookings: () => void;
  onOpenReviews?: () => void;
  onOpenProfile?: () => void;
  onLogout: () => void;
  onCreateTicket: (ticket: SupportTicketRecord) => boolean;
  onAddFollowUp: (ticketId: string, message: string) => boolean;
  onUpdateTicketStatus: (
    ticketId: string,
    status: SupportTicketStatus,
    resolutionNote?: string
  ) => boolean;
}

const SUPPORT_TABS: {
  id: HelpSupportTab;
  label: string;
  subtitle: string;
}[] = [
  {
    id: 'contact',
    label: 'Contact Support',
    subtitle: 'Questions & platform help',
  },
  {
    id: 'complaint',
    label: 'Raise Complaints',
    subtitle: 'Service & booking issues',
  },
  {
    id: 'report_worker',
    label: 'Report Workers',
    subtitle: 'Safety & conduct reports',
  },
  {
    id: 'tickets',
    label: 'My Tickets',
    subtitle: 'Track & update requests',
  },
];

function getInputClasses(hasError: boolean): string {
  return `w-full min-w-0 max-w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:outline-none focus:ring-2 ${
    hasError
      ? 'border-red-500 bg-red-50/30 focus:border-red-500 focus:ring-red-500/20'
      : 'border-slate-200 bg-white hover:border-slate-300 focus:border-blue-600 focus:ring-blue-600/15'
  }`;
}

function TabIcon({ id }: { id: HelpSupportTab }) {
  switch (id) {
    case 'contact':
      return (
        <svg
          aria-hidden="true"
          className="h-4 w-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      );
    case 'complaint':
      return (
        <svg
          aria-hidden="true"
          className="h-4 w-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      );
    case 'report_worker':
      return (
        <svg
          aria-hidden="true"
          className="h-4 w-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      );
    case 'tickets':
      return (
        <svg
          aria-hidden="true"
          className="h-4 w-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M9 11l3 3L22 4" />
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
        </svg>
      );
  }
}

export function HelpSupportPage({
  user,
  account,
  selectedCity,
  workers,
  bookings,
  tickets,
  initialTab = 'contact',
  initialBookingId = '',
  initialWorkerId = '',
  initialTicketId = '',
  onBack,
  onOpenMyBookings,
  onOpenReviews,
  onOpenProfile,
  onLogout,
  onCreateTicket,
  onAddFollowUp,
  onUpdateTicketStatus,
}: HelpSupportPageProps) {
  const todayIso = useMemo(() => toLocalDateInputValue(new Date()), []);
  const displayName = user.name || user.identifier;

  const userBookings = useMemo(() => {
    if (user.role === 'worker') {
      return bookings.filter((bk) => bk.workerId === user.id);
    }
    return bookings.filter(
      (bk) =>
        bk.customerIdentifier === user.identifier ||
        (Boolean(bk.customerId) && bk.customerId === user.id)
    );
  }, [bookings, user.id, user.identifier, user.role]);

  const completedWorkerBookings = useMemo(
    () => userBookings.filter((bk) => bk.status === 'Completed'),
    [userBookings]
  );

  const completedServiceBookings = useMemo(() => {
    if (user.role !== 'consumer') return [];
    return bookings.filter((bk) => isCompletedConsumerBookingForUser(bk, user));
  }, [bookings, user]);

  const initialMatchedBooking = useMemo(
    () => userBookings.find((bk) => bk.id === initialBookingId) ?? null,
    [initialBookingId, userBookings]
  );

  // Only workers from whom the user has taken a completed service (excluding self)
  const reportableWorkers = useMemo(() => {
    if (user.role !== 'consumer') return [];
    const map = new Map<
      string,
      { id: string; name: string; city: string; categories: string }
    >();
    const categoryLookup = Object.fromEntries(
      SERVICE_CATEGORIES.map((c) => [c.id, c.name])
    ) as Record<CategoryId, string>;
    const workerLookup = new Map(workers.map((w) => [w.id, w]));

    for (const bk of completedServiceBookings) {
      if (bk.workerId === user.id || map.has(bk.workerId)) continue;
      const registeredWorker = workerLookup.get(bk.workerId);
      map.set(bk.workerId, {
        id: bk.workerId,
        name: registeredWorker?.name ?? bk.workerName,
        city: registeredWorker?.city ?? bk.city,
        categories: registeredWorker
          ? registeredWorker.serviceCategoryIds
              .map((id) => categoryLookup[id] ?? id)
              .join(', ')
          : bk.categoryName,
      });
    }

    return Array.from(map.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  }, [completedServiceBookings, user.id, user.role, workers]);

  const buildInitialForm = (tab: HelpSupportTab): SupportFormValues => {
    const type: SupportTicketType =
      tab === 'tickets' ? 'contact' : tab;
    const defaultCategory =
      type === 'contact'
        ? CONTACT_SUPPORT_TOPICS[0]
        : type === 'complaint'
          ? COMPLAINT_CATEGORIES[0]
          : WORKER_REPORT_REASONS[0].label;

    const candidateWorkerId =
      initialWorkerId ||
      (initialMatchedBooking && initialMatchedBooking.workerId !== user.id
        ? initialMatchedBooking.workerId
        : '');
    const resolvedWorkerId = reportableWorkers.some(
      (w) => w.id === candidateWorkerId
    )
      ? candidateWorkerId
      : '';

    const resolvedBookingId =
      type === 'complaint' &&
      user.role === 'worker' &&
      initialMatchedBooking?.status !== 'Completed'
        ? ''
        : type === 'report_worker' &&
            (!initialMatchedBooking ||
              !isCompletedConsumerBookingForUser(initialMatchedBooking, user))
          ? ''
          : initialMatchedBooking?.id ?? '';

    return {
      type,
      category: defaultCategory,
      priority:
        type === 'report_worker'
          ? WORKER_REPORT_REASONS[0].suggestedPriority
          : 'Normal',
      subject: '',
      description: '',
      preferredContactMethod: 'In-App Updates',
      contactEmail: account?.email ?? '',
      contactPhone: account?.phone ?? '',
      bookingId: resolvedBookingId,
      desiredResolution: COMPLAINT_RESOLUTIONS[0],
      reportedWorkerId: resolvedWorkerId,
      incidentDate: initialMatchedBooking?.date ?? todayIso,
      evidenceSummary: '',
      goodFaithConfirmed: false,
    };
  };

  const [activeTab, setActiveTab] = useState<HelpSupportTab>(
    initialTicketId ? 'tickets' : initialTab
  );
  const [formValues, setFormValues] = useState<SupportFormValues>(() =>
    buildInitialForm(initialTab)
  );
  const [formErrors, setFormErrors] = useState<SupportFormErrors>({});
  const [workerSearch, setWorkerSearch] = useState<string>('');
  const [openFaqId, setOpenFaqId] = useState<string | null>(HELP_FAQ_ITEMS[0].id);

  // Ticket tracker filters & inspector modal
  const [ticketTypeFilter, setTicketTypeFilter] = useState<
    'all' | SupportTicketType
  >('all');
  const [ticketStatusFilter, setTicketStatusFilter] = useState<
    'all' | SupportTicketStatus
  >('all');
  const [ticketSearch, setTicketSearch] = useState<string>('');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(
    initialTicketId || null
  );
  const supportNotifications = useSupportNotifications();
  const unreadTicketIds = supportNotifications?.unreadTicketIds ?? new Set<string>();
  const markTicketRead = supportNotifications?.markTicketRead;
  const [followUpDraft, setFollowUpDraft] = useState<string>('');
  const [followUpError, setFollowUpError] = useState<string | null>(null);
  const [resolutionDraft, setResolutionDraft] = useState<string>('');
  const [actionToast, setActionToast] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);

  const userTickets = useMemo(() => {
    return tickets
      .filter(
        (t) =>
          t.userId === user.id || t.userIdentifier === user.identifier
      )
      .sort(
        (a, b) =>
          new Date(b.updatedAt ?? b.createdAt).getTime() -
          new Date(a.updatedAt ?? a.createdAt).getTime()
      );
  }, [tickets, user.id, user.identifier]);

  const ticketCounts = useMemo(() => {
    const open = userTickets.filter(
      (t) => t.status === 'Open' || t.status === 'Under Review'
    ).length;
    const complaints = userTickets.filter((t) => t.type === 'complaint').length;
    const reports = userTickets.filter(
      (t) => t.type === 'report_worker'
    ).length;
    return {
      total: userTickets.length,
      open,
      complaints,
      reports,
    };
  }, [userTickets]);

  const filteredReportableWorkers = useMemo(() => {
    const q = workerSearch.trim().toLowerCase();
    if (!q) return reportableWorkers;
    return reportableWorkers.filter(
      (w) =>
        w.name.toLowerCase().includes(q) ||
        w.city.toLowerCase().includes(q) ||
        w.categories.toLowerCase().includes(q)
    );
  }, [reportableWorkers, workerSearch]);

  const filteredTickets = useMemo(() => {
    const q = ticketSearch.trim().toLowerCase();
    return userTickets.filter((ticket) => {
      if (ticketTypeFilter !== 'all' && ticket.type !== ticketTypeFilter) {
        return false;
      }
      if (
        ticketStatusFilter !== 'all' &&
        ticket.status !== ticketStatusFilter
      ) {
        return false;
      }
      if (q) {
        const haystack = [
          ticket.id,
          ticket.subject,
          ticket.category,
          ticket.description,
          ticket.reportedWorkerName ?? '',
          ticket.bookingId ?? '',
          ticket.city,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [ticketSearch, ticketStatusFilter, ticketTypeFilter, userTickets]);

  const selectedTicket = useMemo(
    () => userTickets.find((t) => t.id === selectedTicketId) ?? null,
    [selectedTicketId, userTickets]
  );

  useEffect(() => {
    if (!initialTicketId) return;
    setActiveTab('tickets');
    setSelectedTicketId(initialTicketId);
  }, [initialTicketId]);

  useEffect(() => {
    if (!selectedTicket || !markTicketRead) return;
    if (unreadTicketIds.has(selectedTicket.id)) {
      markTicketRead(selectedTicket.id);
    }
  }, [markTicketRead, selectedTicket, unreadTicketIds]);

  const selectedWorkerInfo = useMemo(
    () =>
      reportableWorkers.find((w) => w.id === formValues.reportedWorkerId) ??
      null,
    [formValues.reportedWorkerId, reportableWorkers]
  );

  const switchTab = (nextTab: HelpSupportTab) => {
    setActiveTab(nextTab);
    setFormErrors({});
    if (nextTab !== 'tickets') {
      const nextType: SupportTicketType = nextTab;
      const nextDefaultCategory =
        nextType === 'contact'
          ? CONTACT_SUPPORT_TOPICS[0]
          : nextType === 'complaint'
            ? COMPLAINT_CATEGORIES[0]
            : WORKER_REPORT_REASONS[0].label;

      setFormValues((prev) => {
        const keepBooking =
          nextType === 'complaint' && user.role === 'worker'
            ? completedWorkerBookings.some((bk) => bk.id === prev.bookingId)
            : nextType === 'report_worker'
              ? completedServiceBookings.some((bk) => bk.id === prev.bookingId)
              : true;
        const keepWorker =
          nextType === 'report_worker'
            ? reportableWorkers.some((w) => w.id === prev.reportedWorkerId)
            : true;
        return {
          ...prev,
          type: nextType,
          category: nextDefaultCategory,
          priority:
            nextType === 'report_worker'
              ? WORKER_REPORT_REASONS[0].suggestedPriority
              : 'Normal',
          bookingId: keepBooking ? prev.bookingId : '',
          reportedWorkerId: keepWorker ? prev.reportedWorkerId : '',
          goodFaithConfirmed: false,
        };
      });
    }
  };

  const handleBookingChange = (bookingId: string) => {
    const sourceBookings =
      activeTab === 'report_worker' ? completedServiceBookings : userBookings;
    const match = sourceBookings.find((bk) => bk.id === bookingId);
    setFormValues((prev) => ({
      ...prev,
      bookingId,
      incidentDate: match?.date && match.date <= todayIso ? match.date : prev.incidentDate,
      reportedWorkerId:
        match &&
        match.workerId !== user.id &&
        reportableWorkers.some((w) => w.id === match.workerId)
          ? match.workerId
          : prev.reportedWorkerId,
    }));
    setFormErrors((prev) => ({
      ...prev,
      bookingId: undefined,
      reportedWorkerId: undefined,
    }));
  };

  const handleSubmitForm = (e: FormEvent) => {
    e.preventDefault();
    const errors = validateSupportSubmission(formValues, todayIso, {
      userRole: user.role,
      bookings: userBookings,
      userId: user.id,
      userIdentifier: user.identifier,
    });
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const matchedBooking = formValues.bookingId
      ? (formValues.type === 'report_worker'
          ? completedServiceBookings
          : userBookings
        ).find((bk) => bk.id === formValues.bookingId)
      : undefined;
    const matchedWorker = formValues.reportedWorkerId
      ? reportableWorkers.find((w) => w.id === formValues.reportedWorkerId)
      : undefined;

    const nowIso = new Date().toISOString();
    const newId = generateTicketId(formValues.type);

    const newTicket: SupportTicketRecord = {
      id: newId,
      type: formValues.type,
      status: formValues.type === 'report_worker' ? 'Under Review' : 'Open',
      priority: formValues.priority,
      userId: user.id,
      userRole: user.role,
      userName: displayName,
      userIdentifier: user.identifier,
      city: matchedBooking?.city || selectedCity || user.city,
      category: formValues.category,
      subject: formValues.subject.trim(),
      description: formValues.description.trim(),
      ...(formValues.type === 'contact'
        ? {
            preferredContactMethod: formValues.preferredContactMethod,
            contactEmail: formValues.contactEmail.trim() || undefined,
            contactPhone: formValues.contactPhone.trim() || undefined,
          }
        : {}),
      ...(matchedBooking
        ? {
            bookingId: matchedBooking.id,
            bookingSummary: `${matchedBooking.serviceTitle} (${matchedBooking.formattedDate})`,
          }
        : {}),
      ...(formValues.type === 'complaint'
        ? {
            desiredResolution: formValues.desiredResolution,
            incidentDate: formValues.incidentDate || undefined,
          }
        : {}),
      ...(formValues.type === 'report_worker' && matchedWorker
        ? {
            reportedWorkerId: matchedWorker.id,
            reportedWorkerName: matchedWorker.name,
            reportedWorkerCity: matchedWorker.city,
            incidentDate: formValues.incidentDate || undefined,
            evidenceSummary: formValues.evidenceSummary.trim() || undefined,
          }
        : {}),
      followUpNotes: [],
      createdAt: nowIso,
    };

    const created = onCreateTicket(newTicket);
    if (!created) {
      setActionToast({
        tone: 'error',
        message:
          'You can only report a worker after taking a completed service from them.',
      });
      return;
    }

    const typeLabel = TICKET_TYPE_META[formValues.type].shortLabel;
    setActionToast({
      tone: 'success',
      message: `${typeLabel} ${newId} has been submitted and added to My Tickets.`,
    });

    setFormValues({
      ...buildInitialForm(activeTab),
      bookingId: '',
      reportedWorkerId: '',
    });
    setFormErrors({});
    setActiveTab('tickets');
    setSelectedTicketId(newId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFollowUpSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedTicket) return;
    const trimmed = followUpDraft.trim();
    if (trimmed.length < 5) {
      setFollowUpError('Please write at least 5 characters for a follow-up note.');
      return;
    }
    const ok = onAddFollowUp(selectedTicket.id, trimmed);
    if (ok) {
      setFollowUpDraft('');
      setFollowUpError(null);
      setActionToast({
        tone: 'success',
        message: `Follow-up note added to ${selectedTicket.id}.`,
      });
    }
  };

  const handleStatusChange = (
    ticketId: string,
    status: SupportTicketStatus,
    note?: string
  ) => {
    const ok = onUpdateTicketStatus(ticketId, status, note);
    if (ok) {
      setResolutionDraft('');
      setActionToast({
        tone: 'success',
        message: `Ticket ${ticketId} marked as ${status}.`,
      });
    }
  };

  // Completed bookings relevant to the currently selected worker (for Report Workers tab)
  const bookingsForSelectedWorker = useMemo(() => {
    if (!formValues.reportedWorkerId) return completedServiceBookings;
    return completedServiceBookings.filter(
      (bk) => bk.workerId === formValues.reportedWorkerId
    );
  }, [completedServiceBookings, formValues.reportedWorkerId]);

  const isWorkerComplaint = user.role === 'worker' && activeTab === 'complaint';
  const isWorkerComplaintBlocked =
    isWorkerComplaint && completedWorkerBookings.length === 0;
  const isReportWorkerBlocked =
    activeTab === 'report_worker' && reportableWorkers.length === 0;
  const complaintBookingOptions = isWorkerComplaint
    ? completedWorkerBookings
    : activeTab === 'report_worker'
      ? bookingsForSelectedWorker
      : userBookings;

  return (
    <div className="min-h-dvh flex flex-col bg-slate-50/60 text-slate-900">
      {/* Sticky Top Header */}
      <AppHeader
        onBrandClick={onBack}
        navItems={[
          {
            id: 'bookings',
            label: user.role === 'worker' ? 'Job Requests' : 'My Bookings',
            onClick: onOpenMyBookings,
          },
          ...(onOpenReviews
            ? [
                {
                  id: 'reviews',
                  label: 'Reviews',
                  onClick: onOpenReviews,
                },
              ]
            : []),
        ]}
        profile={
          onOpenProfile
            ? {
                displayName,
                roleLabel: 'Profile',
                onClick: onOpenProfile,
              }
            : undefined
        }
        backLabel="Back to Services"
        onBack={onBack}
        onLogout={onLogout}
        logoutVariant="solid"
      />

      <main className="flex-1 mx-auto w-full max-w-6xl xl:max-w-7xl px-3.5 xs:px-4 sm:px-6 lg:px-8 py-5 sm:py-9 lg:py-10 space-y-5 sm:space-y-6">
        {/* Page Title & Summary Metrics */}
        <section className="rounded-xl sm:rounded-2xl border border-slate-200/90 bg-white p-3.5 xs:p-4 sm:p-6 lg:p-7 shadow-2xs space-y-4 sm:space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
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
                  Help &amp; Support
                </span>
              </p>
              <h1 className="mt-1.5 font-display text-xl xs:text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                Help &amp; Support Center
              </h1>
              <p className="mt-1.5 text-xs sm:text-sm text-slate-600 max-w-2xl">
                Contact support for platform assistance, raise a formal
                complaint about a service or booking, report a worker for
                safety or conduct issues, and track all submitted tickets.
              </p>
            </div>
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 pt-3.5 sm:pt-4 border-t border-slate-100">
            <div className="rounded-lg sm:rounded-xl bg-slate-50 border border-slate-100 p-2.5 sm:p-3.5 lg:p-4">
              <div className="text-[11px] sm:text-xs font-medium text-slate-500">
                Active Tickets
              </div>
              <div className="mt-0.5 sm:mt-1 font-display text-base sm:text-xl lg:text-2xl font-bold text-blue-700">
                {ticketCounts.open}
              </div>
            </div>
            <div className="rounded-lg sm:rounded-xl bg-slate-50 border border-slate-100 p-2.5 sm:p-3.5 lg:p-4">
              <div className="text-[11px] sm:text-xs font-medium text-slate-500">
                Complaints Raised
              </div>
              <div className="mt-0.5 sm:mt-1 font-display text-base sm:text-xl lg:text-2xl font-bold text-amber-700">
                {ticketCounts.complaints}
              </div>
            </div>
            <div className="rounded-lg sm:rounded-xl bg-slate-50 border border-slate-100 p-2.5 sm:p-3.5 lg:p-4">
              <div className="text-[11px] sm:text-xs font-medium text-slate-500">
                Worker Reports
              </div>
              <div className="mt-0.5 sm:mt-1 font-display text-base sm:text-xl lg:text-2xl font-bold text-rose-700">
                {ticketCounts.reports}
              </div>
            </div>
            <div className="rounded-lg sm:rounded-xl bg-slate-50 border border-slate-100 p-2.5 sm:p-3.5 lg:p-4">
              <div className="text-[11px] sm:text-xs font-medium text-slate-500">
                Total Submitted
              </div>
              <div className="mt-0.5 sm:mt-1 font-display text-base sm:text-xl lg:text-2xl font-bold text-slate-900">
                {ticketCounts.total}
              </div>
            </div>
          </div>
        </section>

        {/* Unread Support Reply Banner */}
        {unreadTicketIds.size > 0 && activeTab !== 'tickets' ? (
          <div
            role="status"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/80 px-4 py-3 text-xs sm:text-sm text-blue-950"
          >
            <div className="flex items-center gap-2 font-medium">
              <span className="inline-flex h-2.5 w-2.5 shrink-0 rounded-full bg-blue-600 animate-pulse" />
              <span>
                You have{' '}
                <strong>
                  {unreadTicketIds.size} ticket
                  {unreadTicketIds.size === 1 ? '' : 's'}
                </strong>{' '}
                with new reply/updates from Platform Support.
              </span>
            </div>
            <button
              type="button"
              onClick={() => switchTab('tickets')}
              className="self-start sm:self-auto rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
            >
              View Replies →
            </button>
          </div>
        ) : null}

        {/* Action Feedback Toast */}
        {actionToast ? (
          <div
            role="status"
            className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm font-medium ${
              actionToast.tone === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-red-200 bg-red-50 text-red-900'
            }`}
          >
            <div className="flex items-center gap-2">
              <span aria-hidden="true" className="font-bold">
                {actionToast.tone === 'success' ? '✓' : '!'}
              </span>
              <span>{actionToast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionToast(null)}
              aria-label="Dismiss notification"
              className="text-current/70 hover:text-current cursor-pointer"
            >
              ✕
            </button>
          </div>
        ) : null}

        {/* Navigation Tabs */}
        <section aria-label="Help and Support Sections">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
            {SUPPORT_TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => switchTab(tab.id)}
                  aria-pressed={isActive}
                  className={`min-w-0 w-full overflow-hidden flex flex-col sm:flex-row items-start gap-2 sm:gap-3 rounded-xl sm:rounded-2xl border p-2.5 sm:p-3.5 lg:p-4 text-left transition-all cursor-pointer ${
                    isActive
                      ? 'border-blue-600 bg-blue-600 text-white shadow-md shadow-blue-600/20'
                      : 'border-slate-200/90 bg-white text-slate-800 hover:border-blue-300 hover:bg-blue-50/40'
                  }`}
                >
                  <span
                    className={`mt-0.5 inline-flex h-7 w-7 sm:h-8 sm:w-8 lg:h-9 lg:w-9 shrink-0 items-center justify-center rounded-lg sm:rounded-xl ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    <TabIcon id={tab.id} />
                  </span>
                  <div className="min-w-0 w-full sm:w-auto sm:flex-1">
                    <div className="flex items-center justify-between gap-1.5 min-w-0">
                      <span className="truncate font-display text-[11px] xs:text-xs sm:text-sm lg:text-[15px] font-bold leading-snug">
                        {tab.label}
                      </span>
                      {tab.id === 'tickets' &&
                      (unreadTicketIds.size > 0 || userTickets.length > 0) ? (
                        <div className="flex items-center gap-1 shrink-0">
                          {unreadTicketIds.size > 0 ? (
                            <span
                              className={`rounded-full px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-[11px] font-bold ${
                                isActive
                                  ? 'bg-amber-400 text-slate-950'
                                  : 'bg-rose-500 text-white'
                              }`}
                            >
                              {unreadTicketIds.size} new
                            </span>
                          ) : null}
                          {userTickets.length > 0 ? (
                            <span
                              className={`rounded-full px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-[11px] font-bold ${
                                isActive
                                  ? 'bg-white/20 text-white'
                                  : 'bg-blue-50 text-blue-700'
                              }`}
                            >
                              {userTickets.length}
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                    <p
                      className={`mt-0.5 text-[10px] sm:text-xs truncate ${
                        isActive ? 'text-blue-100' : 'text-slate-500'
                      }`}
                    >
                      {tab.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Tab 1, 2, 3: Forms */}
        {activeTab !== 'tickets' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
            {/* Main Submission Form */}
            <section className="lg:col-span-8 min-w-0 overflow-hidden rounded-xl sm:rounded-2xl border border-slate-200/90 bg-white p-3.5 xs:p-4 sm:p-6 lg:p-7 shadow-2xs">
              <div className="pb-5 border-b border-slate-100">
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                    TICKET_TYPE_META[formValues.type].badgeClass
                  }`}
                >
                  {TICKET_TYPE_META[formValues.type].label}
                </span>
                <h2 className="mt-2 font-display text-xl font-bold text-slate-900">
                  {activeTab === 'contact'
                    ? 'Contact Support Team'
                    : activeTab === 'complaint'
                      ? 'Raise a Service or Booking Complaint'
                      : 'Report a Worker'}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {activeTab === 'contact'
                    ? 'Need help with your account, city availability, or an existing booking? Send us a support inquiry.'
                    : activeTab === 'complaint'
                      ? 'Share details about service quality, scheduling disputes, or unfulfilled commitments so we can review and follow up.'
                      : 'Report safety concerns, misconduct, property damage, or misleading profiles for workers you have taken a completed service from.'}
                </p>
              </div>

              <form onSubmit={handleSubmitForm} noValidate className="mt-5 space-y-5">
                {isWorkerComplaintBlocked ? (
                  <div
                    role="status"
                    className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs sm:text-sm text-amber-900"
                  >
                    <strong className="font-semibold">
                      Job completion required:
                    </strong>{' '}
                    Workers cannot raise a complaint before a job is completed.
                    Once you mark a job as Completed, you can select it here to
                    submit a complaint.
                  </div>
                ) : null}

                {/* Report Worker: Worker Selector */}
                {activeTab === 'report_worker' ? (
                  <div className="rounded-xl border border-rose-200/80 bg-rose-50/40 p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <label
                        htmlFor="report-worker-select"
                        className="text-xs font-bold uppercase tracking-wider text-rose-900"
                      >
                        Select Worker to Report *
                      </label>
                      {reportableWorkers.length > 4 ? (
                        <input
                          type="text"
                          value={workerSearch}
                          onChange={(e) => setWorkerSearch(e.target.value)}
                          placeholder="Filter workers by name or city..."
                          className="h-8 rounded-lg border border-rose-200 bg-white px-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-rose-500 focus:outline-none"
                        />
                      ) : null}
                    </div>

                    {reportableWorkers.length > 0 ? (
                      <>
                        <select
                          id="report-worker-select"
                          value={formValues.reportedWorkerId}
                          onChange={(e) => {
                            const nextWorkerId = e.target.value;
                            setFormValues((prev) => ({
                              ...prev,
                              reportedWorkerId: nextWorkerId,
                              bookingId:
                                prev.bookingId &&
                                completedServiceBookings.some(
                                  (bk) =>
                                    bk.id === prev.bookingId &&
                                    bk.workerId === nextWorkerId
                                )
                                  ? prev.bookingId
                                  : '',
                            }));
                            setFormErrors((prev) => ({
                              ...prev,
                              reportedWorkerId: undefined,
                            }));
                          }}
                          className={getInputClasses(
                            Boolean(formErrors.reportedWorkerId)
                          )}
                        >
                          <option value="">
                            -- Choose a registered worker --
                          </option>
                          {filteredReportableWorkers.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.name} · {w.city}
                              {w.categories ? ` (${w.categories})` : ''}
                            </option>
                          ))}
                        </select>
                        {formErrors.reportedWorkerId ? (
                          <p className="text-xs font-medium text-red-600">
                            {formErrors.reportedWorkerId}
                          </p>
                        ) : null}
                        {selectedWorkerInfo ? (
                          <p className="text-xs text-slate-600">
                            Selected:{' '}
                            <strong className="text-slate-900">
                              {selectedWorkerInfo.name}
                            </strong>{' '}
                            in {selectedWorkerInfo.city}
                            {selectedWorkerInfo.categories
                              ? ` · ${selectedWorkerInfo.categories}`
                              : ''}
                          </p>
                        ) : null}
                      </>
                    ) : (
                      <div
                        role="status"
                        className="rounded-xl border border-dashed border-rose-300 bg-white p-4 text-xs text-slate-700"
                      >
                        <strong className="text-slate-900">
                          Service required before reporting:
                        </strong>{' '}
                        {user.role === 'worker'
                          ? 'Only residents who have taken a completed service from a worker can submit a worker report.'
                          : 'You cannot report a worker unless you have taken a completed service from them. Once one of your bookings is marked Completed, that worker can be selected here.'}
                      </div>
                    )}
                  </div>
                ) : null}

                {/* Category & Priority Row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="min-w-0">
                    <label
                      htmlFor="support-category"
                      className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
                    >
                      {activeTab === 'contact'
                        ? 'Support Topic *'
                        : activeTab === 'complaint'
                          ? 'Complaint Category *'
                          : 'Report Reason *'}
                    </label>
                    <select
                      id="support-category"
                      value={formValues.category}
                      onChange={(e) => {
                        const val = e.target.value;
                        const reportMeta =
                          activeTab === 'report_worker'
                            ? WORKER_REPORT_REASONS.find(
                                (r) => r.label === val
                              )
                            : undefined;
                        setFormValues((prev) => ({
                          ...prev,
                          category: val,
                          ...(reportMeta
                            ? { priority: reportMeta.suggestedPriority }
                            : {}),
                        }));
                        setFormErrors((prev) => ({
                          ...prev,
                          category: undefined,
                        }));
                      }}
                      className={getInputClasses(Boolean(formErrors.category))}
                    >
                      {activeTab === 'contact'
                        ? CONTACT_SUPPORT_TOPICS.map((topic) => (
                            <option key={topic} value={topic}>
                              {topic}
                            </option>
                          ))
                        : activeTab === 'complaint'
                          ? COMPLAINT_CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))
                          : WORKER_REPORT_REASONS.map((reason) => (
                              <option key={reason.label} value={reason.label}>
                                {reason.label}
                              </option>
                            ))}
                    </select>
                    {activeTab === 'report_worker' ? (
                      <p className="mt-1 text-xs text-slate-500">
                        {
                          WORKER_REPORT_REASONS.find(
                            (r) => r.label === formValues.category
                          )?.description
                        }
                      </p>
                    ) : null}
                    {formErrors.category ? (
                      <p className="mt-1 text-xs font-medium text-red-600">
                        {formErrors.category}
                      </p>
                    ) : null}
                  </div>

                  <div className="min-w-0">
                    <label
                      htmlFor="support-priority"
                      className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
                    >
                      Urgency / Priority
                    </label>
                    <select
                      id="support-priority"
                      value={formValues.priority}
                      onChange={(e) =>
                        setFormValues((prev) => ({
                          ...prev,
                          priority: e.target.value as SupportPriority,
                        }))
                      }
                      className={getInputClasses(false)}
                    >
                      <option value="Normal">Normal</option>
                      <option value="Urgent">Urgent</option>
                      <option value="Critical">Critical (Safety / Immediate)</option>
                    </select>
                  </div>
                </div>

                {/* Linked Booking & Incident Date / Resolution */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="min-w-0">
                    <label
                      htmlFor="support-booking"
                      className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
                    >
                      {isWorkerComplaint
                        ? 'Completed Job *'
                        : 'Related Booking (Optional)'}
                    </label>
                    <select
                      id="support-booking"
                      value={formValues.bookingId}
                      disabled={isWorkerComplaintBlocked || isReportWorkerBlocked}
                      onChange={(e) => handleBookingChange(e.target.value)}
                      className={getInputClasses(Boolean(formErrors.bookingId))}
                    >
                      <option value="">
                        {isWorkerComplaint
                          ? completedWorkerBookings.length > 0
                            ? '-- Select a completed job --'
                            : '-- No completed jobs available --'
                          : isReportWorkerBlocked
                            ? '-- No completed services available --'
                            : '-- No specific booking selected --'}
                      </option>
                      {complaintBookingOptions.map((bk) => (
                        <option key={bk.id} value={bk.id}>
                          {bk.id} · {bk.serviceTitle} ({bk.formattedDate} ·{' '}
                          {bk.status})
                        </option>
                      ))}
                    </select>
                    {formErrors.bookingId ? (
                      <p className="mt-1 text-xs font-medium text-red-600">
                        {formErrors.bookingId}
                      </p>
                    ) : null}
                  </div>

                  {activeTab === 'contact' ? (
                    <div className="min-w-0">
                      <label
                        htmlFor="support-contact-method"
                        className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
                      >
                        Preferred Response Channel
                      </label>
                      <select
                        id="support-contact-method"
                        value={formValues.preferredContactMethod}
                        onChange={(e) =>
                          setFormValues((prev) => ({
                            ...prev,
                            preferredContactMethod: e.target
                              .value as PreferredContactMethod,
                          }))
                        }
                        className={getInputClasses(false)}
                      >
                        <option value="In-App Updates">
                          In-App Ticket Updates
                        </option>
                        <option value="Email">Email</option>
                        <option value="Phone Call">Phone Call</option>
                      </select>
                    </div>
                  ) : (
                    <div className="min-w-0">
                      <label
                        htmlFor="support-incident-date"
                        className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
                      >
                        Incident Date
                      </label>
                      <input
                        id="support-incident-date"
                        type="date"
                        max={todayIso}
                        value={formValues.incidentDate}
                        onChange={(e) => {
                          setFormValues((prev) => ({
                            ...prev,
                            incidentDate: e.target.value,
                          }));
                          setFormErrors((prev) => ({
                            ...prev,
                            incidentDate: undefined,
                          }));
                        }}
                        className={getInputClasses(
                          Boolean(formErrors.incidentDate)
                        )}
                      />
                      {formErrors.incidentDate ? (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {formErrors.incidentDate}
                        </p>
                      ) : null}
                    </div>
                  )}
                </div>

                {/* Contact Details for Contact Support */}
                {activeTab === 'contact' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="min-w-0">
                      <label
                        htmlFor="support-email"
                        className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
                      >
                        Contact Email{' '}
                        {formValues.preferredContactMethod === 'Email'
                          ? '*'
                          : '(Optional)'}
                      </label>
                      <input
                        id="support-email"
                        type="email"
                        value={formValues.contactEmail}
                        onChange={(e) => {
                          setFormValues((prev) => ({
                            ...prev,
                            contactEmail: e.target.value,
                          }));
                          setFormErrors((prev) => ({
                            ...prev,
                            contactEmail: undefined,
                          }));
                        }}
                        placeholder="you@example.com"
                        className={getInputClasses(
                          Boolean(formErrors.contactEmail)
                        )}
                      />
                      {formErrors.contactEmail ? (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {formErrors.contactEmail}
                        </p>
                      ) : null}
                    </div>

                    <div className="min-w-0">
                      <label
                        htmlFor="support-phone"
                        className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
                      >
                        Contact Phone{' '}
                        {formValues.preferredContactMethod === 'Phone Call'
                          ? '*'
                          : '(Optional)'}
                      </label>
                      <input
                        id="support-phone"
                        type="tel"
                        inputMode="numeric"
                        value={formValues.contactPhone}
                        onChange={(e) => {
                          const { value } = sanitizePhone(e.target.value);
                          setFormValues((prev) => ({
                            ...prev,
                            contactPhone: value,
                          }));
                          setFormErrors((prev) => ({
                            ...prev,
                            contactPhone: undefined,
                          }));
                        }}
                        placeholder="10-digit mobile number"
                        className={getInputClasses(
                          Boolean(formErrors.contactPhone)
                        )}
                      />
                      {formErrors.contactPhone ? (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {formErrors.contactPhone}
                        </p>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                {/* Desired Resolution for Complaints */}
                {activeTab === 'complaint' ? (
                  <div>
                    <label
                      htmlFor="complaint-resolution"
                      className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
                    >
                      Preferred Resolution
                    </label>
                    <select
                      id="complaint-resolution"
                      value={formValues.desiredResolution}
                      onChange={(e) =>
                        setFormValues((prev) => ({
                          ...prev,
                          desiredResolution: e.target.value,
                        }))
                      }
                      className={getInputClasses(false)}
                    >
                      {COMPLAINT_RESOLUTIONS.map((res) => (
                        <option key={res} value={res}>
                          {res}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}

                {/* Subject */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="support-subject"
                      className="text-xs font-semibold uppercase tracking-wider text-slate-600"
                    >
                      Subject *
                    </label>
                    <span className="text-[11px] text-slate-400">
                      {formValues.subject.length}/120
                    </span>
                  </div>
                  <input
                    id="support-subject"
                    type="text"
                    maxLength={120}
                    value={formValues.subject}
                    onChange={(e) => {
                      setFormValues((prev) => ({
                        ...prev,
                        subject: e.target.value,
                      }));
                      setFormErrors((prev) => ({
                        ...prev,
                        subject: undefined,
                      }));
                    }}
                    placeholder={
                      activeTab === 'contact'
                        ? 'e.g., Unable to update my saved address in Pune'
                        : activeTab === 'complaint'
                          ? 'e.g., Worker arrived 2 hours late and left repair incomplete'
                          : 'e.g., Safety concern / no-show for scheduled plumbing visit'
                    }
                    className={getInputClasses(Boolean(formErrors.subject))}
                  />
                  {formErrors.subject ? (
                    <p className="mt-1 text-xs font-medium text-red-600">
                      {formErrors.subject}
                    </p>
                  ) : null}
                </div>

                {/* Detailed Description */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="support-description"
                      className="text-xs font-semibold uppercase tracking-wider text-slate-600"
                    >
                      {activeTab === 'report_worker'
                        ? 'Detailed Incident Description *'
                        : 'Detailed Description *'}
                    </label>
                    <span className="text-[11px] text-slate-400">
                      {formValues.description.length}/1000
                    </span>
                  </div>
                  <textarea
                    id="support-description"
                    rows={4}
                    maxLength={1000}
                    value={formValues.description}
                    onChange={(e) => {
                      setFormValues((prev) => ({
                        ...prev,
                        description: e.target.value,
                      }));
                      setFormErrors((prev) => ({
                        ...prev,
                        description: undefined,
                      }));
                    }}
                    placeholder={
                      activeTab === 'contact'
                        ? 'Describe how our support team can help you...'
                        : activeTab === 'complaint'
                          ? 'Include what went wrong, timeline, and any booking context...'
                          : 'Describe clearly what happened, when it occurred, and any impact...'
                    }
                    className={getInputClasses(Boolean(formErrors.description))}
                  />
                  {formErrors.description ? (
                    <p className="mt-1 text-xs font-medium text-red-600">
                      {formErrors.description}
                    </p>
                  ) : null}
                </div>

                {/* Optional Evidence / Context Notes for Worker Reports */}
                {activeTab === 'report_worker' ? (
                  <>
                    <div>
                      <label
                        htmlFor="report-evidence"
                        className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
                      >
                        Supporting Details / Reference Notes (Optional)
                      </label>
                      <input
                        id="report-evidence"
                        type="text"
                        maxLength={300}
                        value={formValues.evidenceSummary}
                        onChange={(e) =>
                          setFormValues((prev) => ({
                            ...prev,
                            evidenceSummary: e.target.value,
                          }))
                        }
                        placeholder="e.g., Call logs, neighbor witness, or specific messages"
                        className={getInputClasses(false)}
                      />
                    </div>

                    <div>
                      <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formValues.goodFaithConfirmed}
                          onChange={(e) => {
                            setFormValues((prev) => ({
                              ...prev,
                              goodFaithConfirmed: e.target.checked,
                            }));
                            setFormErrors((prev) => ({
                              ...prev,
                              goodFaithConfirmed: undefined,
                            }));
                          }}
                          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                        />
                        <span>
                          I confirm that the details in this worker report are
                          accurate to the best of my knowledge and submitted in
                          good faith.
                        </span>
                      </label>
                      {formErrors.goodFaithConfirmed ? (
                        <p className="mt-1 text-xs font-medium text-red-600">
                          {formErrors.goodFaithConfirmed}
                        </p>
                      ) : null}
                    </div>
                  </>
                ) : null}

                {/* Submit Bar */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-slate-500">
                    Submitted under{' '}
                    <strong className="text-slate-700">{displayName}</strong> (
                    {user.role === 'consumer' ? 'Resident' : 'Worker'})
                  </p>
                  <button
                    type="submit"
                    disabled={
                      (activeTab === 'report_worker' &&
                        reportableWorkers.length === 0) ||
                      isWorkerComplaintBlocked
                    }
                    className={`w-full sm:w-auto rounded-xl px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-all ${
                      (activeTab === 'report_worker' &&
                        reportableWorkers.length === 0) ||
                      isWorkerComplaintBlocked
                        ? 'bg-slate-300 cursor-not-allowed'
                        : activeTab === 'report_worker'
                          ? 'bg-rose-600 hover:bg-rose-700 cursor-pointer'
                          : activeTab === 'complaint'
                            ? 'bg-amber-600 hover:bg-amber-700 cursor-pointer'
                            : 'bg-blue-600 hover:bg-blue-700 cursor-pointer'
                    }`}
                  >
                    {activeTab === 'contact'
                      ? 'Submit Support Inquiry'
                      : activeTab === 'complaint'
                        ? 'Submit Complaint'
                        : 'Submit Worker Report'}
                  </button>
                </div>
              </form>
            </section>

            {/* Right Sidebar: Direct Contact Info + Quick FAQs */}
            <aside className="lg:col-span-4 min-w-0 space-y-5">
              {/* Direct Contact Channels Card */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-3">
                <h3 className="font-display text-base font-bold text-slate-900">
                  Support Channels
                </h3>
                {SITE_CONFIG.contactEmail || SITE_CONFIG.contactPhone ? (
                  <div className="space-y-2 text-sm text-slate-600">
                    {SITE_CONFIG.contactEmail ? (
                      <div>
                        <div className="text-xs font-semibold text-slate-500">
                          Email
                        </div>
                        <a
                          href={`mailto:${SITE_CONFIG.contactEmail}`}
                          className="font-medium text-blue-600 hover:underline"
                        >
                          {SITE_CONFIG.contactEmail}
                        </a>
                      </div>
                    ) : null}
                    {SITE_CONFIG.contactPhone ? (
                      <div>
                        <div className="text-xs font-semibold text-slate-500">
                          Phone
                        </div>
                        <a
                          href={`tel:${SITE_CONFIG.contactPhone.replace(/\s+/g, '')}`}
                          className="font-medium text-blue-600 hover:underline"
                        >
                          {SITE_CONFIG.contactPhone}
                        </a>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-xs leading-relaxed text-slate-600">
                    Use the in-app Help &amp; Support Center to log support
                    inquiries, formal complaints, and worker reports. Every
                    submission generates a trackable reference ID under{' '}
                    <button
                      type="button"
                      onClick={() => switchTab('tickets')}
                      className="font-semibold text-blue-600 hover:underline cursor-pointer"
                    >
                      My Tickets
                    </button>
                    .
                  </p>
                )}

                <div className="pt-3 border-t border-slate-100 text-xs text-slate-500 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span>Support Inquiries:</span>
                    <span className="font-mono font-semibold text-slate-700">
                      SUP-XXXXX
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Complaints:</span>
                    <span className="font-mono font-semibold text-slate-700">
                      CMP-XXXXX
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Worker Reports:</span>
                    <span className="font-mono font-semibold text-slate-700">
                      RPT-XXXXX
                    </span>
                  </div>
                </div>
              </div>

              {/* Frequently Asked Questions Accordion */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs space-y-3">
                <h3 className="font-display text-base font-bold text-slate-900">
                  Quick Help &amp; FAQs
                </h3>
                <div className="divide-y divide-slate-100">
                  {HELP_FAQ_ITEMS.map((faq) => {
                    const isOpen = openFaqId === faq.id;
                    return (
                      <div key={faq.id} className="py-2.5 first:pt-0 last:pb-0">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenFaqId((prev) =>
                              prev === faq.id ? null : faq.id
                            )
                          }
                          aria-expanded={isOpen}
                          className="w-full flex items-start justify-between gap-2 text-left text-xs sm:text-sm font-semibold text-slate-800 hover:text-blue-700 transition-colors cursor-pointer"
                        >
                          <span>{faq.question}</span>
                          <span
                            aria-hidden="true"
                            className="shrink-0 text-slate-400"
                          >
                            {isOpen ? '−' : '+'}
                          </span>
                        </button>
                        {isOpen ? (
                          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                            {faq.answer}
                          </p>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            </aside>
          </div>
        ) : (
          /* Tab 4: My Tickets Tracker */
          <section className="space-y-5">
            {/* Filters Bar */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-6">
                <label htmlFor="ticket-search" className="sr-only">
                  Search support tickets
                </label>
                <input
                  id="ticket-search"
                  type="text"
                  value={ticketSearch}
                  onChange={(e) => setTicketSearch(e.target.value)}
                  placeholder="Search by ticket ID, subject, worker, or booking ID..."
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="sm:col-span-3">
                <label htmlFor="ticket-type-filter" className="sr-only">
                  Filter by ticket type
                </label>
                <select
                  id="ticket-type-filter"
                  value={ticketTypeFilter}
                  onChange={(e) =>
                    setTicketTypeFilter(
                      e.target.value as 'all' | SupportTicketType
                    )
                  }
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 focus:border-blue-600 focus:outline-none cursor-pointer"
                >
                  <option value="all">All Types ({userTickets.length})</option>
                  <option value="contact">Contact Support</option>
                  <option value="complaint">Complaints</option>
                  <option value="report_worker">Worker Reports</option>
                </select>
              </div>

              <div className="sm:col-span-3">
                <label htmlFor="ticket-status-filter" className="sr-only">
                  Filter by ticket status
                </label>
                <select
                  id="ticket-status-filter"
                  value={ticketStatusFilter}
                  onChange={(e) =>
                    setTicketStatusFilter(
                      e.target.value as 'all' | SupportTicketStatus
                    )
                  }
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 focus:border-blue-600 focus:outline-none cursor-pointer"
                >
                  <option value="all">All Statuses</option>
                  <option value="Open">Open</option>
                  <option value="Under Review">Under Review</option>
                  <option value="Resolved">Resolved</option>
                  <option value="Closed">Closed</option>
                </select>
              </div>
            </div>

            {/* Ticket Cards */}
            {filteredTickets.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-5">
                {filteredTickets.map((ticket) => {
                  const typeMeta = TICKET_TYPE_META[ticket.type];
                  const statusMeta = TICKET_STATUS_META[ticket.status];
                  const followUpCount = ticket.followUpNotes?.length ?? 0;
                  const hasUnreadReply = unreadTicketIds.has(ticket.id);
                  const latestAdminReply = getLatestAdminReplyForTicket(ticket);

                  return (
                    <article
                      key={ticket.id}
                      className={`min-w-0 overflow-hidden flex flex-col justify-between rounded-xl sm:rounded-2xl border bg-white p-3.5 sm:p-5 shadow-2xs hover:border-blue-200 hover:shadow-md transition-all ${
                        hasUnreadReply
                          ? 'border-blue-300 ring-1 ring-blue-100'
                          : 'border-slate-200/90'
                      }`}
                    >
                      <div className="space-y-2.5 sm:space-y-3 min-w-0">
                        <div className="flex items-start justify-between gap-2.5 sm:gap-3 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
                            {hasUnreadReply ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-bold text-white">
                                <span
                                  aria-hidden="true"
                                  className="h-1.5 w-1.5 rounded-full bg-white"
                                />
                                New Reply
                              </span>
                            ) : null}
                            <span
                              className={`inline-flex items-center rounded-full border px-2 sm:px-2.5 py-0.5 text-[10px] sm:text-[11px] font-semibold ${typeMeta.badgeClass}`}
                            >
                              {typeMeta.shortLabel}
                            </span>
                            <span className="text-[11px] sm:text-xs font-mono text-slate-500">
                              {ticket.id}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${TICKET_PRIORITY_STYLES[ticket.priority]}`}
                            >
                              {ticket.priority}
                            </span>
                          </div>

                          <span
                            className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-2 sm:px-2.5 py-0.5 text-[11px] sm:text-xs font-semibold ${statusMeta.badgeClass}`}
                          >
                            <span
                              aria-hidden="true"
                              className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
                            />
                            <span>{ticket.status}</span>
                          </span>
                        </div>

                        <div>
                          <div className="text-[11px] sm:text-xs font-medium text-slate-500">
                            {ticket.category} · {ticket.city}
                          </div>
                          <h3 className="mt-1 font-display text-sm sm:text-base font-bold text-slate-900">
                            {ticket.subject}
                          </h3>
                          <p className="mt-1 sm:mt-1.5 text-[11px] sm:text-xs leading-relaxed text-slate-600 line-clamp-2">
                            {ticket.description}
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-1.5 sm:gap-2 text-[11px] sm:text-xs">
                          {ticket.reportedWorkerName ? (
                            <span className="rounded-lg bg-rose-50 border border-rose-200/70 px-2 sm:px-2.5 py-0.5 sm:py-1 font-medium text-rose-800">
                              Worker: {ticket.reportedWorkerName}
                            </span>
                          ) : null}
                          {ticket.bookingId ? (
                            <span className="rounded-lg bg-slate-100 px-2 sm:px-2.5 py-0.5 sm:py-1 font-medium text-slate-700">
                              Booking: {ticket.bookingId}
                            </span>
                          ) : null}
                        </div>

                        {latestAdminReply ? (
                          <div className="rounded-xl border border-blue-200/80 bg-blue-50/60 px-3 py-2 text-[11px] text-slate-700">
                            <span className="font-semibold text-blue-800">
                              {latestAdminReply.authorName || 'Support Team'}:
                            </span>{' '}
                            <span className="line-clamp-2">
                              {latestAdminReply.message}
                            </span>
                          </div>
                        ) : null}
                      </div>

                      <div className="mt-3.5 sm:mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] sm:text-xs text-slate-500">
                          {formatSupportTimestamp(
                            ticket.updatedAt ?? ticket.createdAt
                          )}
                          {followUpCount > 0
                            ? ` · ${followUpCount} note${
                                followUpCount === 1 ? '' : 's'
                              }`
                            : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedTicketId(ticket.id);
                            setFollowUpDraft('');
                            setFollowUpError(null);
                            markTicketRead?.(ticket.id);
                          }}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700 transition-colors cursor-pointer"
                        >
                          View &amp; Update
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 sm:p-10 text-center">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  {userTickets.length === 0
                    ? 'No support tickets, complaints, or reports yet'
                    : 'No tickets match your current filters'}
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
                  {userTickets.length === 0
                    ? 'When you contact support, raise a complaint, or report a worker, your submissions will appear here for tracking.'
                    : 'Try clearing your search or status filter to view all your submitted tickets.'}
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                  {userTickets.length === 0 ? (
                    <>
                      <button
                        type="button"
                        onClick={() => switchTab('contact')}
                        className="rounded-xl bg-blue-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
                      >
                        Contact Support
                      </button>
                      <button
                        type="button"
                        onClick={() => switchTab('complaint')}
                        className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        Raise Complaint
                      </button>
                      {reportableWorkers.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => switchTab('report_worker')}
                          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs sm:text-sm font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                        >
                          Report Worker
                        </button>
                      ) : null}
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setTicketSearch('');
                        setTicketTypeFilter('all');
                        setTicketStatusFilter('all');
                      }}
                      className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
                    >
                      Reset Filters
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>
        )}
      </main>

      {/* Ticket Detail & Follow-Up Modal */}
      {selectedTicket ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs px-3.5 sm:px-4 py-4 sm:py-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ticket-detail-title"
          onClick={() => setSelectedTicketId(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="shrink-0 flex items-start justify-between gap-4 border-b border-slate-200/80 bg-white px-4 sm:px-6 py-3.5 sm:py-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      TICKET_TYPE_META[selectedTicket.type].badgeClass
                    }`}
                  >
                    {TICKET_TYPE_META[selectedTicket.type].label}
                  </span>
                  <span className="text-xs font-mono text-slate-500">
                    {selectedTicket.id}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      TICKET_STATUS_META[selectedTicket.status].badgeClass
                    }`}
                  >
                    {selectedTicket.status}
                  </span>
                </div>
                <h2
                  id="ticket-detail-title"
                  className="mt-1.5 font-display text-base sm:text-lg font-bold text-slate-900"
                >
                  {selectedTicket.subject}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTicketId(null)}
                aria-label="Close"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-slate-50 border border-slate-100 p-4 text-xs">
                <div>
                  <span className="text-slate-500">Category:</span>{' '}
                  <strong className="text-slate-900">
                    {selectedTicket.category}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Priority:</span>{' '}
                  <strong className="text-slate-900">
                    {selectedTicket.priority}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">City:</span>{' '}
                  <strong className="text-slate-900">
                    {selectedTicket.city}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Submitted:</span>{' '}
                  <strong className="text-slate-900">
                    {formatSupportTimestamp(selectedTicket.createdAt)}
                  </strong>
                </div>
                {selectedTicket.bookingId ? (
                  <div className="sm:col-span-2">
                    <span className="text-slate-500">Linked Booking:</span>{' '}
                    <strong className="text-slate-900">
                      {selectedTicket.bookingId}
                      {selectedTicket.bookingSummary
                        ? ` — ${selectedTicket.bookingSummary}`
                        : ''}
                    </strong>
                  </div>
                ) : null}
                {selectedTicket.reportedWorkerName ? (
                  <div className="sm:col-span-2">
                    <span className="text-slate-500">Reported Worker:</span>{' '}
                    <strong className="text-rose-800">
                      {selectedTicket.reportedWorkerName}
                      {selectedTicket.reportedWorkerCity
                        ? ` (${selectedTicket.reportedWorkerCity})`
                        : ''}
                    </strong>
                  </div>
                ) : null}
                {selectedTicket.desiredResolution ? (
                  <div className="sm:col-span-2">
                    <span className="text-slate-500">
                      Requested Resolution:
                    </span>{' '}
                    <strong className="text-slate-900">
                      {selectedTicket.desiredResolution}
                    </strong>
                  </div>
                ) : null}
                {selectedTicket.preferredContactMethod ? (
                  <div className="sm:col-span-2">
                    <span className="text-slate-500">
                      Preferred Contact:
                    </span>{' '}
                    <strong className="text-slate-900">
                      {selectedTicket.preferredContactMethod}
                      {selectedTicket.contactEmail
                        ? ` · ${selectedTicket.contactEmail}`
                        : ''}
                      {selectedTicket.contactPhone
                        ? ` · ${selectedTicket.contactPhone}`
                        : ''}
                    </strong>
                  </div>
                ) : null}
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Description
                </h3>
                <p className="text-sm leading-relaxed text-slate-700 whitespace-pre-line">
                  {selectedTicket.description}
                </p>
                {selectedTicket.evidenceSummary ? (
                  <p className="mt-2 rounded-lg bg-slate-50 border border-slate-100 px-3 py-2 text-xs text-slate-600">
                    <strong className="text-slate-800">
                      Supporting Notes:
                    </strong>{' '}
                    {selectedTicket.evidenceSummary}
                  </p>
                ) : null}
              </div>

              {selectedTicket.resolutionNote ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-900">
                  <strong className="block text-emerald-800">
                    Resolution Note
                  </strong>
                  <p className="mt-1">{selectedTicket.resolutionNote}</p>
                </div>
              ) : null}

              {/* Follow-up Timeline */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Follow-Up Updates (
                  {selectedTicket.followUpNotes?.length ?? 0})
                </h3>

                {selectedTicket.followUpNotes &&
                selectedTicket.followUpNotes.length > 0 ? (
                  <ul className="space-y-2.5">
                    {selectedTicket.followUpNotes.map((note) => (
                      <li
                        key={note.id}
                        className={`rounded-xl border p-3 text-xs ${
                          note.authorRole === 'admin'
                            ? 'border-blue-200 bg-blue-50/60'
                            : 'border-slate-200/80 bg-slate-50/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-slate-500">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                            <span>{note.authorName}</span>
                            {note.authorRole === 'admin' && (
                              <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                                Support Team
                              </span>
                            )}
                          </span>
                          <span>{formatSupportTimestamp(note.createdAt)}</span>
                        </div>
                        <p className="mt-1 text-slate-700">{note.message}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-slate-500">
                    No follow-up notes added yet.
                  </p>
                )}

                {selectedTicket.status !== 'Closed' ? (
                  <form onSubmit={handleFollowUpSubmit} className="space-y-2">
                    <textarea
                      rows={2}
                      value={followUpDraft}
                      onChange={(e) => {
                        setFollowUpDraft(e.target.value);
                        setFollowUpError(null);
                      }}
                      placeholder="Add a follow-up update or additional details..."
                      className={getInputClasses(Boolean(followUpError))}
                    />
                    {followUpError ? (
                      <p className="text-xs font-medium text-red-600">
                        {followUpError}
                      </p>
                    ) : null}
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
                      >
                        Add Follow-Up Note
                      </button>
                    </div>
                  </form>
                ) : null}
              </div>

              {/* Ticket Status Controls */}
              <div className="pt-4 border-t border-slate-200/80 space-y-3">
                {selectedTicket.status === 'Open' ||
                selectedTicket.status === 'Under Review' ? (
                  <div className="space-y-2">
                    <label
                      htmlFor="ticket-resolution-note"
                      className="block text-xs font-semibold text-slate-600"
                    >
                      Optional Resolution / Closure Note
                    </label>
                    <input
                      id="ticket-resolution-note"
                      type="text"
                      value={resolutionDraft}
                      onChange={(e) => setResolutionDraft(e.target.value)}
                      placeholder="e.g., Issue sorted out with the worker"
                      className={getInputClasses(false)}
                    />
                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          handleStatusChange(
                            selectedTicket.id,
                            'Resolved',
                            resolutionDraft.trim() || undefined
                          )
                        }
                        className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        Mark as Resolved
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleStatusChange(
                            selectedTicket.id,
                            'Closed',
                            resolutionDraft.trim() || undefined
                          )
                        }
                        className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        Close Ticket
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col xs:flex-row xs:items-center justify-between gap-3">
                    <span className="text-xs text-slate-500">
                      This ticket is currently {selectedTicket.status.toLowerCase()}.
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleStatusChange(selectedTicket.id, 'Open')
                      }
                      className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
                    >
                      Reopen Ticket
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
