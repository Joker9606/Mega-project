import type {
  BlockedDateEntry,
  BookingRecord,
  WorkerProfile,
} from './networkStore';

export interface TimeSlotOption {
  id: string;
  label: string;
  period: string;
}

export const TIME_SLOT_OPTIONS: TimeSlotOption[] = [
  { id: 'slot-1', label: '09:00 AM – 11:00 AM', period: 'Morning' },
  { id: 'slot-2', label: '11:00 AM – 01:00 PM', period: 'Late Morning' },
  { id: 'slot-3', label: '02:00 PM – 04:00 PM', period: 'Afternoon' },
  { id: 'slot-4', label: '04:00 PM – 06:00 PM', period: 'Evening' },
  { id: 'slot-5', label: '06:00 PM – 08:00 PM', period: 'Late Evening' },
];

export const CANCELLATION_WINDOW_MINUTES = 30;
const CANCELLATION_WINDOW_MS = CANCELLATION_WINDOW_MINUTES * 60 * 1000;

export type BookingBucket = 'upcoming' | 'active' | 'completed' | 'cancelled';

export interface BookingTimingInfo {
  start: Date | null;
  end: Date | null;
  cutoffTime: Date | null;
  msUntilStart: number | null;
  hoursUntilStart: number | null;
  canModifyBeforeCutoff: boolean;
  isWithinSlotWindow: boolean;
  isSlotEnded: boolean;
  lockReason: string | null;
  countdownLabel: string;
}

export function toLocalDateInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatReadableDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  if (!year || !month || !day) return isoDate;
  const localDate = new Date(year, month - 1, day);
  return localDate.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTimeLabel(date: Date): string {
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getQuickDates(
  baseDate: Date = new Date()
): { iso: string; title: string; subtitle: string }[] {
  const base = new Date(baseDate);
  base.setHours(0, 0, 0, 0);

  return [0, 1, 2, 3].map((offset) => {
    const d = new Date(base);
    d.setDate(base.getDate() + offset);
    const iso = toLocalDateInputValue(d);
    const title =
      offset === 0
        ? 'Today'
        : offset === 1
          ? 'Tomorrow'
          : d.toLocaleDateString('en-IN', { weekday: 'short' });
    const subtitle = d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
    });
    return { iso, title, subtitle };
  });
}

function parseTimePart(
  isoDate: string,
  timePart: string
): Date | null {
  const [year, month, day] = isoDate.split('-').map(Number);
  if (!year || !month || !day) return null;

  const match = timePart.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return null;

  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridiem = match[3].toUpperCase();

  if (meridiem === 'PM' && hours !== 12) {
    hours += 12;
  } else if (meridiem === 'AM' && hours === 12) {
    hours = 0;
  }

  return new Date(year, month - 1, day, hours, minutes, 0, 0);
}

/**
 * Parses a YYYY-MM-DD date and a slot string like "09:00 AM – 11:00 AM"
 * into local start and end Date objects.
 */
export function parseBookingSlotRange(
  isoDate: string,
  timeSlot: string
): { start: Date; end: Date } | null {
  const parts = timeSlot.split(/[–-]/);
  if (parts.length !== 2) return null;

  const start = parseTimePart(isoDate, parts[0]);
  const end = parseTimePart(isoDate, parts[1]);
  if (!start || !end) return null;

  return { start, end };
}

function formatDurationRemaining(ms: number): string {
  if (ms <= 0) return 'Starting now';
  const totalMinutes = Math.floor(ms / (1000 * 60));
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) {
    return hours > 0 ? `Starts in ${days}d ${hours}h` : `Starts in ${days}d`;
  }
  if (hours > 0) {
    return minutes > 0 ? `Starts in ${hours}h ${minutes}m` : `Starts in ${hours}h`;
  }
  return `Starts in ${Math.max(1, minutes)}m`;
}

