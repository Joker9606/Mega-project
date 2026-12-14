import { doCitiesMatch, getCityMatchScore } from '../data/indianCities';
import { stripHindiLabel, type CategoryId } from '../data/servicesData';
import type { AuthenticatedRole, UserRole } from './authValidation';

export interface SavedAddress {
  id: string;
  label: string;
  addressLine: string;
  city: string;
  isDefault: boolean;
}

export type WorkerAvatarTone =
  | 'blue'
  | 'emerald'
  | 'indigo'
  | 'amber'
  | 'rose'
  | 'teal';

export type WorkerContactPreference =
  | 'Phone Call'
  | 'WhatsApp'
  | 'In-App Updates';

export type WorkerApprovalStatus = 'Pending' | 'Approved' | 'Rejected';

export interface BlockedDateEntry {
  date: string; // YYYY-MM-DD
  reason?: string;
  blockedAt?: string;
}

export const DEFAULT_AVAILABLE_SLOT_IDS = [
  'slot-1',
  'slot-2',
  'slot-3',
  'slot-4',
  'slot-5',
] as const;

export interface StoredAccount {
  id: string;
  firebaseUid?: string;
  role: UserRole;
  name: string;
  phone: string;
  email: string;
  city: string;
  address?: string;
  savedAddresses?: SavedAddress[];
  serviceCategoryIds?: CategoryId[];
  serviceDetails?: string;
  aadhaarLast4?: string;
  password: string;
  isAvailable?: boolean;
  // Admin moderation & verification fields
  isBlocked?: boolean;
  blockedReason?: string;
  blockedAt?: string;
  workerApprovalStatus?: WorkerApprovalStatus;
  workerApprovalNote?: string;
  isVerifiedByAdmin?: boolean;
  // Worker Profile extended fields
  bio?: string;
  skills?: string[];
  experienceYears?: number;
  languages?: string[];
  serviceAreas?: string[];
  workingDays?: string[];
  workingHours?: string;
  availableSlotIds?: string[];
  blockedDates?: BlockedDateEntry[];
  startingRate?: number;
  alternatePhone?: string;
  whatsappAvailable?: boolean;
  preferredContactMethod?: WorkerContactPreference;
  toolsAvailable?: boolean;
  emergencyAvailable?: boolean;
  avatarTone?: WorkerAvatarTone;
  createdAt: string;
  updatedAt?: string;
}

export interface WorkerProfile {
  id: string;
  name: string;
  city: string;
  serviceCategoryIds: CategoryId[];
  serviceDetails: string;
  isAvailable: boolean;
  isBlocked: boolean;
  workerApprovalStatus: WorkerApprovalStatus;
  workerApprovalNote?: string;
  isVerifiedByAdmin: boolean;
  phone: string;
  email: string;
  alternatePhone?: string;
  whatsappAvailable: boolean;
  preferredContactMethod: WorkerContactPreference;
  bio: string;
  skills: string[];
  experienceYears?: number;
  languages: string[];
  serviceAreas: string[];
  workingDays: string[];
  workingHours: string;
  availableSlotIds: string[];
  blockedDates: BlockedDateEntry[];
  startingRate?: number;
  toolsAvailable: boolean;
  emergencyAvailable: boolean;
  isAadhaarVerified: boolean;
  joinedAt: string;
  avatarTone: WorkerAvatarTone;
}

export interface WorkerProfileDetailsUpdate {
  name?: string;
  city?: string;
  serviceCategoryIds?: CategoryId[];
  serviceDetails?: string;
  isAvailable?: boolean;
  bio?: string;
  skills?: string[];
  experienceYears?: number;
  languages?: string[];
  serviceAreas?: string[];
  workingDays?: string[];
  workingHours?: string;
  availableSlotIds?: string[];
  blockedDates?: BlockedDateEntry[];
  startingRate?: number;
  alternatePhone?: string;
  whatsappAvailable?: boolean;
  preferredContactMethod?: WorkerContactPreference;
  toolsAvailable?: boolean;
  emergencyAvailable?: boolean;
  avatarTone?: WorkerAvatarTone;
}

export type BookingStatus =
  | 'Requested'
  | 'Accepted'
  | 'In Progress'
  | 'Completed'
  | 'Cancelled'
  | 'Declined';

