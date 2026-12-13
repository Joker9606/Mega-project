import { useEffect, useMemo, useState } from 'react';
import { AdminDashboardPage } from './components/admin/AdminDashboardPage';
import { AuthPage, type AuthenticatedUser } from './components/AuthPage';
import { BrandLogo } from './components/BrandLogo';
import { HomePage, type InfoDialogKind } from './components/HomePage';
import { WorkerDashboardPage } from './components/WorkerDashboardPage';
import { SITE_CONFIG } from './config/site';
import type { HomeServiceItem, ServiceCategory } from './data/servicesData';
import {
  CATEGORIES_KEY,
  COMMISSION_KEY,
  OFFERS_KEY,
  SERVICES_KEY,
  SETTINGS_KEY,
  getSeedCategories,
  getSeedServices,
  loadCategories,
  loadCommissionConfig,
  loadOffers,
  loadPlatformSettings,
  loadServices,
  saveCategories,
  saveCommissionConfig,
  saveOffers,
  savePlatformSettings,
  saveServices,
  type CommissionConfig,
  type OfferCoupon,
  type PlatformSettings,
} from './utils/adminStore';
import type { AuthMode, UserRole } from './utils/authValidation';
import {
  evaluateRescheduleTargetSlot,
  formatDateTimeLabel,
  formatReadableDate,
  getBookingTimingInfo,
} from './utils/bookingSchedule';
import {
  type ActionResult,
  type ContactInfoUpdate,
  type PersonalDetailsUpdate,
} from './components/UserProfilePage';
import type { ReviewSubmissionInput } from './components/WriteReviewModal';
import {
  loadAccounts,
  loadBookings,
  loadReviews,
  loadSupportTickets,
  normalizeAvailableSlotIds,
  normalizeBlockedDates,
  normalizeSavedAddresses,
  saveAccounts,
  saveBookings,
  saveReviews,
  saveSupportTickets,
  toCustomerSummaries,
  toWorkerProfiles,
  type BookingRecord,
  type BookingStatus,
  type BookingStatusUpdate,
  type JobProgressStage,
  type ReviewRecord,
  type SavedAddress,
  type StoredAccount,
  type SupportTicketRecord,
  type SupportTicketStatus,
  type WorkerApprovalStatus,
  type WorkerProfile,
  type WorkerProfileDetailsUpdate,
} from './utils/networkStore';

type ActiveDialog = null | 'role-select' | InfoDialogKind;

const FOOTER_DIALOG_CONTENT: Record<
  InfoDialogKind,
  { title: string; body: string }
> = {
  about: {
    title: 'About Us',
    body: `${SITE_CONFIG.brandName} connects local residents across India with real registered neighborhood workers for essential day-to-day services. No demo or placeholder workers are listed—if no worker is available in a city, it is shown clearly.`,
  },
  privacy: {
    title: 'Privacy Policy',
    body: 'Account details, booking requests, and support tickets are stored locally in your browser session for the features you submit. Sensitive identity digits are never displayed in public worker listings.',
  },
  terms: {
    title: 'Terms & Conditions',
    body: 'Consumers and workers agree to provide accurate city, contact, and service information and follow transparent booking communication.',
  },
  faq: {
    title: 'Help & Support',
    body: 'Register or log in as a Consumer or Worker to browse everyday services, manage bookings, contact support, raise complaints, or report workers for safety and conduct issues.',
  },
};

