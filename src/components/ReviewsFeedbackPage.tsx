import { useMemo, useState } from 'react';
import { doCitiesMatch } from '../data/indianCities';
import {
  HOME_SERVICES,
  SERVICE_CATEGORIES,
  type CategoryId,
} from '../data/servicesData';
import type {
  BookingRecord,
  ReviewRecord,
  WorkerProfile,
} from '../utils/networkStore';
import {
  computeRatingSummary,
  getReviewForBooking,
  getWorkerRatingSummary,
} from '../utils/reviews';
import { isCompletedConsumerBookingForUser } from '../utils/support';
import type { AuthenticatedUser } from './AuthPage';
import { AppHeader } from './AppHeader';
import { FeedbackCard } from './FeedbackCard';
import type { HelpSupportTab } from './HelpSupportPage';
import { RatingDistributionBars, StarRatingDisplay } from './StarRating';
import { WorkerProfileModal } from './WorkerProfileModal';
import {
  WriteReviewModal,
  type ReviewSubmissionInput,
} from './WriteReviewModal';

export type ReviewsTab = 'feedback' | 'workers';
type SortOrder = 'newest' | 'highest' | 'lowest';
type MinRatingFilter = 'all' | '5' | '4' | '3';

interface ReviewsFeedbackPageProps {
  user: AuthenticatedUser;
  selectedCity: string;
  bookings: BookingRecord[];
  workers: WorkerProfile[];
  reviews: ReviewRecord[];
  initialTab?: ReviewsTab;
  initialServiceId?: string;
  initialWorkerId?: string;
  onBack: () => void;
  onOpenMyBookings: () => void;
  onOpenProfile?: () => void;
  onOpenHelpSupport?: (options?: {
    tab?: HelpSupportTab;
    workerId?: string;
  }) => void;
  onLogout: () => void;
  onSubmitReview: (input: ReviewSubmissionInput) => boolean;
  onReplyToReview: (reviewId: string, replyText: string) => boolean;
}