export type JobProgressStage =
  | 'Assigned'
  | 'On the Way'
  | 'Arrived at Location'
  | 'Work in Progress'
  | 'Quality Check & Cleanup'
  | 'Completed';

export const JOB_PROGRESS_STAGES: {
  id: JobProgressStage;
  label: string;
  description: string;
}[] = [
  {
    id: 'Assigned',
    label: 'Assigned',
    description: 'Confirmed and scheduled in your assigned jobs queue.',
  },
  {
    id: 'On the Way',
    label: 'On the Way',
    description: 'Heading toward the customer service address.',
  },
  {
    id: 'Arrived at Location',
    label: 'Arrived at Location',
    description: 'Reached the customer site and inspecting the work.',
  },
  {
    id: 'Work in Progress',
    label: 'Work in Progress',
    description: 'Actively carrying out the requested service.',
  },
  {
    id: 'Quality Check & Cleanup',
    label: 'Quality Check & Cleanup',
    description: 'Testing repair/work quality and cleaning up the area.',
  },
  {
    id: 'Completed',
    label: 'Completed',
    description: 'Service finished and signed off.',
  },
];

export interface BookingStatusUpdate {
  id: string;
  status: BookingStatus;
  stage?: JobProgressStage;
  note?: string;
  updatedAt: string;
  updatedBy: AuthenticatedRole;
}

export interface BookingScheduleSnapshot {
  date: string;
  formattedDate: string;
  timeSlot: string;
}

export type BookingPaymentStatus = 'Pending' | 'Paid' | 'Refunded';

export interface BookingRecord {
  id: string;
  serviceId: string;
  serviceTitle: string;
  categoryId: CategoryId;
  categoryName: string;
  city: string;
  date: string;
  formattedDate: string;
  timeSlot: string;
  location: string;
  specialInstructions: string;
  duration: string;
  customerId?: string;
  customerIdentifier: string;
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  workerId: string;
  workerName: string;
  status: BookingStatus;
  createdAt: string;
  acceptedAt?: string;
  startedAt?: string;
  jobStage?: JobProgressStage;
  statusUpdates?: BookingStatusUpdate[];
  rejectedAt?: string;
  rejectionReason?: string;
  workerResponseNote?: string;
  completedAt?: string;
  completionNote?: string;
  earningsAmount?: number;
  // Financial, coupon, and payment fields
  estimatedAmount?: number;
  couponCode?: string;
  discountAmount?: number;
  platformFeeAmount?: number;
  paymentStatus?: BookingPaymentStatus;
  paymentMethod?: string;
  paidAt?: string;
  refundedAt?: string;
  refundAmount?: number;
  refundReason?: string;
  adminNote?: string;
  cancelledAt?: string;
  cancelledBy?: AuthenticatedRole;
  cancellationReason?: string;
  rescheduledAt?: string;
  rescheduleCount?: number;
  previousSchedule?: BookingScheduleSnapshot;
}

export interface CustomerSummary {
  id: string;
  name: string;
  phone: string;
  email: string;
  city: string;
  identifier: string;
  joinedAt: string;
  isBlocked: boolean;
  blockedReason?: string;
}

export interface ReviewRecord {
  id: string;
  bookingId: string;
  workerId: string;
  workerName: string;
  serviceId: string;
  serviceTitle: string;
  categoryId: CategoryId;
  categoryName: string;
  city: string;
  customerIdentifier: string;
  customerName: string;
  rating: number;
  headline?: string;
  comment: string;
  tags?: string[];
  workerReply?: string;
  workerRepliedAt?: string;
  isHidden?: boolean;
  adminModerationNote?: string;
  createdAt: string;
  updatedAt?: string;
}

export type SupportTicketType = 'contact' | 'complaint' | 'report_worker';

export type SupportTicketStatus =
  | 'Open'
  | 'Under Review'
  | 'Resolved'
  | 'Closed';

export type SupportPriority = 'Normal' | 'Urgent' | 'Critical';

export type PreferredContactMethod = 'In-App Updates' | 'Email' | 'Phone Call';

export interface SupportFollowUpNote {
  id: string;
  authorName: string;
  authorRole: AuthenticatedRole;
  message: string;
  createdAt: string;
}

