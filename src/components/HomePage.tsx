import { useEffect, useMemo, useRef, useState } from 'react';
import { SITE_CONFIG } from '../config/site';
import { doCitiesMatch } from '../data/indianCities';
import {
  HOME_SERVICES,
  PROMO_HIGHLIGHTS,
  QUICK_SEARCH_TERMS,
  SERVICE_CATEGORIES,
  type CategoryId,
  type HomeServiceItem,
  type ServiceCategory,
} from '../data/servicesData';
import type { PlatformSettings } from '../utils/adminStore';
import {
  getAccountSavedAddresses,
  getAvailableWorkersForService,
  isWorkerPubliclyVisible,
  type BookingRecord,
  type BookingStatus,
  type ReviewRecord,
  type SavedAddress,
  type StoredAccount,
  type SupportTicketRecord,
  type SupportTicketStatus,
  type WorkerProfile,
} from '../utils/networkStore';
import { getServiceRatingSummary } from '../utils/reviews';
import type { AuthenticatedUser } from './AuthPage';
import { AppHeader } from './AppHeader';
import { BookingPage } from './BookingPage';
import { CategoryIcon, PromoArtwork, ServiceCardArtwork } from './CategoryIcon';
import { CitySelector } from './CitySelector';
import { HelpSupportPage, type HelpSupportTab } from './HelpSupportPage';
import { MyBookingsPage } from './MyBookingsPage';
import { ServiceWorkersPage } from './ServiceWorkersPage';
import { useSupportNotifications } from './SupportNotificationContext';
import {
  UserProfilePage,
  type ActionResult,
  type ContactInfoUpdate,
  type PersonalDetailsUpdate,
} from './UserProfilePage';
import type { ReviewSubmissionInput } from './WriteReviewModal';

export type InfoDialogKind = 'about' | 'privacy' | 'terms' | 'faq';

type AvailabilityFilter = 'all' | 'available-only';
type SortOption = 'recommended' | 'title-asc' | 'available-first';

const AVAILABILITY_FILTER_OPTIONS: {
  value: AvailabilityFilter;
  label: string;
}[] = [
  { value: 'all', label: 'All Services' },
  { value: 'available-only', label: 'Workers Available Only' },
];

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'recommended', label: 'Essential First' },
  { value: 'available-first', label: 'Available Workers First' },
  { value: 'title-asc', label: 'Name: A to Z' },
];

interface HomePageProps {
  user: AuthenticatedUser;
  account: StoredAccount | null;
  workers: WorkerProfile[];
  bookings: BookingRecord[];
  reviews: ReviewRecord[];
  supportTickets: SupportTicketRecord[];
  supportNavigationRequest?: { ticketId: string; nonce: number } | null;
  categories?: ServiceCategory[];
  services?: HomeServiceItem[];
  platformSettings?: PlatformSettings;
  onConfirmBooking: (booking: BookingRecord) => void;
  onUpdateBookingStatus: (bookingId: string, status: BookingStatus) => void;
  onCancelBooking: (bookingId: string, reason: string) => boolean;
  onRescheduleBooking: (
    bookingId: string,
    newDate: string,
    newTimeSlot: string
  ) => boolean;
  onSubmitReview: (input: ReviewSubmissionInput) => boolean;
  onReplyToReview: (reviewId: string, replyText: string) => boolean;
  onCreateSupportTicket: (ticket: SupportTicketRecord) => boolean;
  onAddSupportFollowUp: (ticketId: string, message: string) => boolean;
  onUpdateSupportTicketStatus: (
    ticketId: string,
    status: SupportTicketStatus,
    resolutionNote?: string
  ) => boolean;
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
  onOpenInfoDialog: (dialog: InfoDialogKind) => void;
}

