import { useMemo, useState } from 'react';
import type {
  CategoryId,
  HomeServiceItem,
  ServiceCategory,
} from '../data/servicesData';
import type {
  BookingRecord,
  ReviewRecord,
  WorkerProfile,
} from '../utils/networkStore';
import {
  getServiceRatingSummary,
  getWorkerRatingSummary,
} from '../utils/reviews';
import { AppHeader } from './AppHeader';
import { ServiceCardArtwork } from './CategoryIcon';
import { CitySelector } from './CitySelector';
import { FeedbackInspectModal } from './FeedbackInspectModal';
import { StarRatingDisplay } from './StarRating';
import {
  AVATAR_TONE_CLASSES,
  WorkerProfileModal,
} from './WorkerProfileModal';

type WorkerSortOption = 'rating-desc' | 'jobs-desc' | 'name-asc';

interface ServiceWorkersPageProps {
  service: HomeServiceItem;
  category?: ServiceCategory;
  categoryMap: Record<CategoryId, ServiceCategory>;
  city: string;
  availableWorkers: WorkerProfile[];
  allWorkers: WorkerProfile[];
  bookings: BookingRecord[];
  reviews: ReviewRecord[];
  bookingsCount: number;
  onCityChange: (city: string) => void;
  onSelectWorker: (worker: WorkerProfile) => void;
  onBack: () => void;
  onOpenMyBookings: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'W';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function ServiceWorkersPage({
  service,
  category,
  categoryMap,
  city,
  availableWorkers,
  allWorkers,
  bookings,
  reviews,
  bookingsCount,
  onCityChange,
  onSelectWorker,
  onBack,
  onOpenMyBookings,
}: ServiceWorkersPageProps) {
  const [sortBy, setSortBy] = useState<WorkerSortOption>('rating-desc');
  const [feedbackModalTarget, setFeedbackModalTarget] = useState<
    | { kind: 'service' }
    | { kind: 'worker'; worker: WorkerProfile }
    | null
  >(null);
  const [profileModalWorker, setProfileModalWorker] =
    useState<WorkerProfile | null>(null);

  const serviceRatingSummary = useMemo(
    () => getServiceRatingSummary(reviews, service.id),
    [reviews, service.id]
  );

  const completedJobsByWorker = useMemo(() => {
    const counts = new Map<string, number>();
    for (const bk of bookings) {
      if (bk.status === 'Completed') {
        counts.set(bk.workerId, (counts.get(bk.workerId) ?? 0) + 1);
      }
    }
    return counts;
  }, [bookings]);

  const workerCardsData = useMemo(() => {
    const items = availableWorkers.map((worker) => ({
      worker,
      ratingSummary: getWorkerRatingSummary(reviews, worker.id),
      completedJobs: completedJobsByWorker.get(worker.id) ?? 0,
    }));

    return items.sort((a, b) => {
      if (sortBy === 'name-asc') {
        return a.worker.name.localeCompare(b.worker.name);
      }
      if (sortBy === 'jobs-desc') {
        return (
          b.completedJobs - a.completedJobs ||
          (b.ratingSummary.averageRating ?? 0) -
            (a.ratingSummary.averageRating ?? 0) ||
          a.worker.name.localeCompare(b.worker.name)
        );
      }
      // rating-desc
      return (
        (b.ratingSummary.averageRating ?? 0) -
          (a.ratingSummary.averageRating ?? 0) ||
        b.ratingSummary.totalReviews - a.ratingSummary.totalReviews ||
        b.completedJobs - a.completedJobs ||
        a.worker.name.localeCompare(b.worker.name)
      );
    });
  }, [availableWorkers, completedJobsByWorker, reviews, sortBy]);

  const otherCitiesWithWorkers = useMemo(() => {
    const counts = new Map<string, number>();
    for (const w of allWorkers) {
      if (
        w.isAvailable &&
        w.city !== city &&
        w.serviceCategoryIds.includes(service.categoryId)
      ) {
        counts.set(w.city, (counts.get(w.city) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([otherCity, count]) => ({ city: otherCity, count }))
      .sort((a, b) => b.count - a.count || a.city.localeCompare(b.city));
  }, [allWorkers, city, service.categoryId]);

  return (
    <div className="min-h-dvh flex flex-col bg-slate-50/60 text-slate-900">
      {/* Top Navigation Bar */}
      <AppHeader
        onBrandClick={onBack}
        navItems={[
          {
            id: 'bookings',
            label: 'My Bookings',
            badgeCount: bookingsCount,
            badgeTone: 'blue',
            onClick: onOpenMyBookings,
          },
        ]}
        backLabel="Back to Services"
        onBack={onBack}
      />

      <main className="flex-1 mx-auto w-full max-w-6xl xl:max-w-7xl px-3.5 xs:px-4 sm:px-6 lg:px-8 py-5 sm:py-8 lg:py-10 space-y-5 sm:space-y-8">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-[11px] sm:text-xs font-medium text-slate-500">
          <button
            type="button"
            onClick={onBack}
            className="hover:text-blue-600 transition-colors cursor-pointer"
          >
            Services
          </button>{' '}
          / <span>{category?.name ?? 'Service'}</span> /{' '}
          <span className="text-slate-900 font-semibold">{service.title}</span>
        </nav>

        {/* Designed Service Card (Featured Service Overview) */}
        <section
          aria-labelledby="selected-service-title"
          className={`relative overflow-hidden rounded-xl sm:rounded-2xl lg:rounded-3xl bg-gradient-to-br ${
            service.cardBgClass ??
            category?.bgClass ??
            'from-[#0369a1] to-[#075985]'
          } text-white shadow-xl`}
        >
          {/* Decorative Circular Service Artwork in Backdrop */}
          <div
            aria-hidden="true"
            className="pointer-events-none hidden sm:block absolute right-4 bottom-2 w-32 h-32 lg:w-40 lg:h-40 opacity-30"
          >
            <ServiceCardArtwork
              categoryId={service.categoryId}
              serviceId={service.id}
            />
          </div>

          <div className="relative z-10 p-3.5 xs:p-4 sm:p-6 lg:p-8">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 sm:gap-6">
              {/* Left: Circular Artwork, Category, Title, Tagline, Rating */}
              <div className="flex items-start gap-3 sm:gap-5">
                <div className="shrink-0 w-12 h-12 sm:w-16 sm:h-16 lg:w-20 lg:h-20">
                  <ServiceCardArtwork
                    categoryId={service.categoryId}
                    serviceId={service.id}
                  />
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <span className="inline-flex items-center rounded-full bg-white/15 px-2.5 sm:px-3 py-0.5 sm:py-1 text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-white">
                      {category?.shortLabel ?? category?.name ?? 'Everyday Service'}
                    </span>
                    {service.isPopular ? (
                      <span className="inline-flex items-center rounded-full bg-amber-300/20 border border-amber-200/40 px-2 sm:px-2.5 py-0.5 text-[10px] sm:text-[11px] font-semibold text-amber-100">
                        Popular Service
                      </span>
                    ) : null}
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 sm:px-2.5 py-0.5 text-[10px] sm:text-[11px] font-semibold text-white">
                      <span aria-hidden="true">⏱</span>
                      <span>Est. {service.duration}</span>
                    </span>
                  </div>

                  <h1
                    id="selected-service-title"
                    className="mt-2 sm:mt-2.5 font-display text-lg xs:text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-white"
                  >
                    {service.title}
                  </h1>

                  <p className="mt-1 text-xs sm:text-sm font-medium text-white/85">
                    {service.tagline}
                  </p>

                  <div className="mt-2.5 sm:mt-3 flex flex-wrap items-center gap-2.5 sm:gap-3">
                    {serviceRatingSummary.averageRating !== null ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 sm:px-3 py-0.5 sm:py-1 text-[11px] sm:text-xs font-semibold text-white">
                        <span aria-hidden="true" className="text-amber-300">
                          ★
                        </span>
                        <span>
                          {serviceRatingSummary.averageRating.toFixed(1)} (
                          {serviceRatingSummary.totalReviews}{' '}
                          {serviceRatingSummary.totalReviews === 1
                            ? 'review'
                            : 'reviews'}
                          )
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 sm:px-3 py-0.5 sm:py-1 text-[11px] sm:text-xs font-medium text-white/80">
                        No reviews yet
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setFeedbackModalTarget({ kind: 'service' })}
                      className="text-[11px] sm:text-xs font-semibold text-white underline underline-offset-4 hover:text-white/85 cursor-pointer"
                    >
                      View Service Feedback →
                    </button>
                  </div>
                </div>
              </div>

              {/* Right: Location Switcher & Live Worker Count */}
              <div className="lg:w-72 shrink-0 rounded-xl sm:rounded-2xl border border-white/20 bg-white/12 backdrop-blur-sm p-3 sm:p-4 space-y-2.5 sm:space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-white/85">
                    Service Location
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-2 sm:px-2.5 py-0.5 text-[10px] sm:text-[11px] font-semibold text-white">
                    <span
                      aria-hidden="true"
                      className={`h-1.5 w-1.5 rounded-full ${
                        availableWorkers.length > 0
                          ? 'bg-emerald-300'
                          : 'bg-white/60'
                      }`}
                    />
                    {availableWorkers.length > 0
                      ? `${availableWorkers.length} available`
                      : '0 available'}
                  </span>
                </div>

                <div>
                  <label htmlFor="service-workers-city" className="sr-only">
                    Change city to view workers
                  </label>
                  <CitySelector
                    id="service-workers-city"
                    value={city}
                    onChange={onCityChange}
                    variant="form"
                  />
                </div>
              </div>
            </div>

            {/* Service Inclusions Checklist */}
            <div className="mt-4 sm:mt-6 pt-4 sm:pt-6 border-t border-white/15">
              <h2 className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-white/80">
                What&apos;s Included in This Service
              </h2>
              <div className="mt-2.5 sm:mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3">
                {service.includes.map((point) => (
                  <div
                    key={point}
                    className="flex items-start gap-2 sm:gap-2.5 rounded-lg sm:rounded-xl border border-white/15 bg-white/10 px-3 py-2 sm:px-3.5 sm:py-3 text-[11px] sm:text-xs lg:text-[13px] text-white/95 backdrop-blur-xs"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-0.5 inline-flex h-4 w-4 sm:h-5 sm:w-5 shrink-0 items-center justify-center rounded-full bg-white/20 text-[10px] sm:text-[11px] font-bold text-white"
                    >
                      ✓
                    </span>
                    <span className="leading-relaxed">{point}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Available Worker Card List */}
        <section aria-labelledby="available-workers-heading" className="space-y-4 sm:space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="available-workers-heading"
                  className="font-display text-lg sm:text-xl lg:text-2xl font-bold tracking-tight text-slate-900"
                >
                  Available Workers in {city}
                </h2>
                <span
                  className={`inline-flex items-center rounded-full px-2.5 sm:px-3 py-0.5 sm:py-1 text-[11px] sm:text-xs font-semibold ${
                    availableWorkers.length > 0
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {availableWorkers.length}{' '}
                  {availableWorkers.length === 1 ? 'worker' : 'workers'}
                </span>
              </div>
              <p className="mt-1 text-xs sm:text-sm text-slate-600">
                {availableWorkers.length > 0
                  ? 'Select a registered worker below to schedule your date, time slot, and service address.'
                  : `No registered workers are currently marked available for ${service.title} in ${city}.`}
              </p>
            </div>

            {availableWorkers.length > 1 && (
              <div className="shrink-0">
                <label htmlFor="worker-sort" className="sr-only">
                  Sort available workers
                </label>
                <select
                  id="worker-sort"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as WorkerSortOption)}
                  className="h-9 sm:h-10 w-full sm:w-auto rounded-xl border border-slate-200 bg-white px-3 sm:px-3.5 text-xs sm:text-sm font-medium text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 cursor-pointer"
                >
                  <option value="rating-desc">Sort: Highest Rated</option>
                  <option value="jobs-desc">Sort: Most Jobs Completed</option>
                  <option value="name-asc">Sort: Name A to Z</option>
                </select>
              </div>
            )}
          </div>

          {workerCardsData.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-5">
              {workerCardsData.map(({ worker, ratingSummary, completedJobs }) => {
                const initials = getInitials(worker.name);
                const avatarClass =
                  AVATAR_TONE_CLASSES[worker.avatarTone] ??
                  AVATAR_TONE_CLASSES.blue;
                return (
                  <article
                    key={worker.id}
                    className="group flex flex-col justify-between rounded-xl sm:rounded-2xl border border-slate-200/90 bg-white p-3.5 sm:p-5 shadow-2xs hover:border-blue-300 hover:shadow-lg transition-all"
                  >
                    <div>
                      {/* Worker Header: Avatar + Name + Availability */}
                      <div className="flex items-start justify-between gap-2.5 sm:gap-3">
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                          <div
                            className={`relative inline-flex h-10 w-10 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-xl sm:rounded-2xl bg-gradient-to-br ${avatarClass} font-display text-xs sm:text-sm font-bold text-white shadow-xs`}
                          >
                            {initials}
                            <span
                              title="Available for bookings"
                              className="absolute -bottom-0.5 -right-0.5 h-3 w-3 sm:h-3.5 sm:w-3.5 rounded-full border-2 border-white bg-emerald-500"
                            />
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 truncate group-hover:text-blue-700 transition-colors">
                              {worker.name}
                            </h3>
                            <p className="mt-0.5 flex items-center gap-1 text-[11px] sm:text-xs font-medium text-slate-500 truncate">
                              <span aria-hidden="true">📍</span>
                              <span className="truncate">{worker.city}</span>
                              {typeof worker.experienceYears === 'number' && (
                                <span className="text-slate-400">
                                  · {worker.experienceYears}y exp
                                </span>
                              )}
                            </p>
                          </div>
                        </div>

                        <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 sm:px-2.5 py-0.5 sm:py-1 text-[10px] sm:text-[11px] font-semibold text-emerald-700">
                          Available
                        </span>
                      </div>

                      {/* Worker Bio / Specialization */}
                      <p className="mt-3 text-[11px] sm:text-xs leading-relaxed text-slate-600 line-clamp-2">
                        {worker.bio?.trim()
                          ? worker.bio
                          : worker.serviceDetails?.trim()
                            ? worker.serviceDetails
                            : `Registered ${
                                category?.name ?? 'local service'
                              } provider available in ${worker.city}.`}
                      </p>

                      {/* Skills & Category Chips */}
                      <div className="mt-2.5 sm:mt-3 flex flex-wrap gap-1 sm:gap-1.5">
                        {worker.skills.length > 0
                          ? worker.skills.slice(0, 2).map((skill) => (
                              <span
                                key={skill}
                                className="rounded-full bg-blue-50 border border-blue-200/70 px-2 py-0.5 text-[10px] font-semibold text-blue-700"
                              >
                                {skill}
                              </span>
                            ))
                          : worker.serviceCategoryIds
                              .slice(0, 2)
                              .map((catId) => {
                                const cat = categoryMap[catId];
                                return (
                                  <span
                                    key={catId}
                                    className="rounded-full bg-blue-50 text-blue-700 font-semibold border border-blue-200/70 px-2 py-0.5 text-[10px]"
                                  >
                                    {cat?.shortLabel ?? cat?.name ?? catId}
                                  </span>
                                );
                              })}
                        {worker.skills.length > 2 && (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                            +{worker.skills.length - 2} skills
                          </span>
                        )}
                      </div>

                      {/* Rating & Completed Jobs */}
                      <div className="mt-3.5 sm:mt-4 pt-2.5 sm:pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                        <StarRatingDisplay
                          rating={ratingSummary.averageRating}
                          totalReviews={ratingSummary.totalReviews}
                          size="xs"
                        />
                        <span className="text-[11px] font-semibold text-slate-500">
                          {completedJobs}{' '}
                          {completedJobs === 1 ? 'job done' : 'jobs done'}
                        </span>
                      </div>
                    </div>

                    {/* Card Footer Actions */}
                    <div className="mt-3.5 sm:mt-4 pt-2.5 sm:pt-3 border-t border-slate-100 flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <button
                        type="button"
                        onClick={() => setProfileModalWorker(worker)}
                        className="rounded-lg sm:rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700 transition-colors cursor-pointer"
                      >
                        Profile
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setFeedbackModalTarget({ kind: 'worker', worker })
                        }
                        className="rounded-lg sm:rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:border-blue-200 hover:bg-blue-50/60 hover:text-blue-700 transition-colors cursor-pointer"
                      >
                        Reviews
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectWorker(worker)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg sm:rounded-xl bg-blue-600 px-3 py-2 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-blue-700 active:scale-[0.99] transition-all cursor-pointer"
                      >
                        <span>Book</span>
                        <span aria-hidden="true">→</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 sm:p-10 text-center">
              <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
                <svg
                  aria-hidden="true"
                  className="h-7 w-7"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="8" r="4" />
                  <path d="M20 21a8 8 0 0 0-16 0" />
                  <line x1="3" y1="3" x2="21" y2="21" />
                </svg>
              </span>

              <h3 className="mt-4 font-display text-lg font-bold text-slate-900">
                No workers available in {city}
              </h3>
              <p className="mt-1.5 mx-auto max-w-md text-sm text-slate-600">
                Only real registered and available workers in your selected
                location are displayed. Try switching to another city above
                {otherCitiesWithWorkers.length > 0
                  ? ' or pick a city below where workers are currently active:'
                  : '.'}
              </p>

              {otherCitiesWithWorkers.length > 0 && (
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                  {otherCitiesWithWorkers.map((entry) => (
                    <button
                      key={entry.city}
                      type="button"
                      onClick={() => onCityChange(entry.city)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50/70 px-3.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition-colors cursor-pointer"
                    >
                      <span>{entry.city}</span>
                      <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] font-bold text-blue-700">
                        {entry.count}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <div className="mt-6">
                <button
                  type="button"
                  onClick={onBack}
                  className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
                >
                  Back to All Services
                </button>
              </div>
            </div>
          )}
        </section>
      </main>

      {feedbackModalTarget ? (
        <FeedbackInspectModal
          title={
            feedbackModalTarget.kind === 'worker'
              ? `${feedbackModalTarget.worker.name} — Worker Reviews`
              : `${service.title} — Service Feedback`
          }
          subtitle={
            feedbackModalTarget.kind === 'worker'
              ? `${feedbackModalTarget.worker.city} · ${
                  feedbackModalTarget.worker.serviceDetails ||
                  category?.name ||
                  'Registered Worker'
                }`
              : `${category?.name ?? 'Everyday Service'} · Verified customer feedback`
          }
          reviews={
            feedbackModalTarget.kind === 'worker'
              ? reviews.filter(
                  (r) => r.workerId === feedbackModalTarget.worker.id
                )
              : reviews.filter((r) => r.serviceId === service.id)
          }
          emptyMessage={
            feedbackModalTarget.kind === 'worker'
              ? `${feedbackModalTarget.worker.name} has not received any reviews yet. You can rate them after completing a booking.`
              : `No customer feedback has been submitted for ${service.title} yet.`
          }
          onClose={() => setFeedbackModalTarget(null)}
        />
      ) : null}

      {profileModalWorker ? (
        <WorkerProfileModal
          worker={profileModalWorker}
          bookings={bookings}
          reviews={reviews}
          primaryActionLabel="Select & Book Worker →"
          onPrimaryAction={onSelectWorker}
          onClose={() => setProfileModalWorker(null)}
        />
      ) : null}
    </div>
  );
}