export interface SupportTicketRecord {
  id: string;
  type: SupportTicketType;
  status: SupportTicketStatus;
  priority: SupportPriority;
  userId: string;
  userRole: AuthenticatedRole;
  userName: string;
  userIdentifier: string;
  city: string;
  category: string;
  subject: string;
  description: string;
  preferredContactMethod?: PreferredContactMethod;
  contactEmail?: string;
  contactPhone?: string;
  bookingId?: string;
  bookingSummary?: string;
  desiredResolution?: string;
  reportedWorkerId?: string;
  reportedWorkerName?: string;
  reportedWorkerCity?: string;
  incidentDate?: string;
  evidenceSummary?: string;
  resolutionNote?: string;
  followUpNotes?: SupportFollowUpNote[];
  userLastReadAt?: string;
  adminStatusUpdatedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

const ACCOUNTS_KEY = 'snhn_accounts_v1';
const BOOKINGS_KEY = 'snhn_bookings_v1';
const REVIEWS_KEY = 'snhn_reviews_v1';
const SUPPORT_TICKETS_KEY = 'snhn_support_tickets_v1';
const USER_ID_SEQ_KEY = 'snhn_user_id_seq_v1';
const WORKER_ID_SEQ_KEY = 'snhn_worker_id_seq_v1';
const SNH_USER_ID_REGEX = /^SNH-([A-Z])(\d{5})$/;
const SNH_WORKER_ID_REGEX = /^SNHW-(\d{5,})$/;
const MAX_PER_SERIES = 99999;

export function formatUserIdFromSequence(seq: number): string {
  const safeSeq = Math.max(1, Math.floor(seq));
  const seriesIndex = Math.floor((safeSeq - 1) / MAX_PER_SERIES);
  const numberPart = ((safeSeq - 1) % MAX_PER_SERIES) + 1;
  const letter = String.fromCharCode(65 + (seriesIndex % 26));
  const padded = String(numberPart).padStart(5, '0');
  return `SNH-${letter}${padded}`;
}

export function formatWorkerIdFromSequence(seq: number): string {
  const safeSeq = Math.max(1, Math.floor(seq));
  return `SNHW-${String(safeSeq).padStart(5, '0')}`;
}

export function parseUserIdSequence(id: string): number | null {
  const match = SNH_USER_ID_REGEX.exec(id.trim());
  if (!match) return null;
  const seriesIndex = match[1].charCodeAt(0) - 65;
  const numberPart = Number(match[2]);
  if (numberPart < 1 || numberPart > MAX_PER_SERIES) return null;
  return seriesIndex * MAX_PER_SERIES + numberPart;
}

export function parseWorkerIdSequence(id: string): number | null {
  const match = SNH_WORKER_ID_REGEX.exec(id.trim());
  if (!match) return null;
  const numberPart = Number(match[1]);
  return numberPart >= 1 ? numberPart : null;
}

function isValidAccountId(acc: StoredAccount): boolean {
  return acc.role === 'worker'
    ? SNH_WORKER_ID_REGEX.test(acc.id)
    : SNH_USER_ID_REGEX.test(acc.id);
}

export function generateNextUserId(
  existingAccounts: StoredAccount[],
  role: UserRole = 'consumer'
): string {
  const usedIds = new Set(existingAccounts.map((acc) => acc.id));

  if (role === 'worker') {
    let maxSeq = existingAccounts.reduce((max, acc) => {
      const parsed = parseWorkerIdSequence(acc.id);
      return parsed && parsed > max ? parsed : max;
    }, 0);

    const storedSeq = readJson<number>(WORKER_ID_SEQ_KEY, 0);
    if (typeof storedSeq === 'number' && Number.isFinite(storedSeq)) {
      maxSeq = Math.max(maxSeq, storedSeq);
    }

    let nextSeq = maxSeq + 1;
    let candidate = formatWorkerIdFromSequence(nextSeq);
    while (usedIds.has(candidate)) {
      nextSeq += 1;
      candidate = formatWorkerIdFromSequence(nextSeq);
    }

    writeJson(WORKER_ID_SEQ_KEY, nextSeq);
    return candidate;
  }

  let maxSeq = existingAccounts.reduce((max, acc) => {
    const parsed = parseUserIdSequence(acc.id);
    return parsed && parsed > max ? parsed : max;
  }, 0);

  const storedSeq = readJson<number>(USER_ID_SEQ_KEY, 0);
  if (typeof storedSeq === 'number' && Number.isFinite(storedSeq)) {
    maxSeq = Math.max(maxSeq, storedSeq);
  }

  let nextSeq = maxSeq + 1;
  let candidate = formatUserIdFromSequence(nextSeq);
  while (usedIds.has(candidate)) {
    nextSeq += 1;
    candidate = formatUserIdFromSequence(nextSeq);
  }

  writeJson(USER_ID_SEQ_KEY, nextSeq);
  return candidate;
}

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}

