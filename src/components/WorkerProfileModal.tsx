import { useMemo } from 'react';
import { SERVICE_CATEGORIES, type CategoryId } from '../data/servicesData';
import {
  TIME_SLOT_OPTIONS,
  formatReadableDate,
  toLocalDateInputValue,
} from '../utils/bookingSchedule';
import type {
  BookingRecord,
  ReviewRecord,
  WorkerAvatarTone,
  WorkerProfile,
} from '../utils/networkStore';
import { getWorkerRatingSummary } from '../utils/reviews';
import { FeedbackCard } from './FeedbackCard';
import { StarRatingDisplay } from './StarRating';

export const AVATAR_TONE_CLASSES: Record<WorkerAvatarTone, string> = {
  blue: 'from-blue-600 to-indigo-600 shadow-blue-600/20',
  emerald: 'from-emerald-600 to-teal-700 shadow-emerald-600/20',
  indigo: 'from-indigo-600 to-violet-700 shadow-indigo-600/20',
  amber: 'from-amber-500 to-orange-600 shadow-amber-500/20',
  rose: 'from-rose-600 to-pink-700 shadow-rose-600/20',
  teal: 'from-teal-600 to-cyan-700 shadow-teal-600/20',
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'W';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatJoinedDate(iso: string): string {
  if (!iso) return 'Registered Worker';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Registered Worker';
  return parsed.toLocaleDateString('en-IN', {
    month: 'short',
    year: 'numeric',
  });
}

interface WorkerProfileModalProps {
  worker: WorkerProfile;
  bookings?: BookingRecord[];
  reviews?: ReviewRecord[];
  isPreview?: boolean;
  primaryActionLabel?: string;
  onPrimaryAction?: (worker: WorkerProfile) => void;
  onReportWorker?: (worker: WorkerProfile) => void;
  onClose: () => void;
}

export function WorkerProfileModal({
  worker,
  bookings = [],
  reviews = [],
  isPreview = false,
  primaryActionLabel,
  onPrimaryAction,
  onReportWorker,
  onClose,
}: WorkerProfileModalProps) {
  const categoryMap = useMemo(
    () =>
      Object.fromEntries(SERVICE_CATEGORIES.map((c) => [c.id, c])) as Record<
        CategoryId,
        (typeof SERVICE_CATEGORIES)[number]
      >,
    []
  );

  const workerReviews = useMemo(
    () =>
      reviews
        .filter((rev) => rev.workerId === worker.id)
        .sort(
          (a, b) =>
            new Date(b.updatedAt ?? b.createdAt).getTime() -
            new Date(a.updatedAt ?? a.createdAt).getTime()
        ),
    [reviews, worker.id]
  );

  const ratingSummary = useMemo(
    () => getWorkerRatingSummary(reviews, worker.id),
    [reviews, worker.id]
  );

  const completedJobsCount = useMemo(
    () =>
      bookings.filter(
        (bk) => bk.workerId === worker.id && bk.status === 'Completed'
      ).length,
    [bookings, worker.id]
  );

  const primaryCategory = worker.serviceCategoryIds[0]
    ? categoryMap[worker.serviceCategoryIds[0]]
    : undefined;

  const avatarGradient =
    AVATAR_TONE_CLASSES[worker.avatarTone] ?? AVATAR_TONE_CLASSES.blue;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs px-3.5 sm:px-4 py-4 sm:py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="worker-profile-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-2xl border border-slate-200 bg-white shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-4 sm:px-6 py-3.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] sm:text-xs font-semibold text-blue-700">
              {isPreview ? 'Public Profile Preview' : 'Worker Profile'}
            </span>
            <span className="font-mono text-xs text-slate-500 truncate">
              {worker.id}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close worker profile"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-slate-50/50">
          {/* 1. Name & Profile Hero */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="flex items-start gap-3.5 sm:gap-4 min-w-0">
                <div
                  className={`relative inline-flex h-14 w-14 sm:h-16 sm:w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${avatarGradient} font-display text-lg sm:text-xl font-extrabold text-white shadow-md`}
                >
                  {getInitials(worker.name)}
                  <span
                    title={
                      worker.isAvailable
                        ? 'Available for bookings'
                        : 'Currently unavailable'
                    }
                    className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white ${
                      worker.isAvailable ? 'bg-emerald-500' : 'bg-slate-400'
                    }`}
                  />
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2
                      id="worker-profile-modal-title"
                      className="font-display text-lg sm:text-2xl font-extrabold text-slate-900 truncate"
                    >
                      {worker.name}
                    </h2>
                  </div>

                  <p className="mt-1 text-xs sm:text-sm font-medium text-slate-600">
                    {primaryCategory?.name ?? 'Neighborhood Service Worker'} ·{' '}
                    <span className="text-slate-900 font-semibold">
                      {worker.city}
                    </span>
                  </p>

                  {worker.serviceDetails?.trim() ? (
                    <p className="mt-1 text-xs sm:text-sm text-blue-700 font-medium">
                      {worker.serviceDetails}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="flex flex-wrap sm:flex-col items-start sm:items-end gap-1.5 shrink-0">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                    worker.isAvailable
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                      : 'bg-slate-100 text-slate-600 border border-slate-200'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      worker.isAvailable ? 'bg-emerald-500' : 'bg-slate-400'
                    }`}
                  />
                  {worker.isAvailable
                    ? 'Available for Bookings'
                    : 'Currently Unavailable'}
                </span>
                <span className="text-[11px] text-slate-500">
                  Member since {formatJoinedDate(worker.joinedAt)}
                </span>
              </div>
            </div>

            {/* Bio / Profile Summary */}
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                About &amp; Profile Summary
              </h3>
              <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-slate-700">
                {worker.bio?.trim()
                  ? worker.bio
                  : `Registered ${
                      primaryCategory?.shortLabel ?? 'neighborhood service'
                    } professional serving residents in ${worker.city}.`}
              </p>
            </div>

            {/* Key Metrics Strip */}
            <div className="grid grid-cols-1 xs:grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-2.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Customer Rating
                </div>
                <div className="mt-1">
                  <StarRatingDisplay
                    rating={ratingSummary.averageRating}
                    totalReviews={ratingSummary.totalReviews}
                    size="xs"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-2.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Completed Jobs
                </div>
                <div className="mt-0.5 font-display text-base sm:text-lg font-extrabold text-slate-900">
                  {completedJobsCount}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-2.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Experience
                </div>
                <div className="mt-0.5 font-display text-base sm:text-lg font-extrabold text-slate-900">
                  {typeof worker.experienceYears === 'number'
                    ? `${worker.experienceYears} ${
                        worker.experienceYears === 1 ? 'Yr' : 'Yrs'
                      }`
                    : 'Not listed'}
                </div>
              </div>
            </div>
          </section>

          {/* 2. Skills & Expertise + 3. Contact Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Skills & Languages */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-2xs space-y-4">
              <div>
                <h3 className="font-display text-sm sm:text-base font-bold text-slate-900">
                  Skills &amp; Expertise
                </h3>
                <p className="text-xs text-slate-500">
                  Verified service category, specializations &amp; tools
                </p>
              </div>

              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Core Skills
                </div>
                {worker.skills.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {worker.skills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-full bg-blue-50 border border-blue-200/70 px-2.5 py-1 text-xs font-semibold text-blue-700"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    {primaryCategory?.name ?? 'General neighborhood services'}
                  </p>
                )}
              </div>

              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Languages Spoken
                </div>
                {worker.languages.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {worker.languages.map((lang) => (
                      <span
                        key={lang}
                        className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700"
                      >
                        {lang}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Not specified</p>
                )}
              </div>

              <div className="flex flex-wrap gap-2 pt-1 border-t border-slate-100">
                {worker.toolsAvailable && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-teal-50 border border-teal-200/80 px-2.5 py-1 text-[11px] font-semibold text-teal-800">
                    <span aria-hidden="true">🧰</span> Brings Own Tools
                  </span>
                )}
                {worker.emergencyAvailable && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200/80 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                    <span aria-hidden="true">⚡</span> Urgent / Same-Day Visits
                  </span>
                )}
                {!worker.toolsAvailable && !worker.emergencyAvailable && (
                  <span className="text-[11px] text-slate-500">
                    Standard scheduled bookings supported
                  </span>
                )}
              </div>
            </section>

            {/* Contact Details */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-2xs space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm sm:text-base font-bold text-slate-900">
                    Contact Details
                  </h3>
                  <p className="text-xs text-slate-500">
                    Reach out directly for service coordination
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-semibold text-slate-700">
                  Prefers {worker.preferredContactMethod}
                </span>
              </div>

              <dl className="space-y-2.5 text-xs sm:text-sm">
                <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5">
                  <div>
                    <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Mobile Number
                    </dt>
                    <dd className="mt-0.5 font-mono font-semibold text-slate-900">
                      {worker.phone ? `+91 ${worker.phone}` : 'Not provided'}
                    </dd>
                  </div>
                  {worker.phone && (
                    <a
                      href={`tel:+91${worker.phone}`}
                      className="shrink-0 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
                    >
                      Call
                    </a>
                  )}
                </div>

                {(worker.alternatePhone || worker.whatsappAvailable) && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5">
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        WhatsApp / Alternate
                      </dt>
                      <dd className="mt-0.5 font-mono font-semibold text-slate-900">
                        +91 {worker.alternatePhone || worker.phone}
                      </dd>
                    </div>
                    {worker.whatsappAvailable && (
                      <span className="shrink-0 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                        WhatsApp Active
                      </span>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5">
                  <div className="min-w-0">
                    <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Email Address
                    </dt>
                    <dd className="mt-0.5 font-medium text-slate-900 truncate">
                      {worker.email || 'Not provided'}
                    </dd>
                  </div>
                  {worker.email && (
                    <a
                      href={`mailto:${worker.email}`}
                      className="shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors"
                    >
                      Email
                    </a>
                  )}
                </div>
              </dl>
            </section>
          </div>

          {/* 4. Work Essentials: Service Areas, Working Days & Hours */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-2xs space-y-4">
            <div>
              <h3 className="font-display text-sm sm:text-base font-bold text-slate-900">
                Work Schedule &amp; Service Coverage
              </h3>
              <p className="text-xs text-slate-500">
                Neighborhoods covered in {worker.city}, working days, and active
                hours
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Service Areas in {worker.city}
                </div>
                {worker.serviceAreas.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {worker.serviceAreas.map((area) => (
                      <span
                        key={area}
                        className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                      >
                        <span aria-hidden="true">📍</span>
                        <span>{area}</span>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-600">
                    All localities across {worker.city}
                  </p>
                )}
              </div>

              <div className="space-y-2.5">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Working Hours
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-slate-800">
                    {worker.workingHours || '8:00 AM – 8:00 PM'}
                  </p>
                </div>

                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Working Days
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(
                      (day) => {
                        const active = worker.workingDays.includes(day);
                        return (
                          <span
                            key={day}
                            className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                              active
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 text-slate-400'
                            }`}
                          >
                            {day}
                          </span>
                        );
                      }
                    )}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Available Time Slots
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {TIME_SLOT_OPTIONS.filter((slot) =>
                      (worker.availableSlotIds ?? []).length === 0
                        ? true
                        : worker.availableSlotIds.includes(slot.id)
                    ).map((slot) => (
                      <span
                        key={slot.id}
                        className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                      >
                        {slot.label}
                      </span>
                    ))}
                  </div>
                </div>

                {(() => {
                  const todayIso = toLocalDateInputValue(new Date());
                  const upcomingBlocked = (worker.blockedDates ?? []).filter(
                    (entry) => entry.date >= todayIso
                  );
                  if (upcomingBlocked.length === 0) return null;
                  return (
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-rose-500 mb-1">
                        Upcoming Unavailable Dates
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {upcomingBlocked.slice(0, 5).map((entry) => (
                          <span
                            key={entry.date}
                            className="rounded-md bg-rose-50 border border-rose-200 px-2 py-0.5 text-[11px] font-medium text-rose-700"
                          >
                            {formatReadableDate(entry.date)}
                            {entry.reason ? ` (${entry.reason})` : ''}
                          </span>
                        ))}
                        {upcomingBlocked.length > 5 && (
                          <span className="text-[11px] text-slate-500 self-center">
                            +{upcomingBlocked.length - 5} more
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          </section>

          {/* 5. Recent Customer Feedback */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm sm:text-base font-bold text-slate-900">
                Customer Reviews ({workerReviews.length})
              </h3>
              {ratingSummary.averageRating !== null && (
                <span className="rounded-full bg-amber-50 border border-amber-200/80 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                  ★ {ratingSummary.averageRating.toFixed(1)} Average
                </span>
              )}
            </div>

            {workerReviews.length > 0 ? (
              <div className="space-y-3">
                {workerReviews.slice(0, 3).map((rev) => (
                  <FeedbackCard key={rev.id} review={rev} compact />
                ))}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center text-xs text-slate-500">
                No customer reviews submitted yet for {worker.name}.
              </p>
            )}
          </section>
        </div>

        {/* Sticky Modal Footer */}
        <div className="shrink-0 border-t border-slate-200/80 bg-white px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-2.5">
          <div>
            {onReportWorker && !isPreview ? (
              <button
                type="button"
                onClick={() => onReportWorker(worker)}
                className="rounded-xl border border-rose-200 bg-rose-50/70 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer"
              >
                Report Worker
              </button>
            ) : null}
          </div>

          <div className="flex items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Close
            </button>
            {onPrimaryAction && primaryActionLabel ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onPrimaryAction(worker);
                }}
                className="rounded-xl bg-blue-600 px-4 sm:px-5 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-blue-700 transition-colors cursor-pointer"
              >
                {primaryActionLabel}
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