export function getBookingTimingInfo(
  booking: BookingRecord,
  now: Date = new Date()
): BookingTimingInfo {
  const range = parseBookingSlotRange(booking.date, booking.timeSlot);
  if (!range) {
    const isModifiableStatus =
      booking.status === 'Requested' || booking.status === 'Accepted';
    return {
      start: null,
      end: null,
      cutoffTime: null,
      msUntilStart: null,
      hoursUntilStart: null,
      canModifyBeforeCutoff: false,
      isWithinSlotWindow: false,
      isSlotEnded: false,
      lockReason: isModifiableStatus
        ? 'Unable to verify scheduled slot window.'
        : null,
      countdownLabel: booking.formattedDate,
    };
  }

  const { start, end } = range;
  const nowMs = now.getTime();
  const startMs = start.getTime();
  const endMs = end.getTime();
  const msUntilStart = startMs - nowMs;
  const hoursUntilStart = msUntilStart / (1000 * 60 * 60);
  const cutoffTime = new Date(startMs - CANCELLATION_WINDOW_MS);

  const isWithinSlotWindow = nowMs >= startMs && nowMs <= endMs;
  const isSlotEnded = nowMs > endMs;
  const isModifiableStatus =
    booking.status === 'Requested' || booking.status === 'Accepted';
  const canModifyBeforeCutoff =
    isModifiableStatus && msUntilStart >= CANCELLATION_WINDOW_MS;

  let lockReason: string | null = null;
  if (isModifiableStatus && !canModifyBeforeCutoff) {
    if (msUntilStart <= 0) {
      lockReason =
        'Scheduled start time has already started or passed. Cancellation and rescheduling are closed.';
    } else {
      lockReason = `Less than ${CANCELLATION_WINDOW_MINUTES} minutes remain before the scheduled start time. Cancellation and rescheduling are only allowed at least ${CANCELLATION_WINDOW_MINUTES} minutes in advance.`;
    }
  }

  let countdownLabel: string;
  if (booking.status === 'In Progress') {
    countdownLabel = 'Service in progress';
  } else if (booking.status === 'Completed') {
    countdownLabel = 'Completed';
  } else if (booking.status === 'Cancelled') {
    countdownLabel = 'Cancelled';
  } else if (booking.status === 'Declined') {
    countdownLabel = 'Declined by worker';
  } else if (isWithinSlotWindow) {
    countdownLabel = 'In scheduled slot now';
  } else if (isSlotEnded) {
    countdownLabel = 'Scheduled time passed';
  } else {
    countdownLabel = formatDurationRemaining(msUntilStart);
  }

  return {
    start,
    end,
    cutoffTime,
    msUntilStart,
    hoursUntilStart,
    canModifyBeforeCutoff,
    isWithinSlotWindow,
    isSlotEnded,
    lockReason,
    countdownLabel,
  };
}

export function getBookingBucket(
  booking: BookingRecord,
  now: Date = new Date()
): BookingBucket {
  if (booking.status === 'Completed') {
    return 'completed';
  }
  if (booking.status === 'Cancelled' || booking.status === 'Declined') {
    return 'cancelled';
  }
  if (booking.status === 'In Progress') {
    return 'active';
  }
  const timing = getBookingTimingInfo(booking, now);
  if (booking.status === 'Accepted' && timing.isWithinSlotWindow) {
    return 'active';
  }
  return 'upcoming';
}

/**
 * Returns true if the booking slot's start time has already started or passed.
 */
export function isBookingSlotInPast(
  isoDate: string,
  timeSlot: string,
  now: Date = new Date()
): boolean {
  const range = parseBookingSlotRange(isoDate, timeSlot);
  if (!range) return false;
  return range.start.getTime() <= now.getTime();
}

export function evaluateRescheduleTargetSlot(
  isoDate: string,
  timeSlot: string,
  now: Date = new Date()
): { valid: boolean; withinCutoffWindow: boolean; reason?: string } {
  const range = parseBookingSlotRange(isoDate, timeSlot);
  if (!range) {
    return {
      valid: false,
      withinCutoffWindow: false,
      reason: 'Please choose a valid date and time slot.',
    };
  }

  const msUntilStart = range.start.getTime() - now.getTime();
  if (msUntilStart <= 0) {
    return {
      valid: false,
      withinCutoffWindow: false,
      reason: 'Selected slot has already started or passed. Choose a future slot.',
    };
  }

  return {
    valid: true,
    withinCutoffWindow: msUntilStart < CANCELLATION_WINDOW_MS,
  };
}

const SHORT_WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export const WORKING_HOUR_TIME_OPTIONS: string[] = [
  '5:00 AM',
  '6:00 AM',
  '7:00 AM',
  '8:00 AM',
  '9:00 AM',
  '10:00 AM',
  '11:00 AM',
  '12:00 PM',
  '1:00 PM',
  '2:00 PM',
  '3:00 PM',
  '4:00 PM',
  '5:00 PM',
  '6:00 PM',
  '7:00 PM',
  '8:00 PM',
  '9:00 PM',
  '10:00 PM',
  '11:00 PM',
];

export function parseLocalIsoDate(isoDate: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(year, month - 1, day);
  if (
    d.getFullYear() !== year ||
    d.getMonth() !== month - 1 ||
    d.getDate() !== day
  ) {
    return null;
  }
  return d;
}

export function addDaysToIsoDate(isoDate: string, deltaDays: number): string {
  const parsed = parseLocalIsoDate(isoDate);
  if (!parsed) return isoDate;
  parsed.setDate(parsed.getDate() + deltaDays);
  return toLocalDateInputValue(parsed);
}

export function getShortWeekdayFromIso(isoDate: string): string | null {
  const parsed = parseLocalIsoDate(isoDate);
  if (!parsed) return null;
  return SHORT_WEEKDAY_NAMES[parsed.getDay()];
}

export interface WeekDayMeta {
  iso: string;
  weekday: string;
  dayNumber: string;
  monthShort: string;
  shortLabel: string;
  fullLabel: string;
}