export function loadAccounts(): StoredAccount[] {
  const accounts = readJson<StoredAccount[]>(ACCOUNTS_KEY, []);
  const needsMigration = accounts.some((acc) => !isValidAccountId(acc));
  if (!needsMigration) {
    return accounts;
  }

  const idMap = new Map<string, string>();
  const migrated: StoredAccount[] = [];
  for (const acc of accounts) {
    if (isValidAccountId(acc)) {
      migrated.push(acc);
      continue;
    }
    const nextId = generateNextUserId(migrated, acc.role);
    idMap.set(acc.id, nextId);
    migrated.push({ ...acc, id: nextId });
  }

  saveAccounts(migrated);

  if (idMap.size > 0) {
    const bookings = readJson<BookingRecord[]>(BOOKINGS_KEY, []);
    if (bookings.length > 0) {
      writeJson(
        BOOKINGS_KEY,
        bookings.map((bk) => ({
          ...bk,
          workerId: idMap.get(bk.workerId) ?? bk.workerId,
        }))
      );
    }

    const reviews = readJson<ReviewRecord[]>(REVIEWS_KEY, []);
    if (reviews.length > 0) {
      writeJson(
        REVIEWS_KEY,
        reviews.map((rev) => ({
          ...rev,
          workerId: idMap.get(rev.workerId) ?? rev.workerId,
        }))
      );
    }

    const tickets = readJson<SupportTicketRecord[]>(SUPPORT_TICKETS_KEY, []);
    if (tickets.length > 0) {
      writeJson(
        SUPPORT_TICKETS_KEY,
        tickets.map((t) => ({
          ...t,
          userId: idMap.get(t.userId) ?? t.userId,
          reportedWorkerId: t.reportedWorkerId
            ? idMap.get(t.reportedWorkerId) ?? t.reportedWorkerId
            : t.reportedWorkerId,
        }))
      );
    }
  }

  return migrated;
}

export function saveAccounts(accounts: StoredAccount[]): void {
  writeJson(ACCOUNTS_KEY, accounts);
}

export function normalizeBookings(bookings: BookingRecord[]): BookingRecord[] {
  return bookings.map((bk) => ({
    ...bk,
    serviceTitle: stripHindiLabel(bk.serviceTitle),
    categoryName: stripHindiLabel(bk.categoryName),
  }));
}

export function loadBookings(): BookingRecord[] {
  return normalizeBookings(readJson<BookingRecord[]>(BOOKINGS_KEY, []));
}

export function saveBookings(bookings: BookingRecord[]): void {
  writeJson(BOOKINGS_KEY, bookings);
}

export function normalizeReviews(reviews: ReviewRecord[]): ReviewRecord[] {
  return reviews.map((rev) => ({
    ...rev,
    serviceTitle: stripHindiLabel(rev.serviceTitle),
    categoryName: stripHindiLabel(rev.categoryName),
  }));
}

export function loadReviews(): ReviewRecord[] {
  return normalizeReviews(readJson<ReviewRecord[]>(REVIEWS_KEY, []));
}

export function saveReviews(reviews: ReviewRecord[]): void {
  writeJson(REVIEWS_KEY, reviews);
}

export function loadSupportTickets(): SupportTicketRecord[] {
  return readJson<SupportTicketRecord[]>(SUPPORT_TICKETS_KEY, []);
}

export function saveSupportTickets(tickets: SupportTicketRecord[]): void {
  writeJson(SUPPORT_TICKETS_KEY, tickets);
}