export default function App() {
  const [activeDialog, setActiveDialog] = useState<ActiveDialog>(null);
  const [accounts, setAccounts] = useState<StoredAccount[]>(() =>
    loadAccounts()
  );
  const [bookings, setBookings] = useState<BookingRecord[]>(() =>
    loadBookings()
  );
  const [reviews, setReviews] = useState<ReviewRecord[]>(() => loadReviews());
  const [supportTickets, setSupportTickets] = useState<SupportTicketRecord[]>(
    () => loadSupportTickets()
  );
  const [categories, setCategories] = useState<ServiceCategory[]>(() =>
    loadCategories()
  );
  const [services, setServices] = useState<HomeServiceItem[]>(() =>
    loadServices()
  );
  const [commissionConfig, setCommissionConfig] = useState<CommissionConfig>(
    () => loadCommissionConfig()
  );
  const [offers, setOffers] = useState<OfferCoupon[]>(() => loadOffers());
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings>(
    () => loadPlatformSettings()
  );
  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(
    null
  );
  const [authView, setAuthView] = useState<{
    mode: AuthMode;
    role: UserRole;
  } | null>(null);

  const workers = useMemo(() => toWorkerProfiles(accounts), [accounts]);
  const customers = useMemo(() => toCustomerSummaries(accounts), [accounts]);

  // Keep accounts, bookings, reviews, tickets, and admin config synchronized across tabs
  useEffect(() => {
    const handleStorageSync = (event: StorageEvent) => {
      if (!event.key || event.key === 'snhn_accounts_v1') {
        setAccounts(loadAccounts());
      }
      if (!event.key || event.key === 'snhn_bookings_v1') {
        setBookings(loadBookings());
      }
      if (!event.key || event.key === 'snhn_reviews_v1') {
        setReviews(loadReviews());
      }
      if (!event.key || event.key === 'snhn_support_tickets_v1') {
        setSupportTickets(loadSupportTickets());
      }
      if (!event.key || event.key === CATEGORIES_KEY) {
        setCategories(loadCategories());
      }
      if (!event.key || event.key === SERVICES_KEY) {
        setServices(loadServices());
      }
      if (!event.key || event.key === COMMISSION_KEY) {
        setCommissionConfig(loadCommissionConfig());
      }
      if (!event.key || event.key === OFFERS_KEY) {
        setOffers(loadOffers());
      }
      if (!event.key || event.key === SETTINGS_KEY) {
        setPlatformSettings(loadPlatformSettings());
      }
    };
    window.addEventListener('storage', handleStorageSync);
    return () => window.removeEventListener('storage', handleStorageSync);
  }, []);

  const currentAccount = useMemo(
    () =>
      currentUser
        ? accounts.find((acc) => acc.id === currentUser.id) ?? null
        : null,
    [accounts, currentUser]
  );

  const openRoleSelector = () => {
    setActiveDialog('role-select');
  };

  const openAuthPage = (mode: AuthMode, role: UserRole) => {
    setActiveDialog(null);
    setAuthView({ mode, role });
  };

  const closeDialog = () => {
    setActiveDialog(null);
  };

  const handleRegisterAccount = (newAccount: StoredAccount) => {
    setAccounts((prev) => {
      const next = [...prev, newAccount];
      saveAccounts(next);
      return next;
    });
  };

  const handleUpdateWorkerProfile = (
    workerId: string,
    updates: Partial<
      Pick<WorkerProfile, 'city' | 'serviceCategoryIds' | 'isAvailable'>
    >
  ) => {
    setAccounts((prev) => {
      const next = prev.map((acc) => {
        if (acc.id !== workerId) return acc;
        const hasLockedJob = (acc.serviceCategoryIds?.length ?? 0) > 0;
        const canSetInitialJob =
          !hasLockedJob &&
          updates.serviceCategoryIds !== undefined &&
          updates.serviceCategoryIds.length > 0;
        return {
          ...acc,
          ...(updates.city !== undefined ? { city: updates.city } : {}),
          ...(canSetInitialJob
            ? { serviceCategoryIds: updates.serviceCategoryIds!.slice(0, 1) }
            : {}),
          ...(updates.isAvailable !== undefined
            ? { isAvailable: updates.isAvailable }
            : {}),
          updatedAt: new Date().toISOString(),
        };
      });
      saveAccounts(next);
      return next;
    });

    if (updates.city && currentUser?.id === workerId) {
      setCurrentUser((prev) =>
        prev ? { ...prev, city: updates.city as string } : prev
      );
    }
  };

  const syncAccountNameAcrossRecords = (
    target: StoredAccount,
    nextName: string
  ) => {
    if (nextName === target.name) return;
    const oldIdentifier = target.email || target.phone;
    setBookings((prev) => {
      const next = prev.map((bk) => {
        if (target.role === 'worker' && bk.workerId === target.id) {
          return { ...bk, workerName: nextName };
        }
        if (
          target.role === 'consumer' &&
          bk.customerIdentifier === oldIdentifier
        ) {
          return { ...bk, customerName: nextName };
        }
        return bk;
      });
      saveBookings(next);
      return next;
    });

    setReviews((prev) => {
      const next = prev.map((rev) => {
        if (target.role === 'worker' && rev.workerId === target.id) {
          return { ...rev, workerName: nextName };
        }
        if (
          target.role === 'consumer' &&
          rev.customerIdentifier === oldIdentifier
        ) {
          return { ...rev, customerName: nextName };
        }
        return rev;
      });
      saveReviews(next);
      return next;
    });

    setSupportTickets((prev) => {
      const next = prev.map((ticket) => {
        if (ticket.userId === target.id) {
          return { ...ticket, userName: nextName };
        }
        if (
          target.role === 'worker' &&
          ticket.reportedWorkerId === target.id
        ) {
          return { ...ticket, reportedWorkerName: nextName };
        }
        return ticket;
      });
      saveSupportTickets(next);
      return next;
    });
  };

  const handleUpdatePersonalDetails = (
    accountId: string,
    updates: PersonalDetailsUpdate
  ) => {
    const target = accounts.find((acc) => acc.id === accountId);
    if (!target) return;

    const nowIso = new Date().toISOString();
    setAccounts((prev) => {
      const next = prev.map((acc) => {
        if (acc.id !== accountId) return acc;
        const hasLockedJob = (acc.serviceCategoryIds?.length ?? 0) > 0;
        const canSetInitialJob =
          !hasLockedJob &&
          updates.serviceCategoryIds !== undefined &&
          updates.serviceCategoryIds.length > 0;
        return {
          ...acc,
          name: updates.name,
          city: updates.city,
          ...(canSetInitialJob
            ? { serviceCategoryIds: updates.serviceCategoryIds!.slice(0, 1) }
            : {}),
          ...(updates.serviceDetails !== undefined
            ? { serviceDetails: updates.serviceDetails }
            : {}),
          ...(updates.isAvailable !== undefined
            ? { isAvailable: updates.isAvailable }
            : {}),
          updatedAt: nowIso,
        };
      });
      saveAccounts(next);
      return next;
    });

    if (currentUser?.id === accountId) {
      setCurrentUser((prev) =>
        prev
          ? {
              ...prev,
              name: updates.name,
              city: updates.city,
            }
          : prev
      );
    }

    syncAccountNameAcrossRecords(target, updates.name);
  };

  const handleUpdateWorkerProfileDetails = (
    accountId: string,
    updates: WorkerProfileDetailsUpdate
  ) => {
    const target = accounts.find((acc) => acc.id === accountId);
    if (!target) return;

    const nowIso = new Date().toISOString();
    setAccounts((prev) => {
      const next = prev.map((acc) => {
        if (acc.id !== accountId) return acc;
        const hasLockedJob = (acc.serviceCategoryIds?.length ?? 0) > 0;
        const canSetInitialJob =
          !hasLockedJob &&
          updates.serviceCategoryIds !== undefined &&
          updates.serviceCategoryIds.length > 0;

        return {
          ...acc,
          ...(updates.name !== undefined ? { name: updates.name } : {}),
          ...(updates.city !== undefined ? { city: updates.city } : {}),
          ...(canSetInitialJob
            ? { serviceCategoryIds: updates.serviceCategoryIds!.slice(0, 1) }
            : {}),
          ...(updates.serviceDetails !== undefined
            ? { serviceDetails: updates.serviceDetails }
            : {}),
          ...(updates.isAvailable !== undefined
            ? { isAvailable: updates.isAvailable }
            : {}),
          ...(updates.bio !== undefined ? { bio: updates.bio } : {}),
          ...(updates.skills !== undefined ? { skills: updates.skills } : {}),
          ...('experienceYears' in updates
            ? { experienceYears: updates.experienceYears }
            : {}),
          ...(updates.languages !== undefined
            ? { languages: updates.languages }
            : {}),
          ...(updates.serviceAreas !== undefined
            ? { serviceAreas: updates.serviceAreas }
            : {}),
          ...(updates.workingDays !== undefined
            ? { workingDays: updates.workingDays }
            : {}),
          ...(updates.workingHours !== undefined
            ? { workingHours: updates.workingHours }
            : {}),
          ...(updates.availableSlotIds !== undefined
            ? {
                availableSlotIds: normalizeAvailableSlotIds(
                  updates.availableSlotIds
                ),
              }
            : {}),
          ...(updates.blockedDates !== undefined
            ? { blockedDates: normalizeBlockedDates(updates.blockedDates) }
            : {}),
          ...('startingRate' in updates
            ? { startingRate: updates.startingRate }
            : {}),
          ...('alternatePhone' in updates
            ? { alternatePhone: updates.alternatePhone }
            : {}),
          ...(updates.whatsappAvailable !== undefined
            ? { whatsappAvailable: updates.whatsappAvailable }
            : {}),
          ...(updates.preferredContactMethod !== undefined
            ? { preferredContactMethod: updates.preferredContactMethod }
            : {}),
          ...(updates.toolsAvailable !== undefined
            ? { toolsAvailable: updates.toolsAvailable }
            : {}),
          ...(updates.emergencyAvailable !== undefined
            ? { emergencyAvailable: updates.emergencyAvailable }
            : {}),
          ...(updates.avatarTone !== undefined
            ? { avatarTone: updates.avatarTone }
            : {}),
          updatedAt: nowIso,
        };
      });
      saveAccounts(next);
      return next;
    });

    if (currentUser?.id === accountId) {
      setCurrentUser((prev) =>
        prev
          ? {
              ...prev,
              ...(updates.name !== undefined ? { name: updates.name } : {}),
              ...(updates.city !== undefined ? { city: updates.city } : {}),
            }
          : prev
      );
    }

    if (updates.name !== undefined) {
      syncAccountNameAcrossRecords(target, updates.name);
    }
  };

  const handleUpdateContactInfo = (
    accountId: string,
    updates: ContactInfoUpdate
  ): ActionResult => {
    const target = accounts.find((acc) => acc.id === accountId);
    if (!target) {
      return { ok: false, error: 'Account not found.' };
    }

    const emailLower = updates.email.toLowerCase();
    const duplicate = accounts.find(
      (acc) =>
        acc.id !== accountId &&
        (acc.email.toLowerCase() === emailLower || acc.phone === updates.phone)
    );
    if (duplicate) {
      return {
        ok: false,
        error:
          'Another account is already registered with this email address or phone number.',
      };
    }

    const oldIdentifier = target.email || target.phone;
    const newIdentifier = updates.email || updates.phone;
    const nowIso = new Date().toISOString();

    setAccounts((prev) => {
      const next = prev.map((acc) =>
        acc.id === accountId
          ? {
              ...acc,
              phone: updates.phone,
              email: updates.email,
              updatedAt: nowIso,
            }
          : acc
      );
      saveAccounts(next);
      return next;
    });

    if (currentUser?.id === accountId) {
      setCurrentUser((prev) =>
        prev ? { ...prev, identifier: newIdentifier } : prev
      );
    }

    if (oldIdentifier !== newIdentifier && target.role === 'consumer') {
      setBookings((prev) => {
        const next = prev.map((bk) =>
          bk.customerIdentifier === oldIdentifier
            ? { ...bk, customerIdentifier: newIdentifier }
            : bk
        );
        saveBookings(next);
        return next;
      });

      setReviews((prev) => {
        const next = prev.map((rev) =>
          rev.customerIdentifier === oldIdentifier
            ? { ...rev, customerIdentifier: newIdentifier }
            : rev
        );
        saveReviews(next);
        return next;
      });
    }

    if (oldIdentifier !== newIdentifier) {
      setSupportTickets((prev) => {
        const next = prev.map((ticket) =>
          ticket.userId === accountId
            ? { ...ticket, userIdentifier: newIdentifier }
            : ticket
        );
        saveSupportTickets(next);
        return next;
      });
    }

    return { ok: true };
  };

  const handleSaveAddresses = (
    accountId: string,
    addresses: SavedAddress[]
  ) => {
    const normalized = normalizeSavedAddresses(addresses);
    const defaultAddress =
      normalized.find((addr) => addr.isDefault) ?? normalized[0];
    const nowIso = new Date().toISOString();

    setAccounts((prev) => {
      const next = prev.map((acc) =>
        acc.id === accountId
          ? {
              ...acc,
              savedAddresses: normalized,
              address: defaultAddress ? defaultAddress.addressLine : '',
              updatedAt: nowIso,
            }
          : acc
      );
      saveAccounts(next);
      return next;
    });
  };

  const handleChangePassword = (
    accountId: string,
    currentPassword: string,
    newPassword: string
  ): ActionResult => {
    const target = accounts.find((acc) => acc.id === accountId);
    if (!target) {
      return { ok: false, error: 'Account not found.' };
    }
    if (target.password !== currentPassword) {
      return { ok: false, error: 'Current password is incorrect.' };
    }
    if (currentPassword === newPassword) {
      return {
        ok: false,
        error: 'New password must be different from your current password.',
      };
    }

    const nowIso = new Date().toISOString();
    setAccounts((prev) => {
      const next = prev.map((acc) =>
        acc.id === accountId
          ? { ...acc, password: newPassword, updatedAt: nowIso }
          : acc
      );
      saveAccounts(next);
      return next;
    });

    return { ok: true };
  };

  const handleConfirmBooking = (newBooking: BookingRecord) => {
    setBookings((prev) => {
      const next = [newBooking, ...prev];
      saveBookings(next);
      return next;
    });
  };

  const buildStatusUpdateEntry = (
    status: BookingStatus,
    nowLabel: string,
    stage?: JobProgressStage,
    note?: string
  ): BookingStatusUpdate => ({
    id: `UPD-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
    status,
    ...(stage ? { stage } : {}),
    ...(note?.trim() ? { note: note.trim() } : {}),
    updatedAt: nowLabel,
    updatedBy: currentUser?.role ?? 'worker',
  });

  const handleUpdateBookingStatus = (
    bookingId: string,
    status: BookingStatus,
    earningsAmount?: number,
    options?: {
      note?: string;
      rejectionReason?: string;
      jobStage?: JobProgressStage;
      completionNote?: string;
    }
  ) => {
    const now = new Date();
    const nowIso = now.toISOString();
    const nowLabel = formatDateTimeLabel(now);
    setBookings((prev) => {
      const next = prev.map((bk) => {
        if (bk.id !== bookingId) return bk;
        const existingUpdates = bk.statusUpdates ?? [];

        if (status === 'Accepted') {
          const trimmedNote = options?.note?.trim();
          const stage: JobProgressStage = options?.jobStage ?? 'Assigned';
          return {
            ...bk,
            status,
            jobStage: stage,
            acceptedAt: bk.acceptedAt ?? nowLabel,
            ...(trimmedNote ? { workerResponseNote: trimmedNote } : {}),
            statusUpdates: [
              ...existingUpdates,
              buildStatusUpdateEntry(status, nowLabel, stage, trimmedNote),
            ],
          };
        }
        if (status === 'In Progress') {
          const stage: JobProgressStage =
            options?.jobStage ?? 'Work in Progress';
          const trimmedNote = options?.note?.trim();
          return {
            ...bk,
            status,
            startedAt: bk.startedAt ?? nowLabel,
            jobStage: stage,
            statusUpdates: [
              ...existingUpdates,
              buildStatusUpdateEntry(status, nowLabel, stage, trimmedNote),
            ],
          };
        }
        if (status === 'Declined') {
          const trimmedReason = options?.rejectionReason?.trim();
          return {
            ...bk,
            status,
            rejectedAt: bk.rejectedAt ?? nowLabel,
            ...(trimmedReason ? { rejectionReason: trimmedReason } : {}),
            statusUpdates: [
              ...existingUpdates,
              buildStatusUpdateEntry(status, nowLabel, undefined, trimmedReason),
            ],
          };
        }
        if (status === 'Completed') {
          const trimmedCompletionNote =
            options?.completionNote?.trim() ?? options?.note?.trim();
          const hasAmount =
            typeof earningsAmount === 'number' &&
            Number.isFinite(earningsAmount) &&
            earningsAmount >= 0;
          return {
            ...bk,
            status,
            jobStage: 'Completed' as JobProgressStage,
            completedAt: bk.completedAt ?? nowIso,
            ...(trimmedCompletionNote
              ? { completionNote: trimmedCompletionNote }
              : {}),
            ...(hasAmount
              ? {
                  earningsAmount: Math.round(earningsAmount),
                  paymentStatus: 'Paid' as const,
                  paidAt: bk.paidAt ?? nowIso,
                }
              : {}),
            statusUpdates: [
              ...existingUpdates,
              buildStatusUpdateEntry(
                status,
                nowLabel,
                'Completed',
                trimmedCompletionNote
              ),
            ],
          };
        }
        return { ...bk, status };
      });
      saveBookings(next);
      return next;
    });
  };

  const handleUpdateJobProgress = (
    bookingId: string,
    updates: {
      status?: BookingStatus;
      jobStage?: JobProgressStage;
      note?: string;
      completionNote?: string;
      earningsAmount?: number;
    }
  ) => {
    const now = new Date();
    const nowIso = now.toISOString();
    const nowLabel = formatDateTimeLabel(now);
    setBookings((prev) => {
      const next = prev.map((bk) => {
        if (bk.id !== bookingId) return bk;
        const nextStatus = updates.status ?? bk.status;
        const nextStage =
          updates.jobStage ??
          (nextStatus === 'Completed'
            ? 'Completed'
            : nextStatus === 'In Progress'
              ? bk.jobStage && bk.jobStage !== 'Assigned'
                ? bk.jobStage
                : 'Work in Progress'
              : bk.jobStage ?? 'Assigned');
        const trimmedNote = updates.note?.trim();
        const trimmedCompletionNote = updates.completionNote?.trim();
        const shouldRecordTimeline =
          updates.status !== undefined ||
          updates.jobStage !== undefined ||
          Boolean(trimmedNote);
        const hasAmount =
          typeof updates.earningsAmount === 'number' &&
          Number.isFinite(updates.earningsAmount) &&
          updates.earningsAmount >= 0;

        return {
          ...bk,
          status: nextStatus,
          jobStage: nextStage,
          ...(nextStatus === 'In Progress' && !bk.startedAt
            ? { startedAt: nowLabel }
            : {}),
          ...(nextStatus === 'Completed' && !bk.completedAt
            ? { completedAt: nowIso }
            : {}),
          ...(trimmedCompletionNote !== undefined && trimmedCompletionNote !== ''
            ? { completionNote: trimmedCompletionNote }
            : {}),
          ...(hasAmount
            ? {
                earningsAmount: Math.round(updates.earningsAmount as number),
                paymentStatus: 'Paid' as const,
                paidAt: bk.paidAt ?? nowIso,
              }
            : {}),
          ...(shouldRecordTimeline
            ? {
                statusUpdates: [
                  ...(bk.statusUpdates ?? []),
                  buildStatusUpdateEntry(
                    nextStatus,
                    nowLabel,
                    nextStage,
                    trimmedNote || trimmedCompletionNote
                  ),
                ],
              }
            : {}),
        };
      });
      saveBookings(next);
      return next;
    });
  };

  const handleUpdateBookingEarnings = (
    bookingId: string,
    earningsAmount: number
  ) => {
    const safeAmount = Number.isFinite(earningsAmount)
      ? Math.max(0, Math.round(earningsAmount))
      : 0;
    const nowIso = new Date().toISOString();
    setBookings((prev) => {
      const next = prev.map((bk) =>
        bk.id === bookingId
          ? {
              ...bk,
              earningsAmount: safeAmount,
              paymentStatus: 'Paid' as const,
              paidAt: bk.paidAt ?? nowIso,
              completedAt: bk.completedAt ?? nowIso,
            }
          : bk
      );
      saveBookings(next);
      return next;
    });
  };

  const handleCancelBooking = (bookingId: string, reason: string): boolean => {
    const target = bookings.find((bk) => bk.id === bookingId);
    if (!target || !currentUser) return false;
    if (!getBookingTimingInfo(target).canModifyBefore6Hrs) return false;

    const cancelledAt = formatDateTimeLabel(new Date());

    setBookings((prev) => {
      const next = prev.map((bk) =>
        bk.id === bookingId
          ? {
              ...bk,
              status: 'Cancelled' as const,
              cancelledAt,
              cancelledBy: currentUser.role,
              cancellationReason: reason,
            }
          : bk
      );
      saveBookings(next);
      return next;
    });

    return true;
  };

  const handleRescheduleBooking = (
    bookingId: string,
    newDate: string,
    newTimeSlot: string
  ): boolean => {
    const target = bookings.find((bk) => bk.id === bookingId);
    if (!target) return false;

    const now = new Date();
    if (!getBookingTimingInfo(target, now).canModifyBefore6Hrs) return false;
    if (!evaluateRescheduleTargetSlot(newDate, newTimeSlot, now).valid) {
      return false;
    }

    const rescheduledAt = formatDateTimeLabel(now);
    const newFormattedDate = formatReadableDate(newDate);

    setBookings((prev) => {
      const next = prev.map((bk) =>
        bk.id === bookingId
          ? {
              ...bk,
              date: newDate,
              formattedDate: newFormattedDate,
              timeSlot: newTimeSlot,
              rescheduledAt,
              rescheduleCount: (bk.rescheduleCount ?? 0) + 1,
              previousSchedule: {
                date: bk.date,
                formattedDate: bk.formattedDate,
                timeSlot: bk.timeSlot,
              },
            }
          : bk
      );
      saveBookings(next);
      return next;
    });

    return true;
  };

  const handleSubmitReview = (input: ReviewSubmissionInput): boolean => {
    if (!currentUser || currentUser.role !== 'consumer') return false;
    const booking = bookings.find((bk) => bk.id === input.bookingId);
    if (
      !booking ||
      booking.status !== 'Completed' ||
      booking.customerIdentifier !== currentUser.identifier
    ) {
      return false;
    }

    const nowIso = new Date().toISOString();
    setReviews((prev) => {
      const existing = prev.find((rev) => rev.bookingId === booking.id);
      let next: ReviewRecord[];
      if (existing) {
        next = prev.map((rev) =>
          rev.bookingId === booking.id
            ? {
                ...rev,
                rating: input.rating,
                headline: input.headline || undefined,
                comment: input.comment,
                tags: input.tags,
                updatedAt: nowIso,
              }
            : rev
        );
      } else {
        const newReview: ReviewRecord = {
          id: `REV-${Date.now().toString(36).toUpperCase()}`,
          bookingId: booking.id,
          workerId: booking.workerId,
          workerName: booking.workerName,
          serviceId: booking.serviceId,
          serviceTitle: booking.serviceTitle,
          categoryId: booking.categoryId,
          categoryName: booking.categoryName,
          city: booking.city,
          customerIdentifier: booking.customerIdentifier,
          customerName: booking.customerName,
          rating: input.rating,
          headline: input.headline || undefined,
          comment: input.comment,
          tags: input.tags,
          createdAt: nowIso,
        };
        next = [newReview, ...prev];
      }
      saveReviews(next);
      return next;
    });

    return true;
  };

  const handleReplyToReview = (reviewId: string, replyText: string): boolean => {
    if (!currentUser || currentUser.role !== 'worker') return false;
    const target = reviews.find((rev) => rev.id === reviewId);
    if (!target || target.workerId !== currentUser.id) return false;

    const trimmed = replyText.trim();
    if (trimmed.length < 3) return false;

    const nowIso = new Date().toISOString();
    setReviews((prev) => {
      const next = prev.map((rev) =>
        rev.id === reviewId
          ? {
              ...rev,
              workerReply: trimmed,
              workerRepliedAt: nowIso,
            }
          : rev
      );
      saveReviews(next);
      return next;
    });

    return true;
  };

  const handleCreateSupportTicket = (newTicket: SupportTicketRecord) => {
    setSupportTickets((prev) => {
      const next = [newTicket, ...prev];
      saveSupportTickets(next);
      return next;
    });
  };

  const handleAddSupportFollowUp = (
    ticketId: string,
    message: string
  ): boolean => {
    if (!currentUser) return false;
    const trimmed = message.trim();
    if (trimmed.length < 5) return false;

    const nowIso = new Date().toISOString();
    let updated = false;

    setSupportTickets((prev) => {
      const next = prev.map((ticket) => {
        if (ticket.id !== ticketId) return ticket;
        if (
          ticket.userId !== currentUser.id &&
          ticket.userIdentifier !== currentUser.identifier
        ) {
          return ticket;
        }
        updated = true;
        return {
          ...ticket,
          followUpNotes: [
            ...(ticket.followUpNotes ?? []),
            {
              id: `NOTE-${Date.now().toString(36).toUpperCase()}`,
              authorName: currentUser.name || currentUser.identifier,
              authorRole: currentUser.role,
              message: trimmed,
              createdAt: nowIso,
            },
          ],
          updatedAt: nowIso,
        };
      });
      if (updated) saveSupportTickets(next);
      return next;
    });

    return updated;
  };

  const handleUpdateSupportTicketStatus = (
    ticketId: string,
    status: SupportTicketStatus,
    resolutionNote?: string
  ): boolean => {
    if (!currentUser) return false;
    const nowIso = new Date().toISOString();
    let updated = false;

    setSupportTickets((prev) => {
      const next = prev.map((ticket) => {
        if (ticket.id !== ticketId) return ticket;
        if (
          ticket.userId !== currentUser.id &&
          ticket.userIdentifier !== currentUser.identifier
        ) {
          return ticket;
        }
        updated = true;
        return {
          ...ticket,
          status,
          ...(resolutionNote !== undefined ? { resolutionNote } : {}),
          updatedAt: nowIso,
        };
      });
      if (updated) saveSupportTickets(next);
      return next;
    });

    return updated;
  };

  const handleLoginSuccess = (user: AuthenticatedUser) => {
    setAuthView(null);
    setActiveDialog(null);
    setCurrentUser(user);
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setAuthView(null);
    setActiveDialog(null);
  };

  const handleAdminSaveCategories = (next: ServiceCategory[]) => {
    setCategories(next);
    saveCategories(next);
  };

  const handleAdminSaveServices = (next: HomeServiceItem[]) => {
    setServices(next);
    saveServices(next);
  };

  const handleAdminSaveCommission = (next: CommissionConfig) => {
    setCommissionConfig(next);
    saveCommissionConfig(next);
  };

  const handleAdminSaveOffers = (next: OfferCoupon[]) => {
    setOffers(next);
    saveOffers(next);
  };

  const handleAdminSaveSettings = (next: PlatformSettings) => {
    setPlatformSettings(next);
    savePlatformSettings(next);
  };

  const handleAdminResetCatalog = () => {
    const seedCats = getSeedCategories();
    const seedSvcs = getSeedServices();
    setCategories(seedCats);
    saveCategories(seedCats);
    setServices(seedSvcs);
    saveServices(seedSvcs);
  };

  const handleAdminToggleBlockAccount = (
    accountId: string,
    blocked: boolean,
    reason?: string
  ) => {
    const nowIso = new Date().toISOString();
    setAccounts((prev) => {
      const next = prev.map((acc) =>
        acc.id === accountId
          ? {
              ...acc,
              isBlocked: blocked,
              blockedReason: blocked ? reason : undefined,
              blockedAt: blocked ? nowIso : undefined,
              ...(blocked && acc.role === 'worker'
                ? { isAvailable: false }
                : {}),
              updatedAt: nowIso,
            }
          : acc
      );
      saveAccounts(next);
      return next;
    });
  };

  const handleAdminUpdateCustomerAccount = (
    accountId: string,
    updates: { name: string; phone: string; city: string }
  ) => {
    const nowIso = new Date().toISOString();
    setAccounts((prev) => {
      const next = prev.map((acc) =>
        acc.id === accountId
          ? {
              ...acc,
              name: updates.name,
              phone: updates.phone,
              city: updates.city,
              updatedAt: nowIso,
            }
          : acc
      );
      saveAccounts(next);
      return next;
    });
  };

  const handleAdminApproveWorker = (
    workerId: string,
    status: WorkerApprovalStatus,
    note?: string
  ) => {
    const nowIso = new Date().toISOString();
    setAccounts((prev) => {
      const next = prev.map((acc) =>
        acc.id === workerId
          ? {
              ...acc,
              workerApprovalStatus: status,
              workerApprovalNote: note,
              updatedAt: nowIso,
            }
          : acc
      );
      saveAccounts(next);
      return next;
    });
  };

  const handleAdminToggleVerifyWorker = (
    workerId: string,
    verified: boolean
  ) => {
    const nowIso = new Date().toISOString();
    setAccounts((prev) => {
      const next = prev.map((acc) =>
        acc.id === workerId
          ? { ...acc, isVerifiedByAdmin: verified, updatedAt: nowIso }
          : acc
      );
      saveAccounts(next);
      return next;
    });
  };

  const handleAdminToggleWorkerAvailability = (
    workerId: string,
    available: boolean
  ) => {
    const nowIso = new Date().toISOString();
    setAccounts((prev) => {
      const next = prev.map((acc) =>
        acc.id === workerId
          ? { ...acc, isAvailable: available, updatedAt: nowIso }
          : acc
      );
      saveAccounts(next);
      return next;
    });
  };

  const handleAdminDeleteAccount = (accountId: string) => {
    setAccounts((prev) => {
      const next = prev.filter((acc) => acc.id !== accountId);
      saveAccounts(next);
      return next;
    });
  };

  const handleAdminUpdateBooking = (
    bookingId: string,
    updates: Partial<BookingRecord>
  ) => {
    setBookings((prev) => {
      const next = prev.map((bk) =>
        bk.id === bookingId ? { ...bk, ...updates } : bk
      );
      saveBookings(next);
      return next;
    });
  };

  const handleAdminDeleteBooking = (bookingId: string) => {
    setBookings((prev) => {
      const next = prev.filter((bk) => bk.id !== bookingId);
      saveBookings(next);
      return next;
    });
  };

  const handleAdminToggleHideReview = (
    reviewId: string,
    hidden: boolean,
    note?: string
  ) => {
    const nowIso = new Date().toISOString();
    setReviews((prev) => {
      const next = prev.map((rev) =>
        rev.id === reviewId
          ? {
              ...rev,
              isHidden: hidden,
              adminModerationNote: note,
              updatedAt: nowIso,
            }
          : rev
      );
      saveReviews(next);
      return next;
    });
  };

  const handleAdminDeleteReview = (reviewId: string) => {
    setReviews((prev) => {
      const next = prev.filter((rev) => rev.id !== reviewId);
      saveReviews(next);
      return next;
    });
  };

  const handleAdminReplyTicket = (ticketId: string, message: string) => {
    const nowIso = new Date().toISOString();
    setSupportTickets((prev) => {
      const next = prev.map((ticket) =>
        ticket.id === ticketId
          ? {
              ...ticket,
              status:
                ticket.status === 'Open' ? 'Under Review' : ticket.status,
              followUpNotes: [
                ...(ticket.followUpNotes ?? []),
                {
                  id: `NOTE-${Date.now().toString(36).toUpperCase()}`,
                  authorName: 'Platform Support',
                  authorRole: 'admin' as const,
                  message,
                  createdAt: nowIso,
                },
              ],
              updatedAt: nowIso,
            }
          : ticket
      );
      saveSupportTickets(next);
      return next;
    });
  };

  const handleAdminUpdateTicketStatus = (
    ticketId: string,
    status: SupportTicketStatus,
    resolutionNote?: string
  ) => {
    const nowIso = new Date().toISOString();
    setSupportTickets((prev) => {
      const next = prev.map((ticket) =>
        ticket.id === ticketId
          ? {
              ...ticket,
              status,
              ...(resolutionNote !== undefined ? { resolutionNote } : {}),
              updatedAt: nowIso,
            }
          : ticket
      );
      saveSupportTickets(next);
      return next;
    });
  };

  const renderInfoDialog = () =>
    activeDialog &&
    activeDialog !== 'role-select' && (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs px-4 py-6 overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="info-dialog-title"
        onClick={closeDialog}
      >
        <div
          className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-4">
            <h2
              id="info-dialog-title"
              className="font-display text-lg font-bold text-slate-900"
            >
              {FOOTER_DIALOG_CONTENT[activeDialog].title}
            </h2>
            <button
              type="button"
              onClick={closeDialog}
              aria-label="Close"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
            >
              ✕
            </button>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            {FOOTER_DIALOG_CONTENT[activeDialog].body}
          </p>
          {activeDialog === 'faq' && !currentUser ? (
            <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
              <ul className="space-y-1.5 text-xs text-slate-600">
                <li>
                  <strong className="text-slate-800">Contact Support:</strong>{' '}
                  Ask questions about accounts, cities, or bookings.
                </li>
                <li>
                  <strong className="text-slate-800">Raise Complaints:</strong>{' '}
                  Report service quality issues or scheduling disputes.
                </li>
                <li>
                  <strong className="text-slate-800">Report Workers:</strong>{' '}
                  Flag safety concerns, misconduct, or no-shows.
                </li>
              </ul>
              <button
                type="button"
                onClick={() => openAuthPage('login', 'consumer')}
                className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
              >
                Login to Open Help &amp; Support Center
              </button>
            </div>
          ) : null}
        </div>
      </div>
    );

  if (authView) {
    return (
      <AuthPage
        key={`${authView.mode}-${authView.role}`}
        initialMode={authView.mode}
        initialRole={authView.role}
        accounts={accounts}
        categories={categories}
        requireWorkerApproval={platformSettings.requireWorkerApproval}
        onRegisterAccount={handleRegisterAccount}
        onBackHome={() => setAuthView(null)}
        onLoginSuccess={handleLoginSuccess}
      />
    );
  }

  if (currentUser?.role === 'admin') {
    return (
      <AdminDashboardPage
        user={currentUser}
        accounts={accounts}
        customers={customers}
        workers={workers}
        bookings={bookings}
        reviews={reviews}
        supportTickets={supportTickets}
        categories={categories}
        services={services}
        commissionConfig={commissionConfig}
        offers={offers}
        platformSettings={platformSettings}
        onSaveCategories={handleAdminSaveCategories}
        onSaveServices={handleAdminSaveServices}
        onSaveCommissionConfig={handleAdminSaveCommission}
        onSaveOffers={handleAdminSaveOffers}
        onSavePlatformSettings={handleAdminSaveSettings}
        onResetCatalogDefaults={handleAdminResetCatalog}
        onToggleBlockAccount={handleAdminToggleBlockAccount}
        onUpdateCustomerAccount={handleAdminUpdateCustomerAccount}
        onApproveWorker={handleAdminApproveWorker}
        onToggleVerifyWorker={handleAdminToggleVerifyWorker}
        onToggleWorkerAvailability={handleAdminToggleWorkerAvailability}
        onDeleteAccount={handleAdminDeleteAccount}
        onAdminUpdateBooking={handleAdminUpdateBooking}
        onDeleteBooking={handleAdminDeleteBooking}
        onToggleHideReview={handleAdminToggleHideReview}
        onDeleteReview={handleAdminDeleteReview}
        onAdminReplyTicket={handleAdminReplyTicket}
        onAdminUpdateTicketStatus={handleAdminUpdateTicketStatus}
        onLogout={handleLogout}
      />
    );
  }

  if (currentUser?.role === 'worker') {
    return (
      <>
        <WorkerDashboardPage
          user={currentUser}
          account={currentAccount}
          workers={workers}
          customers={customers}
          bookings={bookings}
          reviews={reviews}
          supportTickets={supportTickets}
          onUpdateBookingStatus={handleUpdateBookingStatus}
          onUpdateJobProgress={handleUpdateJobProgress}
          onUpdateBookingEarnings={handleUpdateBookingEarnings}
          onCancelBooking={handleCancelBooking}
          onReplyToReview={handleReplyToReview}
          onCreateSupportTicket={handleCreateSupportTicket}
          onAddSupportFollowUp={handleAddSupportFollowUp}
          onUpdateSupportTicketStatus={handleUpdateSupportTicketStatus}
          onUpdateWorkerProfile={handleUpdateWorkerProfile}
          onUpdateWorkerProfileDetails={handleUpdateWorkerProfileDetails}
          onUpdatePersonalDetails={handleUpdatePersonalDetails}
          onUpdateContactInfo={handleUpdateContactInfo}
          onSaveAddresses={handleSaveAddresses}
          onChangePassword={handleChangePassword}
          onLogout={handleLogout}
          onOpenInfoDialog={(dialog) => setActiveDialog(dialog)}
        />
        {renderInfoDialog()}
      </>
    );
  }

  if (currentUser) {
    return (
      <>
        <HomePage
          user={currentUser}
          account={currentAccount}
          workers={workers}
          bookings={bookings}
          reviews={reviews}
          supportTickets={supportTickets}
          categories={categories}
          services={services}
          platformSettings={platformSettings}
          onConfirmBooking={handleConfirmBooking}
          onUpdateBookingStatus={handleUpdateBookingStatus}
          onCancelBooking={handleCancelBooking}
          onRescheduleBooking={handleRescheduleBooking}
          onSubmitReview={handleSubmitReview}
          onReplyToReview={handleReplyToReview}
          onCreateSupportTicket={handleCreateSupportTicket}
          onAddSupportFollowUp={handleAddSupportFollowUp}
          onUpdateSupportTicketStatus={handleUpdateSupportTicketStatus}
          onUpdatePersonalDetails={handleUpdatePersonalDetails}
          onUpdateContactInfo={handleUpdateContactInfo}
          onSaveAddresses={handleSaveAddresses}
          onChangePassword={handleChangePassword}
          onLogout={handleLogout}
          onOpenInfoDialog={(dialog) => setActiveDialog(dialog)}
        />
        {renderInfoDialog()}
      </>
    );
  }

  return (
    <div className="relative min-h-dvh flex flex-col bg-white text-slate-900">
      {/* Subtle Light-Mode Ambient Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[560px] bg-[radial-gradient(ellipse_75%_60%_at_50%_-10%,rgba(37,99,235,0.12),rgba(59,130,246,0.03)_55%,transparent)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[480px] opacity-35 [background-image:radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:24px_24px] [mask-image:radial-gradient(ellipse_70%_70%_at_50%_30%,#000_25%,transparent_100%)]"
      />

      {/* Simple Header */}
      <header className="relative z-10 w-full border-b border-slate-200/70 bg-white/80 backdrop-blur-md">
        <div className="mx-auto max-w-6xl xl:max-w-7xl px-3.5 xs:px-4 sm:px-6 lg:px-8 py-3 sm:py-4 flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <BrandLogo />
          </div>

          <button
            type="button"
            onClick={() => openAuthPage('login', 'consumer')}
            className="shrink-0 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs sm:text-sm font-medium text-slate-700 shadow-2xs hover:border-blue-200 hover:bg-blue-50/70 hover:text-blue-700 transition-all cursor-pointer"
          >
            Login
          </button>
        </div>
      </header>

      {/* Centered Hero Section */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-6 py-12 sm:py-24 md:py-28 lg:py-32">
        <div className="mx-auto max-w-2xl lg:max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-blue-50/90 px-3 sm:px-4 py-1.5 text-[11px] sm:text-xs font-semibold tracking-wide text-blue-700 shadow-2xs mb-6 sm:mb-8">
            <span
              aria-hidden="true"
              className="h-2 w-2 shrink-0 rounded-full bg-blue-600"
            />
            <span>Everyday Essentials Across All Cities of India</span>
          </div>

          <h1 className="font-display text-3xl xs:text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 leading-[1.12]">
            Expert Help at Your Doorstep,{' '}
            <span className="bg-gradient-to-r from-blue-600 to-blue-500 bg-clip-text text-transparent">
              Simplified.
            </span>
          </h1>

          <p className="mx-auto mt-4 sm:mt-6 max-w-xl text-sm xs:text-base sm:text-lg leading-relaxed text-slate-600">
            {SITE_CONFIG.brandName} connects you directly with real local
            workers—Plumber, Electrician, Carpenter, Painter, Cook, Housemaid,
            Driver, Mason, Mechanic, Tailor, and more—across every city in
            India.
          </p>

          <div className="mt-8 sm:mt-10 flex justify-center">
            <button
              type="button"
              onClick={openRoleSelector}
              className="group w-full xs:w-auto inline-flex items-center justify-center gap-2.5 rounded-xl bg-blue-600 px-7 sm:px-9 py-3.5 sm:py-4 text-sm sm:text-base font-semibold text-white shadow-lg shadow-blue-600/25 hover:bg-blue-700 hover:shadow-xl hover:shadow-blue-600/30 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 transition-all cursor-pointer"
            >
              <span>Get Started</span>
              <svg
                aria-hidden="true"
                className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 12h14" />
                <path d="m12 5 7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>
      </main>

      {/* Clean Footer */}
      <footer className="relative z-10 border-t border-slate-200/80 bg-slate-50/70">
        <div className="mx-auto max-w-6xl xl:max-w-7xl px-3.5 xs:px-4 sm:px-6 lg:px-8 py-7 sm:py-10">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-slate-600">
              {SITE_CONFIG.contactEmail ? (
                <>
                  <span className="font-semibold text-slate-900">
                    Contact Us:
                  </span>
                  <a
                    href={`mailto:${SITE_CONFIG.contactEmail}`}
                    className="inline-flex items-center gap-1.5 hover:text-blue-600 transition-colors"
                  >
                    <span>{SITE_CONFIG.contactEmail}</span>
                  </a>
                </>
              ) : null}
              {SITE_CONFIG.contactPhone ? (
                <a
                  href={`tel:${SITE_CONFIG.contactPhone.replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-1.5 hover:text-blue-600 transition-colors"
                >
                  <span>{SITE_CONFIG.contactPhone}</span>
                </a>
              ) : null}
            </div>

            <nav
              aria-label="Footer Navigation"
              className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-slate-600"
            >
              <button
                type="button"
                onClick={() => setActiveDialog('about')}
                className="py-0.5 hover:text-blue-600 transition-colors cursor-pointer"
              >
                About Us
              </button>
              <button
                type="button"
                onClick={() => setActiveDialog('privacy')}
                className="py-0.5 hover:text-blue-600 transition-colors cursor-pointer"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => setActiveDialog('terms')}
                className="py-0.5 hover:text-blue-600 transition-colors cursor-pointer"
              >
                Terms &amp; Conditions
              </button>
              <button
                type="button"
                onClick={() => setActiveDialog('faq')}
                className="py-0.5 hover:text-blue-600 transition-colors cursor-pointer"
              >
                Help &amp; Support
              </button>
            </nav>
          </div>

          <div className="mt-6 sm:mt-8 border-t border-slate-200/70 pt-5 sm:pt-6 text-center sm:text-left text-xs text-slate-500">
            © {SITE_CONFIG.copyrightYear} {SITE_CONFIG.brandName}. All rights
            reserved.
          </div>
        </div>
      </footer>

      {/* Role Selection Modal (Consumer / Worker) */}
      {activeDialog === 'role-select' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs px-4 py-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="role-select-title"
          onClick={closeDialog}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="role-select-title"
                  className="font-display text-xl font-bold text-slate-900"
                >
                  Choose how you want to join
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Select your role to continue to registration.
                </p>
              </div>
              <button
                type="button"
                onClick={closeDialog}
                aria-label="Close"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="mt-5 grid gap-3">
              <button
                type="button"
                onClick={() => openAuthPage('register', 'consumer')}
                className="group w-full rounded-xl border border-slate-200 bg-white p-4 text-left transition-all cursor-pointer flex items-center justify-between gap-3.5 hover:border-blue-600 hover:bg-blue-50/50 hover:ring-2 hover:ring-blue-600/15"
              >
                <div className="flex items-start gap-3.5">
                  <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
                    <svg
                      className="h-5 w-5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                  </span>
                  <div>
                    <div className="font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                      Join as a Consumer
                    </div>
                    <p className="mt-0.5 text-sm text-slate-600">
                      Find and book available local workers in your city for
                      everyday needs.
                    </p>
                  </div>
                </div>
                <span
                  aria-hidden="true"
                  className="text-slate-400 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all"
                >
                  →
                </span>
              </button>

              <button
                type="button"
                onClick={() => openAuthPage('register', 'worker')}
                className="group w-full rounded-xl border border-slate-200 bg-white p-4 text-left transition-all cursor-pointer flex items-center justify-between gap-3.5 hover:border-blue-600 hover:bg-blue-50/50 hover:ring-2 hover:ring-blue-600/15"
              >
                <div className="flex items-start gap-3.5">
                  <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
                    <svg
                      className="h-5 w-5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
                    </svg>
                  </span>
                  <div>
                    <div className="font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                      Join as a Worker
                    </div>
                    <p className="mt-0.5 text-sm text-slate-600">
                      Offer your everyday services in your city and manage your
                      availability.
                    </p>
                  </div>
                </div>
                <span
                  aria-hidden="true"
                  className="text-slate-400 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all"
                >
                  →
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer Info Modal */}
      {renderInfoDialog()}
    </div>
  );
}