export function getWeekDatesFromIso(anchorIsoDate: string): WeekDayMeta[] {
  const anchor = parseLocalIsoDate(anchorIsoDate) ?? new Date();
  anchor.setHours(0, 0, 0, 0);
  // Monday as start of week (0 = Sun -> offset -6, 1 = Mon -> 0, ...)
  const dayOfWeek = anchor.getDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(anchor);
  monday.setDate(anchor.getDate() + mondayOffset);

  return Array.from({ length: 7 }, (_, index) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + index);
    const iso = toLocalDateInputValue(d);
    const weekday = SHORT_WEEKDAY_NAMES[d.getDay()];
    const dayNumber = String(d.getDate());
    const monthShort = d.toLocaleDateString('en-IN', { month: 'short' });
    return {
      iso,
      weekday,
      dayNumber,
      monthShort,
      shortLabel: `${dayNumber} ${monthShort}`,
      fullLabel: formatReadableDate(iso),
    };
  });
}

export function expandIsoDateRange(
  startIso: string,
  endIso: string,
  maxDays = 90
): string[] {
  const start = parseLocalIsoDate(startIso);
  const end = parseLocalIsoDate(endIso);
  if (!start || !end) return [];
  if (end.getTime() < start.getTime()) return [];

  const dates: string[] = [];
  const cursor = new Date(start);
  while (cursor.getTime() <= end.getTime() && dates.length < maxDays) {
    dates.push(toLocalDateInputValue(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

export interface WorkerDateAvailability {
  available: boolean;
  isBlocked: boolean;
  isWorkingDay: boolean;
  weekday: string | null;
  blockedEntry?: BlockedDateEntry;
  reason?: string;
}

export function getWorkerDateAvailability(
  worker: Pick<WorkerProfile, 'isAvailable' | 'workingDays' | 'blockedDates'>,
  isoDate: string
): WorkerDateAvailability {
  const weekday = getShortWeekdayFromIso(isoDate);
  const blockedEntry = (worker.blockedDates ?? []).find(
    (entry) => entry.date === isoDate
  );
  const isBlocked = Boolean(blockedEntry);
  const isWorkingDay = weekday ? worker.workingDays.includes(weekday) : true;

  if (!worker.isAvailable) {
    return {
      available: false,
      isBlocked,
      isWorkingDay,
      weekday,
      blockedEntry,
      reason: 'Worker is currently marked unavailable for new bookings.',
    };
  }

  if (isBlocked) {
    return {
      available: false,
      isBlocked: true,
      isWorkingDay,
      weekday,
      blockedEntry,
      reason: blockedEntry?.reason
        ? `Unavailable on ${formatReadableDate(isoDate)} (${blockedEntry.reason}).`
        : `Worker has blocked ${formatReadableDate(isoDate)} as unavailable.`,
    };
  }

  if (!isWorkingDay) {
    return {
      available: false,
      isBlocked: false,
      isWorkingDay: false,
      weekday,
      reason: `${weekday ?? 'This day'} is outside the worker's regular working days (${worker.workingDays.join(', ')}).`,
    };
  }

  return {
    available: true,
    isBlocked: false,
    isWorkingDay: true,
    weekday,
  };
}

export function getSlotByIdOrLabel(value: string): TimeSlotOption | undefined {
  return TIME_SLOT_OPTIONS.find(
    (slot) => slot.id === value || slot.label === value
  );
}

export function isSlotEnabledForWorker(
  worker: Pick<WorkerProfile, 'availableSlotIds'>,
  slotIdOrLabel: string
): boolean {
  const enabled = worker.availableSlotIds;
  if (!enabled || enabled.length === 0) return true;
  const matched = getSlotByIdOrLabel(slotIdOrLabel);
  if (!matched) return true;
  return enabled.includes(matched.id);
}

export function getActiveBookingsForWorkerDateSlot(
  bookings: BookingRecord[],
  workerId: string,
  isoDate: string,
  timeSlotLabel: string
): BookingRecord[] {
  return bookings.filter(
    (bk) =>
      bk.workerId === workerId &&
      bk.date === isoDate &&
      bk.timeSlot === timeSlotLabel &&
      (bk.status === 'Accepted' || bk.status === 'In Progress')
  );
}

export function parseWorkingHoursWindow(
  workingHours: string
): { start: string; end: string } | null {
  const parts = workingHours.split(/[–-]/);
  if (parts.length !== 2) return null;
  const start = parts[0].trim();
  const end = parts[1].trim();
  if (
    WORKING_HOUR_TIME_OPTIONS.includes(start) &&
    WORKING_HOUR_TIME_OPTIONS.includes(end)
  ) {
    return { start, end };
  }
  return null;
}

export function formatWorkingHoursWindow(start: string, end: string): string {
  return `${start.trim()} – ${end.trim()}`;
}