export function normalizeAvailableSlotIds(slotIds?: string[]): string[] {
  if (!slotIds || slotIds.length === 0) {
    return [...DEFAULT_AVAILABLE_SLOT_IDS];
  }
  const validSet = new Set<string>(DEFAULT_AVAILABLE_SLOT_IDS);
  const filtered = DEFAULT_AVAILABLE_SLOT_IDS.filter(
    (id) => validSet.has(id) && slotIds.includes(id)
  );
  return filtered.length > 0 ? filtered : [...DEFAULT_AVAILABLE_SLOT_IDS];
}

export function normalizeBlockedDates(
  entries?: BlockedDateEntry[]
): BlockedDateEntry[] {
  if (!entries || entries.length === 0) return [];
  const byDate = new Map<string, BlockedDateEntry>();
  for (const entry of entries) {
    const cleanDate = entry.date?.trim();
    if (!cleanDate || !/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) continue;
    const cleanReason = entry.reason?.trim();
    byDate.set(cleanDate, {
      date: cleanDate,
      ...(cleanReason ? { reason: cleanReason } : {}),
      ...(entry.blockedAt ? { blockedAt: entry.blockedAt } : {}),
    });
  }
  return Array.from(byDate.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );
}

export function toWorkerProfiles(accounts: StoredAccount[]): WorkerProfile[] {
  return accounts
    .filter((acc) => acc.role === 'worker')
    .map((acc) => ({
      id: acc.id,
      name: acc.name,
      city: acc.city,
      serviceCategoryIds: (acc.serviceCategoryIds ?? []).slice(0, 1),
      serviceDetails: acc.serviceDetails ?? '',
      isAvailable: acc.isAvailable ?? true,
      isBlocked: Boolean(acc.isBlocked),
      workerApprovalStatus: acc.workerApprovalStatus ?? 'Approved',
      workerApprovalNote: acc.workerApprovalNote,
      isVerifiedByAdmin: Boolean(acc.isVerifiedByAdmin),
      phone: acc.phone,
      email: acc.email,
      alternatePhone: acc.alternatePhone,
      whatsappAvailable: acc.whatsappAvailable ?? false,
      preferredContactMethod: acc.preferredContactMethod ?? 'Phone Call',
      bio: acc.bio ?? '',
      skills: acc.skills ?? [],
      experienceYears: acc.experienceYears,
      languages: acc.languages ?? [],
      serviceAreas: acc.serviceAreas ?? [],
      workingDays: acc.workingDays ?? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      workingHours: acc.workingHours ?? '8:00 AM – 8:00 PM',
      availableSlotIds: normalizeAvailableSlotIds(acc.availableSlotIds),
      blockedDates: normalizeBlockedDates(acc.blockedDates),
      startingRate: acc.startingRate,
      toolsAvailable: acc.toolsAvailable ?? false,
      emergencyAvailable: acc.emergencyAvailable ?? false,
      isAadhaarVerified: Boolean(acc.aadhaarLast4),
      joinedAt: acc.createdAt,
      avatarTone: acc.avatarTone ?? 'blue',
    }));
}

export interface WorkerProfileCompleteness {
  percent: number;
  completedItems: string[];
  missingItems: string[];
}

export function getWorkerProfileCompleteness(
  source: Pick<
    StoredAccount,
    | 'name'
    | 'city'
    | 'phone'
    | 'email'
    | 'serviceCategoryIds'
    | 'bio'
    | 'skills'
    | 'experienceYears'
    | 'languages'
    | 'serviceAreas'
  >
): WorkerProfileCompleteness {
  const checks: { label: string; done: boolean }[] = [
    {
      label: 'Name & City',
      done: Boolean(source.name?.trim() && source.city?.trim()),
    },
    {
      label: 'Job Category',
      done: (source.serviceCategoryIds?.length ?? 0) > 0,
    },
    {
      label: 'Contact Details',
      done: Boolean(source.phone?.trim() && source.email?.trim()),
    },
    {
      label: 'Profile Bio',
      done: Boolean(source.bio && source.bio.trim().length >= 15),
    },
    {
      label: 'Skills List',
      done: (source.skills?.length ?? 0) >= 2,
    },
    {
      label: 'Experience Years',
      done:
        typeof source.experienceYears === 'number' &&
        source.experienceYears >= 0,
    },
    {
      label: 'Languages Spoken',
      done: (source.languages?.length ?? 0) >= 1,
    },
    {
      label: 'Service Areas',
      done: (source.serviceAreas?.length ?? 0) >= 1,
    },
  ];

  const completedItems = checks.filter((c) => c.done).map((c) => c.label);
  const missingItems = checks.filter((c) => !c.done).map((c) => c.label);
  const percent = Math.round((completedItems.length / checks.length) * 100);

  return { percent, completedItems, missingItems };
}