export function ReviewsFeedbackPage({
  user,
  selectedCity,
  bookings,
  workers,
  reviews,
  initialTab = 'feedback',
  initialServiceId = 'all',
  initialWorkerId = 'all',
  onBack,
  onOpenMyBookings,
  onOpenProfile,
  onOpenHelpSupport,
  onLogout,
  onSubmitReview,
  onReplyToReview,
}: ReviewsFeedbackPageProps) {
  const [activeTab, setActiveTab] = useState<ReviewsTab>(initialTab);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [cityFilter, setCityFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryId | 'all'>('all');
  const [serviceFilter, setServiceFilter] = useState<string>(initialServiceId);
  const [workerFilter, setWorkerFilter] = useState<string>(initialWorkerId);
  const [minRating, setMinRating] = useState<MinRatingFilter>('all');
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');

  const [reviewTargetBooking, setReviewTargetBooking] =
    useState<BookingRecord | null>(null);
  const [profileModalWorker, setProfileModalWorker] =
    useState<WorkerProfile | null>(null);
  const [actionToast, setActionToast] = useState<string | null>(null);

  const displayName = user.name || user.identifier;

  // Completed consumer bookings eligible to rate/review or report workers
  const completedConsumerBookings = useMemo(() => {
    if (user.role !== 'consumer') return [];
    return bookings.filter((bk) =>
      isCompletedConsumerBookingForUser(bk, user)
    );
  }, [bookings, user]);

  const servicedWorkerIds = useMemo(
    () => new Set(completedConsumerBookings.map((bk) => bk.workerId)),
    [completedConsumerBookings]
  );

  const unreviewedBookings = useMemo(
    () =>
      completedConsumerBookings.filter(
        (bk) => !getReviewForBooking(reviews, bk.id)
      ),
    [completedConsumerBookings, reviews]
  );

  // Cities present across workers & reviews
  const availableCities = useMemo(() => {
    const citySet = new Set<string>();
    if (selectedCity) citySet.add(selectedCity);
    for (const w of workers) {
      if (w.city) citySet.add(w.city);
    }
    for (const r of reviews) {
      if (r.city) citySet.add(r.city);
    }
    return Array.from(citySet).sort((a, b) => a.localeCompare(b));
  }, [reviews, selectedCity, workers]);

  const categoryMap = useMemo(
    () => Object.fromEntries(SERVICE_CATEGORIES.map((c) => [c.id, c])),
    []
  );

  const workerMap = useMemo(
    () => Object.fromEntries(workers.map((w) => [w.id, w])),
    [workers]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  // Filtered reviews for Service Feedback tab
  const filteredReviews = useMemo(() => {
    const list = reviews.filter((rev) => {
      if (cityFilter !== 'all' && !doCitiesMatch(rev.city, cityFilter)) return false;
      if (categoryFilter !== 'all' && rev.categoryId !== categoryFilter)
        return false;
      if (serviceFilter !== 'all' && rev.serviceId !== serviceFilter)
        return false;
      if (workerFilter !== 'all' && rev.workerId !== workerFilter) return false;
      if (minRating !== 'all' && rev.rating < Number(minRating)) return false;

      if (normalizedQuery) {
        const matches = [
          rev.workerName,
          rev.serviceTitle,
          rev.categoryName,
          rev.customerName,
          rev.city,
          rev.headline ?? '',
          rev.comment,
          ...(rev.tags ?? []),
        ].some((field) => field.toLowerCase().includes(normalizedQuery));
        if (!matches) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortOrder === 'highest') {
        return (
          b.rating - a.rating ||
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      }
      if (sortOrder === 'lowest') {
        return (
          a.rating - b.rating ||
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      }
      return (
        new Date(b.updatedAt ?? b.createdAt).getTime() -
        new Date(a.updatedAt ?? a.createdAt).getTime()
      );
    });
  }, [
    categoryFilter,
    cityFilter,
    minRating,
    normalizedQuery,
    reviews,
    serviceFilter,
    sortOrder,
    workerFilter,
  ]);

  const filteredSummary = useMemo(
    () => computeRatingSummary(filteredReviews),
    [filteredReviews]
  );

  // Worker directory with real rating summaries
  const workerDirectory = useMemo(() => {
    return workers
      .filter((w) => {
        if (cityFilter !== 'all' && !doCitiesMatch(w.city, cityFilter)) return false;
        if (
          categoryFilter !== 'all' &&
          !w.serviceCategoryIds.includes(categoryFilter)
        ) {
          return false;
        }
        if (normalizedQuery) {
          const catNames = w.serviceCategoryIds
            .map((id) => categoryMap[id]?.name ?? '')
            .join(' ');
          const matches = [w.name, w.city, w.serviceDetails, catNames].some(
            (field) => field.toLowerCase().includes(normalizedQuery)
          );
          if (!matches) return false;
        }
        return true;
      })
      .map((worker) => ({
        worker,
        summary: getWorkerRatingSummary(reviews, worker.id),
      }))
      .sort((a, b) => {
        const avgA = a.summary.averageRating ?? -1;
        const avgB = b.summary.averageRating ?? -1;
        if (avgB !== avgA) return avgB - avgA;
        return b.summary.totalReviews - a.summary.totalReviews;
      });
  }, [categoryFilter, categoryMap, cityFilter, normalizedQuery, reviews, workers]);

  const hasActiveFeedbackFilter =
    Boolean(normalizedQuery) ||
    cityFilter !== 'all' ||
    categoryFilter !== 'all' ||
    serviceFilter !== 'all' ||
    workerFilter !== 'all' ||
    minRating !== 'all';

  const clearFeedbackFilters = () => {
    setSearchQuery('');
    setCityFilter('all');
    setCategoryFilter('all');
    setServiceFilter('all');
    setWorkerFilter('all');
    setMinRating('all');
  };

  const handleOpenEditReview = (review: ReviewRecord) => {
    const matchingBooking =
      bookings.find((bk) => bk.id === review.bookingId) ??
      ({
        id: review.bookingId,
        serviceId: review.serviceId,
        serviceTitle: review.serviceTitle,
        categoryId: review.categoryId,
        categoryName: review.categoryName,
        city: review.city,
        date: '',
        formattedDate: 'Completed visit',
        timeSlot: '',
        location: '',
        specialInstructions: '',
        duration: '',
        customerIdentifier: review.customerIdentifier,
        customerName: review.customerName,
        workerId: review.workerId,
        workerName: review.workerName,
        status: 'Completed',
        createdAt: review.createdAt,
      } satisfies BookingRecord);

    setReviewTargetBooking(matchingBooking);
  };

  const handleReviewModalSubmit = (input: ReviewSubmissionInput) => {
    const ok = onSubmitReview(input);
    if (ok) {
      setActionToast(
        `Thank you! Your ${input.rating}-star review for booking ${input.bookingId} has been saved.`
      );
      setReviewTargetBooking(null);
    }
  };

  const handleReplySubmit = (reviewId: string, replyText: string) => {
    const ok = onReplyToReview(reviewId, replyText);
    if (ok) {
      setActionToast('Your response to customer feedback has been published.');
    }
  };

  const selectedWorkerName =
    workerFilter !== 'all' ? workerMap[workerFilter]?.name ?? 'Selected Worker' : null;
  const selectedServiceTitle =
    serviceFilter !== 'all'
      ? HOME_SERVICES.find((s) => s.id === serviceFilter)?.title ?? null
      : null;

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
          ...(onOpenHelpSupport
            ? [
                {
                  id: 'help',
                  label: 'Help & Support',
                  onClick: () => onOpenHelpSupport({ tab: 'contact' }),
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
      />

      <main className="flex-1 mx-auto w-full max-w-6xl xl:max-w-7xl px-3.5 xs:px-4 sm:px-6 lg:px-8 py-5 sm:py-9 lg:py-10 space-y-5 sm:space-y-6">
        {/* Page Heading */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3.5 sm:gap-4">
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
                Reviews &amp; Service Feedback
              </span>
            </p>
            <h1 className="mt-1.5 sm:mt-2 font-display text-xl xs:text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              Reviews &amp; Service Feedback
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">
              Verified neighborhood ratings and written reviews from completed
              bookings — real feedback only, never demo listings.
            </p>
          </div>

          {/* Tab Switcher */}
          <div
            role="tablist"
            aria-label="Reviews and Ratings Views"
            className="w-full sm:w-auto grid grid-cols-2 sm:inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-2xs"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'feedback'}
              onClick={() => setActiveTab('feedback')}
              className={`rounded-lg px-2.5 sm:px-4 lg:px-5 py-1.5 sm:py-2 text-[11px] xs:text-xs sm:text-sm font-semibold transition-all cursor-pointer text-center ${
                activeTab === 'feedback'
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Service Feedback ({reviews.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'workers'}
              onClick={() => setActiveTab('workers')}
              className={`rounded-lg px-2.5 sm:px-4 lg:px-5 py-1.5 sm:py-2 text-[11px] xs:text-xs sm:text-sm font-semibold transition-all cursor-pointer text-center ${
                activeTab === 'workers'
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Worker Ratings ({workers.length})
            </button>
          </div>
        </div>

        {/* Toast Notification */}
        {actionToast ? (
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm text-emerald-900"
          >
            <span className="font-medium">{actionToast}</span>
            <button
              type="button"
              onClick={() => setActionToast(null)}
              aria-label="Dismiss notification"
              className="rounded-md px-1.5 py-0.5 text-xs font-semibold hover:bg-black/5 cursor-pointer"
            >
              ✕
            </button>
          </div>
        ) : null}

        {/* Consumer Pending Reviews CTA */}
        {user.role === 'consumer' && unreviewedBookings.length > 0 ? (
          <section
            aria-label="Completed services waiting for your review"
            className="rounded-xl sm:rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 sm:p-5 shadow-2xs space-y-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm sm:text-base font-bold text-slate-900">
                  Rate Your Recent Completed Services ({unreviewedBookings.length})
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-600">
                  Share your experience to help neighbors choose trusted local
                  workers.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3">
              {unreviewedBookings.map((bk) => (
                <div
                  key={bk.id}
                  className="flex flex-col xs:flex-row xs:items-center justify-between gap-2.5 sm:gap-3 rounded-xl border border-amber-200/80 bg-white px-3.5 sm:px-4 py-2.5 sm:py-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                      {bk.serviceTitle}
                    </div>
                    <div className="text-[11px] sm:text-xs text-slate-600 truncate">
                      Worker: <strong>{bk.workerName}</strong> · {bk.formattedDate}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReviewTargetBooking(bk)}
                    className="w-full xs:w-auto shrink-0 rounded-lg bg-amber-500 px-3 sm:px-3.5 py-1.5 sm:py-2 text-xs font-semibold text-white shadow-2xs hover:bg-amber-600 transition-colors cursor-pointer"
                  >
                    Rate &amp; Review
                  </button>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {/* Overall Feedback Analytics Banner (on Service Feedback tab) */}
        {activeTab === 'feedback' ? (
          <section
            aria-label="Feedback Summary"
            className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 rounded-xl sm:rounded-2xl border border-slate-200/90 bg-white p-3.5 sm:p-5 lg:p-6 shadow-2xs"
          >
            <div className="lg:col-span-4 flex flex-col justify-center border-b lg:border-b-0 lg:border-r border-slate-100 pb-3.5 lg:pb-0 lg:pr-6">
              <div className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-slate-500">
                {selectedWorkerName
                  ? `Feedback for ${selectedWorkerName}`
                  : selectedServiceTitle
                    ? selectedServiceTitle
                    : 'Overall Community Rating'}
              </div>

              <div className="mt-2 flex items-baseline gap-3">
                <span className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900">
                  {filteredSummary.averageRating !== null
                    ? filteredSummary.averageRating.toFixed(1)
                    : '—'}
                </span>
                <div className="space-y-1">
                  <StarRatingDisplay
                    rating={filteredSummary.averageRating}
                    totalReviews={filteredSummary.totalReviews}
                    size="sm"
                    showCount={false}
                    emptyLabel="No reviews yet"
                  />
                  <div className="text-xs text-slate-500">
                    Based on {filteredSummary.totalReviews}{' '}
                    {filteredSummary.totalReviews === 1
                      ? 'verified review'
                      : 'verified reviews'}
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 lg:px-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Rating Breakdown
              </div>
              <RatingDistributionBars
                distribution={filteredSummary.distribution}
                totalReviews={filteredSummary.totalReviews}
              />
            </div>

            <div className="lg:col-span-4 lg:border-l border-slate-100 lg:pl-6">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Top Highlights Mentioned
              </div>
              {filteredSummary.topTags.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {filteredSummary.topTags.slice(0, 6).map((item) => (
                    <span
                      key={item.tag}
                      className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700"
                    >
                      <span>{item.tag}</span>
                      <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] text-blue-800">
                        {item.count}
                      </span>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 leading-relaxed">
                  Highlight tags appear here once customers rate completed
                  services.
                </p>
              )}
            </div>
          </section>
        ) : null}

        {/* Filter & Search Bar */}
        <section
          aria-label="Filter Feedback and Ratings"
          className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
            <div className="relative lg:col-span-4">
              <label htmlFor="reviews-search" className="sr-only">
                Search feedback or workers
              </label>
              <input
                id="reviews-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  activeTab === 'feedback'
                    ? 'Search worker, service, or review text...'
                    : 'Search worker name, city, or skill...'
                }
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="reviews-city-filter" className="sr-only">
                Filter by city
              </label>
              <select
                id="reviews-city-filter"
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 focus:border-blue-600 focus:outline-none cursor-pointer"
              >
                <option value="all">All Cities</option>
                {availableCities.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="reviews-category-filter" className="sr-only">
                Filter by category
              </label>
              <select
                id="reviews-category-filter"
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value as CategoryId | 'all');
                  setServiceFilter('all');
                }}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 focus:border-blue-600 focus:outline-none cursor-pointer"
              >
                <option value="all">All Categories</option>
                {SERVICE_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            {activeTab === 'feedback' ? (
              <>
                <div className="lg:col-span-2">
                  <label htmlFor="reviews-rating-filter" className="sr-only">
                    Filter by minimum rating
                  </label>
                  <select
                    id="reviews-rating-filter"
                    value={minRating}
                    onChange={(e) =>
                      setMinRating(e.target.value as MinRatingFilter)
                    }
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 focus:border-blue-600 focus:outline-none cursor-pointer"
                  >
                    <option value="all">All Star Ratings</option>
                    <option value="5">5 Stars Only</option>
                    <option value="4">4+ Stars</option>
                    <option value="3">3+ Stars</option>
                  </select>
                </div>

                <div className="lg:col-span-2">
                  <label htmlFor="reviews-sort-order" className="sr-only">
                    Sort reviews
                  </label>
                  <select
                    id="reviews-sort-order"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value as SortOrder)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 focus:border-blue-600 focus:outline-none cursor-pointer"
                  >
                    <option value="newest">Newest First</option>
                    <option value="highest">Highest Rated</option>
                    <option value="lowest">Lowest Rated</option>
                  </select>
                </div>
              </>
            ) : null}
          </div>

          {/* Active Scope Chips (e.g., pre-selected service or worker) */}
          {hasActiveFeedbackFilter ? (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                {selectedServiceTitle ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 font-semibold text-blue-700">
                    <span>Service: {selectedServiceTitle}</span>
                    <button
                      type="button"
                      onClick={() => setServiceFilter('all')}
                      aria-label="Clear service filter"
                      className="hover:text-blue-900 cursor-pointer"
                    >
                      ✕
                    </button>
                  </span>
                ) : null}
                {selectedWorkerName ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 font-semibold text-blue-700">
                    <span>Worker: {selectedWorkerName}</span>
                    <button
                      type="button"
                      onClick={() => setWorkerFilter('all')}
                      aria-label="Clear worker filter"
                      className="hover:text-blue-900 cursor-pointer"
                    >
                      ✕
                    </button>
                  </span>
                ) : null}
              </div>

              <button
                type="button"
                onClick={clearFeedbackFilters}
                className="font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
              >
                Reset all filters
              </button>
            </div>
          ) : null}
        </section>

        {/* Tab 1: Service Feedback List */}
        {activeTab === 'feedback' ? (
          filteredReviews.length > 0 ? (
            <section
              aria-label="Customer Service Feedback List"
              className="grid grid-cols-1 md:grid-cols-2 gap-5"
            >
              {filteredReviews.map((review) => {
                const isAuthor =
                  user.role === 'consumer' &&
                  review.customerIdentifier === user.identifier;
                const isReviewedWorker =
                  user.role === 'worker' && review.workerId === user.id;

                return (
                  <FeedbackCard
                    key={review.id}
                    review={review}
                    canEdit={isAuthor}
                    canReply={isReviewedWorker}
                    onEdit={handleOpenEditReview}
                    onReplySubmit={handleReplySubmit}
                  />
                );
              })}
            </section>
          ) : (
            <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {reviews.length === 0
                  ? 'No service feedback submitted yet'
                  : 'No reviews match your current filters'}
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
                {reviews.length === 0
                  ? 'Verified ratings and reviews appear here once a resident completes a booking and rates their worker.'
                  : 'Try clearing your search or filter selections to view all available feedback.'}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                {hasActiveFeedbackFilter ? (
                  <button
                    type="button"
                    onClick={clearFeedbackFilters}
                    className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Clear Filters
                  </button>
                ) : null}
                {user.role === 'consumer' && unreviewedBookings.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setReviewTargetBooking(unreviewedBookings[0])}
                    className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
                  >
                    Rate a Completed Service
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onBack}
                    className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
                  >
                    Browse Services
                  </button>
                )}
              </div>
            </section>
          )
        ) : /* Tab 2: Worker Ratings Directory */
        workerDirectory.length > 0 ? (
          <section
            aria-label="Registered Worker Ratings Directory"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-5"
          >
            {workerDirectory.map(({ worker, summary }) => (
              <article
                key={worker.id}
                className="flex flex-col justify-between rounded-xl sm:rounded-2xl border border-slate-200/90 bg-white p-3.5 sm:p-5 shadow-2xs space-y-3.5 sm:space-y-4"
              >
                <div className="space-y-2.5 sm:space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 truncate">
                        {worker.name}
                      </h2>
                      <p className="text-[11px] sm:text-xs text-slate-500">{worker.city}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 sm:px-2.5 py-0.5 text-[10px] sm:text-[11px] font-semibold ${
                        worker.isAvailable
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {worker.isAvailable ? 'Available' : 'Unavailable'}
                    </span>
                  </div>

                  <div className="rounded-xl bg-slate-50/90 border border-slate-100 p-2.5 sm:p-3 space-y-2">
                    <StarRatingDisplay
                      rating={summary.averageRating}
                      totalReviews={summary.totalReviews}
                      size="sm"
                    />
                    {summary.totalReviews > 0 ? (
                      <RatingDistributionBars
                        distribution={summary.distribution}
                        totalReviews={summary.totalReviews}
                      />
                    ) : (
                      <p className="text-xs text-slate-500">
                        Newly registered or awaiting first completed-job review.
                      </p>
                    )}
                  </div>

                  {summary.topTags.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {summary.topTags.slice(0, 3).map((item) => (
                        <span
                          key={item.tag}
                          className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700"
                        >
                          {item.tag} ({item.count})
                        </span>
                      ))}
                    </div>
                  ) : null}

                  <div className="flex flex-wrap gap-1.5">
                    {worker.serviceCategoryIds.map((catId) => (
                      <span
                        key={catId}
                        className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700"
                      >
                        {categoryMap[catId]?.name ?? catId}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-slate-500 truncate min-w-0 flex-1">
                    {worker.serviceDetails || 'Local neighborhood worker'}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {onOpenHelpSupport &&
                    user.role === 'consumer' &&
                    worker.id !== user.id &&
                    servicedWorkerIds.has(worker.id) ? (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenHelpSupport({
                            tab: 'report_worker',
                            workerId: worker.id,
                          })
                        }
                        title={`Report ${worker.name}`}
                        className="rounded-lg border border-rose-200 bg-rose-50/70 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer"
                      >
                        Report
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setProfileModalWorker(worker)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700 transition-colors cursor-pointer"
                    >
                      Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setWorkerFilter(worker.id);
                        setActiveTab('feedback');
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700 transition-colors cursor-pointer"
                    >
                      View Feedback
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </section>
        ) : (
          <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <h2 className="font-display text-lg font-bold text-slate-900">
              No registered workers match your filter
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
              Only real registered worker accounts are shown here. Try clearing
              your filters or checking another city.
            </p>
            <button
              type="button"
              onClick={clearFeedbackFilters}
              className="mt-5 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
            >
              Show All Workers
            </button>
          </section>
        )}
      </main>

      {/* Write / Edit Review Modal */}
      {reviewTargetBooking ? (
        <WriteReviewModal
          booking={reviewTargetBooking}
          existingReview={getReviewForBooking(reviews, reviewTargetBooking.id)}
          onClose={() => setReviewTargetBooking(null)}
          onSubmit={handleReviewModalSubmit}
        />
      ) : null}

      {profileModalWorker ? (
        <WorkerProfileModal
          worker={profileModalWorker}
          bookings={bookings}
          reviews={reviews}
          onReportWorker={
            onOpenHelpSupport &&
            user.role === 'consumer' &&
            profileModalWorker.id !== user.id &&
            servicedWorkerIds.has(profileModalWorker.id)
              ? (w) => {
                  setProfileModalWorker(null);
                  onOpenHelpSupport({
                    tab: 'report_worker',
                    workerId: w.id,
                  });
                }
              : undefined
          }
          onClose={() => setProfileModalWorker(null)}
        />
      ) : null}
    </div>
  );
}