export function HomePage({
  user,
  account,
  workers,
  bookings,
  reviews,
  supportTickets,
  supportNavigationRequest,
  categories,
  services,
  platformSettings,
  onConfirmBooking,
  onUpdateBookingStatus,
  onCancelBooking,
  onRescheduleBooking,
  onSubmitReview,
  onReplyToReview,
  onCreateSupportTicket,
  onAddSupportFollowUp,
  onUpdateSupportTicketStatus,
  onUpdatePersonalDetails,
  onUpdateContactInfo,
  onSaveAddresses,
  onChangePassword,
  onLogout,
  onOpenInfoDialog,
}: HomePageProps) {
  const [selectedCity, setSelectedCity] = useState<string>(
    user.city && user.city !== 'All Cities' ? user.city : ''
  );
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | 'all'>(
    'all'
  );
  const [availabilityFilter, setAvailabilityFilter] =
    useState<AvailabilityFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('recommended');
  const [isSearchFocused, setIsSearchFocused] = useState<boolean>(false);
  const [selectedService, setSelectedService] =
    useState<HomeServiceItem | null>(null);
  const [selectedWorkerForBooking, setSelectedWorkerForBooking] =
    useState<WorkerProfile | null>(null);
  const [showMyBookingsPage, setShowMyBookingsPage] = useState<boolean>(false);
  const [showProfilePage, setShowProfilePage] = useState<boolean>(false);
  const [helpSupportScope, setHelpSupportScope] = useState<{
    tab: HelpSupportTab;
    bookingId: string;
    workerId: string;
    ticketId?: string;
    nonce?: number;
  } | null>(null);
  const [bookingToast, setBookingToast] = useState<string | null>(null);

  const servicesSectionRef = useRef<HTMLElement | null>(null);
  const supportNotifications = useSupportNotifications();
  const unreadSupportRepliesCount = supportNotifications?.unreadCount ?? 0;

  const openHelpSupportPage = (options?: {
    tab?: HelpSupportTab;
    bookingId?: string;
    workerId?: string;
    ticketId?: string;
    nonce?: number;
  }) => {
    setSelectedService(null);
    setSelectedWorkerForBooking(null);
    setShowMyBookingsPage(false);
    setShowProfilePage(false);
    setHelpSupportScope({
      tab: options?.tab ?? 'contact',
      bookingId: options?.bookingId ?? '',
      workerId: options?.workerId ?? '',
      ticketId: options?.ticketId,
      nonce: options?.nonce,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    if (!supportNavigationRequest) return;
    openHelpSupportPage({
      tab: 'tickets',
      ticketId: supportNavigationRequest.ticketId,
      nonce: supportNavigationRequest.nonce,
    });
  }, [supportNavigationRequest?.nonce]);

  const savedAddresses = useMemo(
    () => getAccountSavedAddresses(account),
    [account]
  );

  const activeCategories = useMemo(
    () => (categories ?? SERVICE_CATEGORIES).filter((c) => c.isActive !== false),
    [categories]
  );

  const activeCategoryIds = useMemo(
    () => new Set(activeCategories.map((c) => c.id)),
    [activeCategories]
  );

  const activeServices = useMemo(
    () =>
      (services ?? HOME_SERVICES).filter(
        (s) => s.isActive !== false && activeCategoryIds.has(s.categoryId)
      ),
    [services, activeCategoryIds]
  );

  const visibleReviews = useMemo(
    () => reviews.filter((r) => !r.isHidden),
    [reviews]
  );

  const requireWorkerApproval = Boolean(
    platformSettings?.requireWorkerApproval
  );

  const categoryMap = useMemo(() => {
    return Object.fromEntries(
      activeCategories.map((cat) => [cat.id, cat])
    ) as Record<CategoryId, ServiceCategory>;
  }, [activeCategories]);

  const categoryCounts = useMemo(() => {
    const counts: Partial<Record<CategoryId, number>> = {};
    for (const service of activeServices) {
      counts[service.categoryId] = (counts[service.categoryId] ?? 0) + 1;
    }
    return counts;
  }, [activeServices]);

  const userBookings = useMemo(
    () =>
      bookings.filter((bk) => bk.customerIdentifier === user.identifier),
    [bookings, user.identifier]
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

  const workersByCategory = useMemo(() => {
    const map: Partial<Record<CategoryId, WorkerProfile[]>> = {};
    for (const cat of activeCategories) {
      map[cat.id] = getAvailableWorkersForService(
        workers,
        selectedCity,
        cat.id,
        requireWorkerApproval
      );
    }
    return map;
  }, [activeCategories, requireWorkerApproval, selectedCity, workers]);

  const totalCityWorkers = useMemo(
    () =>
      workers.filter(
        (w) =>
          w.isAvailable &&
          isWorkerPubliclyVisible(w, requireWorkerApproval) &&
          doCitiesMatch(w.city, selectedCity)
      ).length,
    [requireWorkerApproval, selectedCity, workers]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredServices = useMemo(() => {
    return activeServices.filter((service) => {
      if (
        selectedCategory !== 'all' &&
        service.categoryId !== selectedCategory
      ) {
        return false;
      }

      const availableCount =
        workersByCategory[service.categoryId]?.length ?? 0;
      if (availabilityFilter === 'available-only' && availableCount === 0) {
        return false;
      }

      if (!normalizedQuery) {
        return true;
      }

      const categoryName =
        categoryMap[service.categoryId]?.name.toLowerCase() ?? '';
      return (
        service.title.toLowerCase().includes(normalizedQuery) ||
        categoryName.includes(normalizedQuery) ||
        service.tags.some((tag) => tag.toLowerCase().includes(normalizedQuery))
      );
    });
  }, [
    activeServices,
    availabilityFilter,
    categoryMap,
    normalizedQuery,
    selectedCategory,
    workersByCategory,
  ]);

  const displayedServices = useMemo(() => {
    const items = [...filteredServices];
    switch (sortBy) {
      case 'title-asc':
        return items.sort((a, b) => a.title.localeCompare(b.title));
      case 'available-first':
        return items.sort((a, b) => {
          const countA = workersByCategory[a.categoryId]?.length ?? 0;
          const countB = workersByCategory[b.categoryId]?.length ?? 0;
          return countB - countA;
        });
      case 'recommended':
      default:
        return items.sort(
          (a, b) => Number(Boolean(b.isPopular)) - Number(Boolean(a.isPopular))
        );
    }
  }, [filteredServices, sortBy, workersByCategory]);

  const searchSuggestions = useMemo(() => {
    if (!normalizedQuery) {
      return activeServices.filter((s) => s.isPopular).slice(0, 5);
    }
    return activeServices.filter((service) => {
      const catName = categoryMap[service.categoryId]?.name.toLowerCase() ?? '';
      return (
        service.title.toLowerCase().includes(normalizedQuery) ||
        catName.includes(normalizedQuery) ||
        service.tags.some((tag) => tag.toLowerCase().includes(normalizedQuery))
      );
    }).slice(0, 6);
  }, [activeServices, categoryMap, normalizedQuery]);

  const scrollToServices = () => {
    servicesSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  const handleCategoryClick = (categoryId: CategoryId) => {
    setSelectedCategory((prev) => (prev === categoryId ? 'all' : categoryId));
    scrollToServices();
  };

  const handleQuickSearch = (query: string) => {
    setSearchQuery(query);
    setSelectedCategory('all');
    setIsSearchFocused(false);
    scrollToServices();
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setSelectedCategory('all');
    setAvailabilityFilter('all');
    setSortBy('recommended');
  };

  const handleOpenService = (service: HomeServiceItem) => {
    setSelectedService(service);
    setSelectedWorkerForBooking(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenPromo = (serviceId: string, categoryId: CategoryId) => {
    const match = activeServices.find((item) => item.id === serviceId);
    if (match) {
      handleOpenService(match);
      return;
    }
    setSelectedCategory(categoryId);
    scrollToServices();
  };

  const handleConfirmBookingWrapper = (newRecord: BookingRecord) => {
    onConfirmBooking(newRecord);
    setBookingToast(
      `Booking request ${newRecord.id} sent to ${newRecord.workerName} for ${newRecord.serviceTitle} on ${newRecord.formattedDate} (${newRecord.timeSlot}).`
    );
  };

  const hasActiveFilter =
    Boolean(normalizedQuery) ||
    selectedCategory !== 'all' ||
    availabilityFilter !== 'all' ||
    sortBy !== 'recommended';

  const displayName = user.name || user.identifier;

  if (helpSupportScope) {
    return (
      <HelpSupportPage
          key={`${helpSupportScope.tab}-${helpSupportScope.bookingId}-${helpSupportScope.workerId}-${helpSupportScope.ticketId ?? ''}-${helpSupportScope.nonce ?? 0}`}
          user={user}
          account={account}
          selectedCity={selectedCity}
          workers={workers}
          bookings={bookings}
          tickets={supportTickets}
          initialTab={helpSupportScope.tab}
          initialBookingId={helpSupportScope.bookingId}
          initialWorkerId={helpSupportScope.workerId}
          initialTicketId={helpSupportScope.ticketId}
          onBack={() => setHelpSupportScope(null)}
          onOpenMyBookings={() => {
            setHelpSupportScope(null);
            setShowMyBookingsPage(true);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenProfile={
            account
              ? () => {
                  setHelpSupportScope(null);
                  setShowProfilePage(true);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              : undefined
          }
          onLogout={onLogout}
          onCreateTicket={onCreateSupportTicket}
          onAddFollowUp={onAddSupportFollowUp}
          onUpdateTicketStatus={onUpdateSupportTicketStatus}
        />
    );
  }

  if (showProfilePage && account) {
    return (
      <UserProfilePage
        account={account}
        bookingsCount={userBookings.length}
        onBack={() => setShowProfilePage(false)}
        onOpenMyBookings={() => {
          setShowProfilePage(false);
          setShowMyBookingsPage(true);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenHelpSupport={() => openHelpSupportPage({ tab: 'contact' })}
        onLogout={onLogout}
        onUpdatePersonalDetails={(accountId, updates) => {
          onUpdatePersonalDetails(accountId, updates);
          if (updates.city) {
            setSelectedCity(updates.city);
          }
        }}
        onUpdateContactInfo={onUpdateContactInfo}
        onSaveAddresses={onSaveAddresses}
        onChangePassword={onChangePassword}
      />
    );
  }

  if (showMyBookingsPage) {
    return (
      <MyBookingsPage
        user={user}
        bookings={userBookings}
        workers={workers}
        reviews={reviews}
        onBack={() => setShowMyBookingsPage(false)}
        onOpenProfile={
          account
            ? () => {
                setShowMyBookingsPage(false);
                setShowProfilePage(true);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            : undefined
        }
        onOpenHelpSupport={(options) => openHelpSupportPage(options)}
        onLogout={onLogout}
        onUpdateBookingStatus={onUpdateBookingStatus}
        onCancelBooking={onCancelBooking}
        onRescheduleBooking={onRescheduleBooking}
        onSubmitReview={onSubmitReview}
        onReplyToReview={onReplyToReview}
      />
    );
  }

  if (selectedService) {
    const availableForSelected =
      workersByCategory[selectedService.categoryId] ?? [];

    if (!selectedWorkerForBooking) {
      return (
        <ServiceWorkersPage
          key={`${selectedService.id}-${selectedCity}`}
          service={selectedService}
          category={categoryMap[selectedService.categoryId]}
          categoryMap={categoryMap}
          city={selectedCity}
          availableWorkers={availableForSelected}
          allWorkers={workers}
          bookings={bookings}
          reviews={visibleReviews}
          bookingsCount={userBookings.length}
          onCityChange={setSelectedCity}
          onSelectWorker={(worker) => {
            setSelectedWorkerForBooking(worker);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onBack={() => {
            setSelectedService(null);
            setSelectedWorkerForBooking(null);
          }}
          onOpenMyBookings={() => {
            setSelectedService(null);
            setSelectedWorkerForBooking(null);
            setShowMyBookingsPage(true);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      );
    }

    return (
      <BookingPage
        key={`${selectedService.id}-${selectedWorkerForBooking.id}`}
        service={selectedService}
        category={categoryMap[selectedService.categoryId]}
        city={selectedCity}
        user={user}
        customerPhone={account?.phone}
        customerEmail={account?.email}
        availableWorkers={availableForSelected}
        allWorkers={workers}
        requireWorkerApproval={requireWorkerApproval}
        initialWorkerId={selectedWorkerForBooking.id}
        bookings={bookings}
        reviews={visibleReviews}
        savedAddresses={savedAddresses}
        bookingsCount={userBookings.length}
        onCityChange={setSelectedCity}
        onBack={() => {
          setSelectedWorkerForBooking(null);
          setSelectedService(null);
        }}
        onBackToWorkers={() => {
          setSelectedWorkerForBooking(null);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenMyBookings={() => {
          setSelectedWorkerForBooking(null);
          setSelectedService(null);
          setShowMyBookingsPage(true);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onSaveNewAddress={
          account
            ? (newAddrInput) => {
                const newEntry: SavedAddress = {
                  ...newAddrInput,
                  id: `ADDR-${Date.now().toString(36).toUpperCase()}`,
                };
                onSaveAddresses(account.id, [...savedAddresses, newEntry]);
              }
            : undefined
        }
        onConfirmBooking={handleConfirmBookingWrapper}
      />
    );
  }

  return (
    <div className="min-h-dvh flex flex-col bg-slate-50/40 text-slate-900">
      {/* Hero Banner with Integrated Signed-In Navigation */}
      <section className="relative bg-[#1b1a17] text-white pb-22 sm:pb-36 overflow-visible">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_85%_80%_at_30%_25%,rgba(120,104,78,0.42),rgba(24,25,28,0.92)_68%,#121316_100%)]" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/35 to-black/70" />
        </div>

        {/* Top Navbar */}
        <AppHeader
          variant="dark"
          navItems={[
            {
              id: 'bookings',
              label: 'My Bookings',
              badgeCount: userBookings.length,
              badgeTone: 'blue',
              onClick: () => {
                setShowMyBookingsPage(true);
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
              onClick: () =>
                openHelpSupportPage({
                  tab: unreadSupportRepliesCount > 0 ? 'tickets' : 'contact',
                }),
            },
          ]}
          profile={
            account
              ? {
                  displayName,
                  roleLabel: 'Resident',
                  onClick: () => {
                    setShowProfilePage(true);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  },
                }
              : undefined
          }
          onLogout={onLogout}
          logoutVariant="translucent"
        />

        {/* Hero Centerpiece: Breadcrumb, Headline, All-India City Selector + Search */}
        <div className="relative z-30 mx-auto max-w-4xl px-4 sm:px-6 pt-6 sm:pt-14 text-center">
          <p className="text-xs sm:text-sm font-medium text-white/75 tracking-wide">
            Home / <span className="text-white">{selectedCity || 'Select city'}</span>
          </p>

          <h1 className="mt-2.5 sm:mt-3 font-display text-2xl xs:text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
            Everyday neighborhood help.
          </h1>

          {/* City Selector + Search Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setIsSearchFocused(false);
              scrollToServices();
            }}
            className="mt-6 sm:mt-7 mx-auto max-w-3xl flex flex-col sm:flex-row items-stretch gap-3"
          >
            {/* Searchable All-India City Dropdown */}
            <div className="relative sm:w-64 shrink-0">
              <label htmlFor="city-select" className="sr-only">
                Select city in India
              </label>
              <CitySelector
                id="city-select"
                value={selectedCity}
                onChange={setSelectedCity}
                variant="hero"
              />
            </div>

            {/* Search Services Input + Live Suggestions Dropdown */}
            <div className="relative flex-1">
              <label htmlFor="service-search" className="sr-only">
                Search for services
              </label>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              >
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
              </span>
              <input
                id="service-search"
                type="text"
                value={searchQuery}
                onFocus={() => setIsSearchFocused(true)}
                onBlur={() => {
                  setTimeout(() => setIsSearchFocused(false), 160);
                }}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                }}
                placeholder="Search services (e.g. Plumber, Electrician, Carpenter, Cook)"
                className="h-12 w-full rounded-lg bg-white pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 shadow-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md px-1.5 py-0.5 text-xs font-semibold text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  ✕
                </button>
              ) : null}

              {/* Autocomplete Dropdown */}
              {isSearchFocused && (
                <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 max-h-72 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 text-left shadow-2xl">
                  <div className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {normalizedQuery
                      ? 'Matching Services'
                      : 'Essential Daily Services'}
                  </div>
                  {searchSuggestions.length > 0 ? (
                    <ul className="divide-y divide-slate-100">
                      {searchSuggestions.map((item) => {
                        const availableCount =
                          workersByCategory[item.categoryId]?.length ?? 0;
                        return (
                          <li key={item.id}>
                            <button
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => {
                                setIsSearchFocused(false);
                                handleOpenService(item);
                              }}
                              className="w-full flex items-center justify-between gap-3 rounded-lg px-2.5 py-2.5 sm:py-2 text-sm text-slate-700 hover:bg-blue-50/70 hover:text-blue-700 transition-colors cursor-pointer"
                            >
                              <div className="min-w-0">
                                <div className="font-medium truncate">
                                  {item.title}
                                </div>
                                <div className="text-xs text-slate-500 truncate">
                                  {categoryMap[item.categoryId]?.name}
                                </div>
                              </div>
                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                  availableCount > 0
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {availableCount > 0
                                  ? `${availableCount} available`
                                  : 'No worker'}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="px-2.5 py-3 text-sm text-slate-500">
                      No matching services found for &ldquo;{searchQuery}&rdquo;.
                    </p>
                  )}
                </div>
              )}
            </div>
          </form>

          {/* Popular Quick-Search Links */}
          <div className="mt-3.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs sm:text-sm text-white/85">
            {QUICK_SEARCH_TERMS.map((term, idx) => (
              <span key={term.label} className="inline-flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleQuickSearch(term.query)}
                  className="underline underline-offset-3 decoration-white/60 hover:text-white hover:decoration-white transition-colors cursor-pointer"
                >
                  {term.label}
                </button>
                {idx < QUICK_SEARCH_TERMS.length - 1 && (
                  <span aria-hidden="true" className="text-white/50">
                    ,
                  </span>
                )}
              </span>
            ))}
            <span className="text-white/70">etc.</span>
          </div>
        </div>
      </section>

      {/* Overlapping Floating Service Categories Card */}
      <section
        aria-label="Essential Everyday Service Categories"
        className="relative z-20 mx-auto w-full max-w-6xl xl:max-w-7xl px-3.5 xs:px-4 sm:px-6 lg:px-8 -mt-12 sm:-mt-20"
      >
        <div className="rounded-xl sm:rounded-2xl border border-slate-200/80 bg-white px-2.5 xs:px-3.5 py-3.5 sm:px-5 sm:py-6 lg:px-6 lg:py-7 shadow-xl shadow-slate-900/10">
          <div className="no-scrollbar grid grid-rows-2 grid-flow-col auto-cols-[96px] xs:auto-cols-[108px] gap-1.5 overflow-x-auto pb-1 sm:grid-rows-none sm:grid-flow-row sm:grid-cols-4 lg:grid-cols-8 sm:gap-2.5 lg:gap-3 sm:overflow-visible sm:pb-0">
            {activeCategories.map((category) => {
              const isSelected = selectedCategory === category.id;
              return (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => handleCategoryClick(category.id)}
                  aria-pressed={isSelected}
                  className={`group flex flex-col items-center rounded-xl p-1.5 sm:p-2 lg:p-2.5 text-center transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-blue-50/90 ring-2 ring-blue-600 shadow-xs'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  <span
                    className={`inline-flex h-9 w-9 sm:h-11 sm:w-11 lg:h-12 lg:w-12 items-center justify-center rounded-xl sm:rounded-2xl transition-transform group-hover:-translate-y-0.5 ${category.accentBg}`}
                  >
                    <CategoryIcon
                      categoryId={category.id}
                      className="h-6 w-6 sm:h-8 sm:w-8 lg:h-9 lg:w-9"
                    />
                  </span>
                  <span
                    className={`mt-1.5 sm:mt-2 text-[10px] xs:text-[11px] sm:text-xs font-medium leading-tight line-clamp-2 ${
                      isSelected
                        ? 'text-blue-700 font-semibold'
                        : 'text-slate-700'
                    }`}
                  >
                    {category.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Content Container */}
      <main className="flex-1 mx-auto w-full max-w-6xl xl:max-w-7xl px-3.5 xs:px-4 sm:px-6 lg:px-8 py-6 sm:py-10 lg:py-12 space-y-6 sm:space-y-9 lg:space-y-10">
        {platformSettings?.maintenanceMode && (
          <div
            role="status"
            className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs sm:text-sm font-medium text-amber-900"
          >
            <strong>Platform Notice:</strong> {platformSettings.maintenanceMessage}
          </div>
        )}

        {/* Booking Confirmation Banner */}
        {bookingToast && (
          <div
            role="status"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
          >
            <div className="flex items-center gap-2 font-medium">
              <span aria-hidden="true" className="text-emerald-600 font-bold">
                ✓
              </span>
              <span>{bookingToast}</span>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setShowMyBookingsPage(true);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="font-semibold text-emerald-800 underline underline-offset-4 hover:text-emerald-950 cursor-pointer"
              >
                View My Bookings
              </button>
              <button
                type="button"
                onClick={() => setBookingToast(null)}
                aria-label="Dismiss notification"
                className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
              >
                ✕
              </button>
            </div>
          </div>
        )}

        {/* Featured Everyday Highlights Strip (4 Promo Cards without pricing) */}
        <section aria-label="Essential Everyday Services">
          <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
            {PROMO_HIGHLIGHTS.map((promo) => (
              <button
                key={promo.id}
                type="button"
                onClick={() => handleOpenPromo(promo.serviceId, promo.categoryId)}
                className={`group relative overflow-hidden rounded-xl lg:rounded-2xl bg-gradient-to-br ${promo.bgClass} p-3.5 sm:p-4 lg:p-5 text-left text-white shadow-md hover:shadow-xl hover:-translate-y-0.5 transition-all cursor-pointer flex items-stretch justify-between min-h-[112px] xs:min-h-[124px] sm:min-h-[140px] lg:min-h-[156px]`}
              >
                <div className="relative z-10 flex flex-col justify-between max-w-[68%] sm:max-w-[65%]">
                  <div>
                    <h2 className="font-display text-sm sm:text-base lg:text-[17px] font-bold leading-snug">
                      {promo.title}
                    </h2>
                    <p className="mt-1 text-[11px] sm:text-xs font-medium text-white/85">
                      {promo.highlightTag}
                    </p>
                  </div>
                  <span className="mt-3 sm:mt-4 inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-white/90 group-hover:underline underline-offset-4">
                    <span>{promo.subtitle}</span>
                    <span aria-hidden="true">→</span>
                  </span>
                </div>
                <div className="w-16 sm:w-20 lg:w-24 shrink-0 self-end -mr-2 -mb-2 opacity-95 transition-transform group-hover:scale-105">
                  <PromoArtwork promoId={promo.id} />
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Browse Services Section */}
        <section
          ref={servicesSectionRef}
          aria-labelledby="browse-services-heading"
          className="scroll-mt-8"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4">
            <div>
              <h2
                id="browse-services-heading"
                className="font-display text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-slate-900"
              >
                Essential Daily Services
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-600">
                Showing {displayedServices.length} of {activeServices.length}{' '}
                {selectedCity ? (
                  <>
                    services in{' '}
                    <strong className="text-slate-900">{selectedCity}</strong>
                  </>
                ) : (
                  'services — select a city above'
                )}{' '}
                ·{' '}
                {totalCityWorkers > 0 ? (
                  <span className="font-semibold text-emerald-700">
                    {totalCityWorkers} registered{' '}
                    {totalCityWorkers === 1 ? 'worker' : 'workers'} available
                  </span>
                ) : (
                  <span className="font-semibold text-slate-700">
                    No worker available in this city yet
                  </span>
                )}
              </p>
            </div>

            {hasActiveFilter ? (
              <button
                type="button"
                onClick={handleClearFilters}
                className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 sm:px-3.5 py-1.5 sm:py-2 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors cursor-pointer"
              >
                <span>Clear all filters</span>
                <span aria-hidden="true">✕</span>
              </button>
            ) : null}
          </div>

          {/* Search, Availability & Category Controls (Zero Price Controls) */}
          <div className="mt-4 sm:mt-5 rounded-xl sm:rounded-2xl border border-slate-200/90 bg-white p-3 sm:p-4 shadow-2xs space-y-3 sm:space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-2.5 sm:gap-3">
              {/* Inline Search Services */}
              <div className="relative sm:col-span-2 md:col-span-6">
                <label htmlFor="browse-service-search" className="sr-only">
                  Search services
                </label>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                >
                  <svg
                    className="h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="11" cy="11" r="8" />
                    <path d="m21 21-4.3-4.3" />
                  </svg>
                </span>
                <input
                  id="browse-service-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search services (e.g. Plumber, Carpenter, Electrician, Cook)"
                  className="h-9 sm:h-10 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-9 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear service search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md px-1.5 py-0.5 text-xs font-semibold text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
                  >
                    ✕
                  </button>
                ) : null}
              </div>

              {/* Worker Availability Filter */}
              <div className="md:col-span-3">
                <label htmlFor="availability-filter" className="sr-only">
                  Filter by worker availability
                </label>
                <select
                  id="availability-filter"
                  value={availabilityFilter}
                  onChange={(e) =>
                    setAvailabilityFilter(e.target.value as AvailabilityFilter)
                  }
                  className="h-9 sm:h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs sm:text-sm font-medium text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 cursor-pointer"
                >
                  {AVAILABILITY_FILTER_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Sort By */}
              <div className="md:col-span-3">
                <label htmlFor="sort-services" className="sr-only">
                  Sort services
                </label>
                <select
                  id="sort-services"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="h-9 sm:h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs sm:text-sm font-medium text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 cursor-pointer"
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      Sort: {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Service Category Filter Pills */}
            <div className="no-scrollbar flex items-center gap-1.5 sm:gap-2 overflow-x-auto pt-0.5 pb-0.5">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`shrink-0 rounded-full px-2.5 sm:px-3.5 py-1 sm:py-1.5 text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer ${
                  selectedCategory === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                All Services ({activeServices.length})
              </button>
              {activeCategories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => setSelectedCategory(category.id)}
                  className={`shrink-0 rounded-full px-2.5 sm:px-3.5 py-1 sm:py-1.5 text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer ${
                    selectedCategory === category.id
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                  }`}
                >
                  {category.name} ({categoryCounts[category.id] ?? 0})
                </button>
              ))}
            </div>
          </div>

          {/* Service Cards Grid */}
          {displayedServices.length > 0 ? (
            <div className="mt-5 sm:mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-5 lg:gap-6">
              {displayedServices.map((service) => {
                const category = categoryMap[service.categoryId];
                const availableWorkers =
                  workersByCategory[service.categoryId] ?? [];
                const hasWorker = availableWorkers.length > 0;
                const serviceSummary = getServiceRatingSummary(
                  visibleReviews,
                  service.id
                );
                const cardGradient =
                  service.cardBgClass ??
                  category?.bgClass ??
                  'from-[#0369a1] to-[#075985]';

                return (
                  <article
                    key={service.id}
                    onClick={() => handleOpenService(service)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleOpenService(service);
                      }
                    }}
                    className={`group relative overflow-hidden rounded-xl lg:rounded-2xl bg-gradient-to-br ${cardGradient} p-3.5 sm:p-4 lg:p-5 text-left text-white shadow-md hover:shadow-xl hover:-translate-y-0.5 transition-all cursor-pointer flex items-stretch justify-between min-h-[126px] sm:min-h-[152px] lg:min-h-[168px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600`}
                  >
                    <div className="relative z-10 flex flex-col justify-between max-w-[70%] sm:max-w-[66%]">
                      <div>
                        <h3 className="font-display text-sm sm:text-base lg:text-[17px] font-bold leading-snug text-white">
                          {service.title}
                        </h3>
                        <p className="mt-1 sm:mt-1.5 text-[11px] sm:text-xs font-medium text-white/85 leading-relaxed line-clamp-2">
                          {service.tagline}
                        </p>

                        <div className="mt-2 sm:mt-2.5 flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2 sm:px-2.5 py-0.5 text-[10px] sm:text-[11px] font-semibold text-white backdrop-blur-xs">
                            <span
                              aria-hidden="true"
                              className={`h-1.5 w-1.5 rounded-full ${
                                hasWorker ? 'bg-emerald-300' : 'bg-white/50'
                              }`}
                            />
                            {hasWorker
                              ? `${availableWorkers.length} ${
                                  availableWorkers.length === 1
                                    ? 'worker'
                                    : 'workers'
                                }`
                              : '0 workers'}
                          </span>

                          {serviceSummary.averageRating !== null ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold text-white">
                              <span aria-hidden="true" className="text-amber-300">
                                ★
                              </span>
                              <span>{serviceSummary.averageRating.toFixed(1)}</span>
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <span className="mt-3 sm:mt-4 inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-white/95 group-hover:underline underline-offset-4">
                        <span>{category?.shortLabel ?? 'Service'}</span>
                        <span aria-hidden="true">→</span>
                      </span>
                    </div>

                    <div className="w-16 sm:w-20 lg:w-24 shrink-0 self-end -mr-2 -mb-2 opacity-95 transition-transform group-hover:scale-105">
                      <ServiceCardArtwork
                        categoryId={service.categoryId}
                        serviceId={service.id}
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="mt-6 sm:mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-6 sm:p-10 text-center">
              <p className="font-display text-base sm:text-lg font-bold text-slate-900">
                {availabilityFilter === 'available-only' && totalCityWorkers === 0
                  ? selectedCity
                    ? `No worker available in ${selectedCity}`
                    : 'Please select a city above'
                  : `No services match your current filters${
                      searchQuery.trim() ? ` for "${searchQuery.trim()}"` : ''
                    }`}
              </p>
              <p className="mt-1.5 text-xs sm:text-sm text-slate-600">
                {availabilityFilter === 'available-only' && totalCityWorkers === 0
                  ? 'No workers are currently registered and available in this city. Switch back to All Services or choose another Indian city.'
                  : 'Try adjusting the category, availability filter, or search keyword.'}
              </p>
              <button
                type="button"
                onClick={handleClearFilters}
                className="mt-5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
              >
                Show All Services
              </button>
            </div>
          )}
        </section>
      </main>

      {/* Clean Footer */}
      <footer className="border-t border-slate-200/80 bg-white">
        <div className="mx-auto max-w-6xl xl:max-w-7xl px-3.5 xs:px-4 sm:px-6 lg:px-8 py-7 sm:py-10">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-slate-600">
              {!SITE_CONFIG.contactEmail && !SITE_CONFIG.contactPhone ? (
                <span className="font-semibold text-slate-900">
                  {SITE_CONFIG.brandName}
                </span>
              ) : null}
              {SITE_CONFIG.contactEmail ? (
                <a
                  href={`mailto:${SITE_CONFIG.contactEmail}`}
                  className="hover:text-blue-600 transition-colors"
                >
                  {SITE_CONFIG.contactEmail}
                </a>
              ) : null}
              {SITE_CONFIG.contactPhone ? (
                <a
                  href={`tel:${SITE_CONFIG.contactPhone.replace(/\s+/g, '')}`}
                  className="hover:text-blue-600 transition-colors"
                >
                  {SITE_CONFIG.contactPhone}
                </a>
              ) : null}
            </div>

            <nav
              aria-label="Footer Navigation"
              className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-slate-600"
            >
              <button
                type="button"
                onClick={() => onOpenInfoDialog('about')}
                className="py-0.5 hover:text-blue-600 transition-colors cursor-pointer"
              >
                About Us
              </button>
              <button
                type="button"
                onClick={() => onOpenInfoDialog('privacy')}
                className="py-0.5 hover:text-blue-600 transition-colors cursor-pointer"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => onOpenInfoDialog('terms')}
                className="py-0.5 hover:text-blue-600 transition-colors cursor-pointer"
              >
                Terms &amp; Conditions
              </button>
              <button
                type="button"
                onClick={() => openHelpSupportPage({ tab: 'contact' })}
                className="py-0.5 hover:text-blue-600 transition-colors cursor-pointer"
              >
                Contact Support
              </button>
              <button
                type="button"
                onClick={() => openHelpSupportPage({ tab: 'complaint' })}
                className="py-0.5 hover:text-blue-600 transition-colors cursor-pointer"
              >
                Raise Complaints
              </button>
              <button
                type="button"
                onClick={() => openHelpSupportPage({ tab: 'report_worker' })}
                className="py-0.5 hover:text-rose-600 transition-colors cursor-pointer"
              >
                Report Workers
              </button>
            </nav>
          </div>

          <div className="mt-6 sm:mt-8 border-t border-slate-200/70 pt-5 sm:pt-6 text-center sm:text-left text-xs text-slate-500">
            © {SITE_CONFIG.copyrightYear} {SITE_CONFIG.brandName}. All worker
            listings reflect real registered providers only — no demo or proxy
            workers are shown.
          </div>
        </div>
      </footer>
    </div>
  );
}