export function isWorkerPubliclyVisible(
  worker: Pick<WorkerProfile, 'isBlocked' | 'workerApprovalStatus'>,
  requireWorkerApproval = false
): boolean {
  if (worker.isBlocked) return false;
  if (worker.workerApprovalStatus === 'Rejected') return false;
  if (requireWorkerApproval && worker.workerApprovalStatus !== 'Approved') {
    return false;
  }
  return true;
}

export function getAvailableWorkersForService(
  workers: WorkerProfile[],
  city: string,
  categoryId: CategoryId,
  requireWorkerApproval = false
): WorkerProfile[] {
  return workers
    .filter(
      (worker) =>
        worker.isAvailable &&
        isWorkerPubliclyVisible(worker, requireWorkerApproval) &&
        doCitiesMatch(worker.city, city) &&
        worker.serviceCategoryIds.includes(categoryId)
    )
    .sort(
      (a, b) =>
        getCityMatchScore(b.city, city) - getCityMatchScore(a.city, city)
    );
}

/**
 * Ensures at most one default address exists and promotes the first address
 * if none is marked as default.
 */
export function normalizeSavedAddresses(
  addresses: SavedAddress[]
): SavedAddress[] {
  if (addresses.length === 0) return [];
  const hasDefault = addresses.some((addr) => addr.isDefault);
  let assignedDefault = false;

  return addresses.map((addr, index) => {
    if (hasDefault) {
      if (addr.isDefault && !assignedDefault) {
        assignedDefault = true;
        return { ...addr, isDefault: true };
      }
      return { ...addr, isDefault: false };
    }
    return { ...addr, isDefault: index === 0 };
  });
}

export function getAccountSavedAddresses(
  account: StoredAccount | null | undefined
): SavedAddress[] {
  if (!account) return [];
  if (account.savedAddresses && account.savedAddresses.length > 0) {
    return normalizeSavedAddresses(account.savedAddresses);
  }
  if (account.address?.trim()) {
    return [
      {
        id: `ADDR-PRIMARY-${account.id}`,
        label: 'Home',
        addressLine: account.address.trim(),
        city: account.city,
        isDefault: true,
      },
    ];
  }
  return [];
}

export function getDefaultSavedAddress(
  account: StoredAccount | null | undefined
): SavedAddress | null {
  const list = getAccountSavedAddresses(account);
  return list.find((addr) => addr.isDefault) ?? list[0] ?? null;
}

export function toCustomerSummaries(
  accounts: StoredAccount[]
): CustomerSummary[] {
  return accounts
    .filter((acc) => acc.role === 'consumer')
    .map((acc) => ({
      id: acc.id,
      name: acc.name,
      phone: acc.phone,
      email: acc.email,
      city: acc.city,
      identifier: acc.email || acc.phone,
      joinedAt: acc.createdAt,
      isBlocked: Boolean(acc.isBlocked),
      blockedReason: acc.blockedReason,
    }));
}

export function findCustomerForBooking(
  booking: BookingRecord,
  customers: CustomerSummary[]
): CustomerSummary | null {
  if (booking.customerId) {
    const byId = customers.find((c) => c.id === booking.customerId);
    if (byId) return byId;
  }

  const normalizedIdentifier = booking.customerIdentifier.trim().toLowerCase();
  if (normalizedIdentifier) {
    const byIdentifier = customers.find(
      (c) =>
        c.identifier.trim().toLowerCase() === normalizedIdentifier ||
        c.email.trim().toLowerCase() === normalizedIdentifier ||
        c.phone.trim().toLowerCase() === normalizedIdentifier
    );
    if (byIdentifier) return byIdentifier;
  }

  return null;
}

