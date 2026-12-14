import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  doCitiesMatch,
  formatIndianCity,
  INDIAN_CITIES,
  parseCityLabel,
} from '../data/indianCities';
import { searchIndianPincodeDirectory } from '../utils/pincodeLookup';
import type { HomeServiceItem, ServiceCategory } from '../data/servicesData';
import {
  TIME_SLOT_OPTIONS,
  formatReadableDate,
  getActiveBookingsForWorkerDateSlot,
  getQuickDates,
  getWorkerDateAvailability,
  isBookingSlotInPast,
  isSlotEnabledForWorker,
  toLocalDateInputValue,
} from '../utils/bookingSchedule';
import {
  getAvailableWorkersForService,
  type BookingRecord,
  type ReviewRecord,
  type SavedAddress,
  type WorkerProfile,
} from '../utils/networkStore';
import {
  getServiceRatingSummary,
  getWorkerRatingSummary,
} from '../utils/reviews';
import type { AuthenticatedUser } from './AuthPage';
import { AppHeader } from './AppHeader';
import { CitySelector } from './CitySelector';
import { FeedbackInspectModal } from './FeedbackInspectModal';
import { StarRatingDisplay } from './StarRating';
import { WorkerProfileModal } from './WorkerProfileModal';

interface BookingPageProps {
  service: HomeServiceItem;
  category?: ServiceCategory;
  city: string;
  user: AuthenticatedUser;
  customerPhone?: string;
  customerEmail?: string;
  availableWorkers: WorkerProfile[];
  allWorkers?: WorkerProfile[];
  requireWorkerApproval?: boolean;
  initialWorkerId?: string;
  bookings?: BookingRecord[];
  reviews: ReviewRecord[];
  savedAddresses?: SavedAddress[];
  bookingsCount: number;
  onCityChange?: (city: string) => void;
  onBack: () => void;
  onBackToWorkers?: () => void;
  onOpenMyBookings: () => void;
  onSaveNewAddress?: (address: Omit<SavedAddress, 'id'>) => void;
  onConfirmBooking: (booking: BookingRecord) => void;
}

function doesLocationMatchArea(locationText: string, area: string): boolean {
  const loc = locationText.trim().toLowerCase();
  const target = area.trim().toLowerCase();
  if (!loc || !target) return false;
  return loc.includes(target) || (loc.length >= 3 && target.includes(loc));
}

function detectCityFromLocationInput(
  rawText: string,
  currentCity: string
): string | null {
  const trimmed = rawText.trim();
  if (trimmed.length < 3) return null;

  const lowerFull = trimmed.toLowerCase();
  const parsedCurrent = parseCityLabel(currentCity);
  const currentCityName = parsedCurrent.locality.toLowerCase();
  const currentDistrictName = parsedCurrent.district.toLowerCase();

  const pinMatch = trimmed.match(/\b([1-9]\d{5})\b/);
  if (pinMatch) {
    const detectedPin = pinMatch[1];
    if (parsedCurrent.pincode === detectedPin) {
      return null;
    }
    const dirMatches = searchIndianPincodeDirectory(detectedPin, 1).cities;
    if (dirMatches.length > 0) {
      return formatIndianCity(dirMatches[0]);
    }
  }

  for (const entry of INDIAN_CITIES) {
    const label = formatIndianCity(entry);
    if (lowerFull.includes(label.toLowerCase())) {
      return label;
    }
  }

  const segments = trimmed
    .split(',')
    .map((seg) => seg.trim().toLowerCase())
    .filter((seg) => seg.length >= 3);

  if (
    (currentCityName && segments.includes(currentCityName)) ||
    (currentDistrictName && segments.includes(currentDistrictName))
  ) {
    return null;
  }

  for (let i = segments.length - 1; i >= 0; i -= 1) {
    const seg = segments[i];
    const matched = INDIAN_CITIES.find(
      (entry) =>
        entry.name.toLowerCase() === seg ||
        entry.aliases?.some((alias) => alias.toLowerCase() === seg)
    );
    if (matched) {
      return formatIndianCity(matched);
    }
  }

  const currentEscaped = currentCityName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const currentDistrictEscaped = currentDistrictName.replace(
    /[.*+?^${}()|[\]\\]/g,
    '\\$&'
  );
  if (
    (currentCityName &&
      new RegExp(`\\b${currentEscaped}\\b`, 'i').test(lowerFull)) ||
    (currentDistrictName &&
      new RegExp(`\\b${currentDistrictEscaped}\\b`, 'i').test(lowerFull))
  ) {
    return null;
  }

  const words = lowerFull
    .replace(/[^a-z\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const candidates: string[] = [];
  if (words.length >= 2) {
    candidates.push(words.slice(-2).join(' '));
  }
  if (words.length >= 1 && words[words.length - 1].length >= 4) {
    candidates.push(words[words.length - 1]);
  }

  for (const candidate of candidates) {
    const matched = INDIAN_CITIES.find(
      (entry) =>
        entry.name.toLowerCase() === candidate ||
        entry.aliases?.some((alias) => alias.toLowerCase() === candidate)
    );
    if (matched) {
      return formatIndianCity(matched);
    }
  }

  return null;
}

interface BookingFormErrors {
  worker?: string;
  date?: string;
  timeSlot?: string;
  location?: string;
}

interface SlotAvailabilityResult {
  enabled: boolean;
  isPast: boolean;
  alreadyBooked: boolean;
  reason?: string;
}

function evaluateSlotAvailability(
  worker: WorkerProfile | undefined,
  dateIso: string,
  slotId: string,
  slotLabel: string,
  bookings: BookingRecord[],
  now: Date
): SlotAvailabilityResult {
  if (isBookingSlotInPast(dateIso, slotLabel, now)) {
    return {
      enabled: false,
      isPast: true,
      alreadyBooked: false,
      reason: 'Time passed',
    };
  }
  if (!worker) {
    return { enabled: true, isPast: false, alreadyBooked: false };
  }
  if (!isSlotEnabledForWorker(worker, slotId)) {
    return {
      enabled: false,
      isPast: false,
      alreadyBooked: false,
      reason: 'Outside worker hours',
    };
  }
  const conflicts = getActiveBookingsForWorkerDateSlot(
    bookings,
    worker.id,
    dateIso,
    slotLabel
  );
  if (conflicts.length > 0) {
    return {
      enabled: false,
      isPast: false,
      alreadyBooked: true,
      reason: 'Already booked',
    };
  }
  return { enabled: true, isPast: false, alreadyBooked: false };
}

function findFirstEnabledSlotLabel(
  worker: WorkerProfile | undefined,
  dateIso: string,
  bookings: BookingRecord[],
  now: Date
): string {
  const first = TIME_SLOT_OPTIONS.find(
    (slot) =>
      evaluateSlotAvailability(
        worker,
        dateIso,
        slot.id,
        slot.label,
        bookings,
        now
      ).enabled
  );
  return first?.label ?? '';
}

export function BookingPage({
  service,
  category,
  city,
  user,
  customerPhone,
  customerEmail,
  availableWorkers,
  allWorkers,
  requireWorkerApproval = false,
  initialWorkerId,
  bookings = [],
  reviews,
  savedAddresses = [],
  bookingsCount,
  onCityChange,
  onBack,
  onBackToWorkers,
  onOpenMyBookings,
  onSaveNewAddress,
  onConfirmBooking,
}: BookingPageProps) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const quickDates = useMemo(() => getQuickDates(now), [now]);
  const todayIso = toLocalDateInputValue(now);

  const [activeCity, setActiveCity] = useState<string>(city);

  useEffect(() => {
    setActiveCity(city);
  }, [city]);

  const [serviceLocation, setServiceLocation] = useState<string>(() => {
    const initialDefault =
      savedAddresses.find((a) => doCitiesMatch(a.city, city) && a.isDefault) ??
      savedAddresses.find((a) => doCitiesMatch(a.city, city)) ??
      null;
    return initialDefault?.addressLine ?? '';
  });

  const workersInCity = useMemo(() => {
    if (allWorkers) {
      return getAvailableWorkersForService(
        allWorkers,
        activeCity,
        service.categoryId,
        requireWorkerApproval
      );
    }
    if (activeCity === city) {
      return availableWorkers;
    }
    return availableWorkers.filter((w) => doCitiesMatch(w.city, activeCity));
  }, [
    activeCity,
    allWorkers,
    availableWorkers,
    city,
    requireWorkerApproval,
    service.categoryId,
  ]);

  const { workerLocationAssessments, eligibleWorkers, anyRestrictedWorkerMatched } =
    useMemo(() => {
      const trimmedLoc = serviceLocation.trim();
      const restrictedMatches =
        trimmedLoc.length > 0 &&
        workersInCity.some(
          (w) =>
            w.serviceAreas.length > 0 &&
            w.serviceAreas.some((area) => doesLocationMatchArea(trimmedLoc, area))
        );

      const assessments = workersInCity.map((worker) => {
        const matchedArea =
          trimmedLoc.length > 0
            ? worker.serviceAreas.find((area) =>
                doesLocationMatchArea(trimmedLoc, area)
              ) ?? null
            : null;
        const hasAreaRestrictions = worker.serviceAreas.length > 0;
        const isLocationEligible =
          !restrictedMatches || !hasAreaRestrictions || Boolean(matchedArea);

        return {
          worker,
          matchedArea,
          hasAreaRestrictions,
          isLocationEligible,
          locationReason: !isLocationEligible
            ? `Serves ${worker.serviceAreas.slice(0, 3).join(', ')}`
            : undefined,
        };
      });

      const sorted = [...assessments].sort(
        (a, b) =>
          Number(b.isLocationEligible) - Number(a.isLocationEligible) ||
          Number(Boolean(b.matchedArea)) - Number(Boolean(a.matchedArea))
      );

      return {
        workerLocationAssessments: sorted,
        eligibleWorkers: sorted
          .filter((item) => item.isLocationEligible)
          .map((item) => item.worker),
        anyRestrictedWorkerMatched: restrictedMatches,
      };
    }, [serviceLocation, workersInCity]);

  const otherCitiesWithWorkers = useMemo(() => {
    const source = allWorkers ?? availableWorkers;
    const counts = new Map<string, number>();
    for (const worker of source) {
      if (
        !worker.isAvailable ||
        worker.isBlocked ||
        worker.workerApprovalStatus === 'Rejected' ||
        (requireWorkerApproval && worker.workerApprovalStatus !== 'Approved') ||
        !worker.serviceCategoryIds.includes(service.categoryId) ||
        doCitiesMatch(worker.city, activeCity)
      ) {
        continue;
      }
      counts.set(worker.city, (counts.get(worker.city) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([cityName, count]) => ({ city: cityName, count }))
      .sort((a, b) => b.count - a.count || a.city.localeCompare(b.city));
  }, [
    activeCity,
    allWorkers,
    availableWorkers,
    requireWorkerApproval,
    service.categoryId,
  ]);

  const initialWorker = useMemo(() => {
    if (
      initialWorkerId &&
      eligibleWorkers.some((w) => w.id === initialWorkerId)
    ) {
      return eligibleWorkers.find((w) => w.id === initialWorkerId);
    }
    return eligibleWorkers[0];
  }, [eligibleWorkers, initialWorkerId]);

  const [selectedWorkerId, setSelectedWorkerId] = useState<string>(
    () => initialWorker?.id ?? ''
  );
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [selectedSlot, setSelectedSlot] = useState<string>(() =>
    findFirstEnabledSlotLabel(initialWorker, todayIso, bookings, now)
  );
  const [saveEnteredAddress, setSaveEnteredAddress] = useState<boolean>(false);
  const [newAddressLabel, setNewAddressLabel] = useState<string>('Home');
  const [specialInstructions, setSpecialInstructions] = useState<string>('');
  const [errors, setErrors] = useState<BookingFormErrors>({});
  const [hasSubmitted, setHasSubmitted] = useState<boolean>(false);
  const [confirmedBooking, setConfirmedBooking] =
    useState<BookingRecord | null>(null);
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

  useEffect(() => {
    if (eligibleWorkers.length === 0) {
      if (selectedWorkerId !== '') {
        setSelectedWorkerId('');
      }
      return;
    }
    if (!eligibleWorkers.some((w) => w.id === selectedWorkerId)) {
      setSelectedWorkerId(eligibleWorkers[0].id);
    }
  }, [eligibleWorkers, selectedWorkerId]);

  const selectedWorker = useMemo(
    () =>
      eligibleWorkers.find((w) => w.id === selectedWorkerId) ??
      eligibleWorkers[0],
    [eligibleWorkers, selectedWorkerId]
  );

  const selectedDateAvailability = useMemo(
    () =>
      selectedWorker
        ? getWorkerDateAvailability(selectedWorker, selectedDate)
        : null,
    [selectedDate, selectedWorker]
  );

  useEffect(() => {
    const currentOption = TIME_SLOT_OPTIONS.find(
      (slot) => slot.label === selectedSlot
    );
    const isCurrentValid = currentOption
      ? evaluateSlotAvailability(
          selectedWorker,
          selectedDate,
          currentOption.id,
          currentOption.label,
          bookings,
          now
        ).enabled
      : false;

    if (!isCurrentValid) {
      const nextValid = findFirstEnabledSlotLabel(
        selectedWorker,
        selectedDate,
        bookings,
        now
      );
      if (nextValid !== selectedSlot) {
        setSelectedSlot(nextValid);
      }
    }
  }, [bookings, now, selectedDate, selectedSlot, selectedWorker]);

  const allSlotsPassedForDate = useMemo(
    () =>
      Boolean(selectedDate) &&
      TIME_SLOT_OPTIONS.every((slot) =>
        isBookingSlotInPast(selectedDate, slot.label, now)
      ),
    [now, selectedDate]
  );

  const validateForm = (
    workerIdVal: string,
    dateVal: string,
    slotVal: string,
    locationVal: string,
    cityVal: string = activeCity,
    eligibleList: WorkerProfile[] = eligibleWorkers
  ): BookingFormErrors => {
    const next: BookingFormErrors = {};
    const workerObj =
      eligibleList.find((w) => w.id === workerIdVal) ?? eligibleList[0];

    if (!workerIdVal || eligibleList.length === 0 || !workerObj) {
      next.worker = `No worker is available in ${cityVal} for this service location. Please choose another city or location.`;
    }

    if (!dateVal) {
      next.date = 'Please select a preferred service date.';
    } else if (dateVal < todayIso) {
      next.date = 'Service date cannot be in the past.';
    } else if (workerObj) {
      const dateCheck = getWorkerDateAvailability(workerObj, dateVal);
      if (dateCheck.isBlocked) {
        next.date =
          dateCheck.reason ??
          `${workerObj.name} is unavailable on ${formatReadableDate(dateVal)}.`;
      }
    }

    if (!slotVal) {
      next.timeSlot = TIME_SLOT_OPTIONS.every((slot) =>
        isBookingSlotInPast(dateVal, slot.label, now)
      )
        ? 'All time slots for this date have passed. Please choose another date.'
        : 'Please select an upcoming time slot.';
    } else if (isBookingSlotInPast(dateVal, slotVal, now)) {
      next.timeSlot =
        'Selected time slot has already passed. Please choose an upcoming time slot.';
    } else if (workerObj) {
      const slotOption = TIME_SLOT_OPTIONS.find((s) => s.label === slotVal);
      if (slotOption) {
        const slotCheck = evaluateSlotAvailability(
          workerObj,
          dateVal,
          slotOption.id,
          slotOption.label,
          bookings,
          now
        );
        if (!slotCheck.enabled) {
          next.timeSlot = slotCheck.alreadyBooked
            ? `${workerObj.name} already has a confirmed job in this slot on ${formatReadableDate(dateVal)}. Please choose another slot.`
            : `${workerObj.name} does not accept bookings in this time slot. Please choose an enabled slot.`;
        }
      }
    }

    const trimmedLoc = locationVal.trim();
    if (!trimmedLoc) {
      next.location = 'Please enter your service location.';
    } else if (trimmedLoc.length < 5) {
      next.location =
        'Please enter a complete address or landmark (at least 5 characters).';
    }

    return next;
  };

  const handleCityChange = (
    nextCity: string,
    preserveTypedLocation = false
  ) => {
    setActiveCity(nextCity);
    onCityChange?.(nextCity);

    let nextLocation = serviceLocation;
    if (!preserveTypedLocation) {
      const nextCityDefault =
        savedAddresses.find((a) => doCitiesMatch(a.city, nextCity) && a.isDefault) ??
        savedAddresses.find((a) => doCitiesMatch(a.city, nextCity)) ??
        null;
      const matchedPrevSaved = savedAddresses.some(
        (a) =>
          doCitiesMatch(a.city, activeCity) &&
          a.addressLine.trim().toLowerCase() ===
            serviceLocation.trim().toLowerCase()
      );
      if (!serviceLocation.trim() || matchedPrevSaved) {
        nextLocation = nextCityDefault?.addressLine ?? '';
        setServiceLocation(nextLocation);
      }
    }

    if (hasSubmitted) {
      const nextWorkers = allWorkers
        ? getAvailableWorkersForService(
            allWorkers,
            nextCity,
            service.categoryId,
            requireWorkerApproval
          )
        : availableWorkers.filter((w) => doCitiesMatch(w.city, nextCity));
      const nextWorkerId = nextWorkers[0]?.id ?? '';
      setErrors(
        validateForm(
          nextWorkerId,
          selectedDate,
          selectedSlot,
          nextLocation,
          nextCity,
          nextWorkers
        )
      );
    }
  };

  const handleDateChange = (value: string) => {
    setSelectedDate(value);
    if (hasSubmitted) {
      setErrors((prev) => ({
        ...prev,
        date: validateForm(selectedWorkerId, value, selectedSlot, serviceLocation)
          .date,
      }));
    }
  };

  const handleSlotChange = (value: string) => {
    const slotOption = TIME_SLOT_OPTIONS.find((s) => s.label === value);
    if (slotOption) {
      const slotStatus = evaluateSlotAvailability(
        selectedWorker,
        selectedDate,
        slotOption.id,
        slotOption.label,
        bookings,
        now
      );
      if (!slotStatus.enabled) {
        return;
      }
    }

    setSelectedSlot(value);
    if (hasSubmitted) {
      setErrors((prev) => ({
        ...prev,
        timeSlot: validateForm(
          selectedWorkerId,
          selectedDate,
          value,
          serviceLocation
        ).timeSlot,
      }));
    }
  };

  const handleLocationChange = (value: string) => {
    setServiceLocation(value);

    const detectedCity = detectCityFromLocationInput(value, activeCity);
    if (detectedCity && detectedCity !== activeCity) {
      handleCityChange(detectedCity, true);
      return;
    }

    if (hasSubmitted) {
      setErrors((prev) => ({
        ...prev,
        location: validateForm(
          selectedWorkerId,
          selectedDate,
          selectedSlot,
          value
        ).location,
      }));
    }
  };

  const handleSelectSavedAddress = (addr: SavedAddress) => {
    if (addr.city && addr.city !== activeCity) {
      handleCityChange(addr.city, true);
    }
    setServiceLocation(addr.addressLine);
    if (hasSubmitted) {
      setErrors((prev) => ({
        ...prev,
        location: validateForm(
          selectedWorkerId,
          selectedDate,
          selectedSlot,
          addr.addressLine,
          addr.city || activeCity
        ).location,
      }));
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setHasSubmitted(true);

    const activeWorkerId = selectedWorker?.id ?? '';
    const validationErrors = validateForm(
      activeWorkerId,
      selectedDate,
      selectedSlot,
      serviceLocation
    );
    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0 || !selectedWorker) {
      return;
    }

    const record: BookingRecord = {
      id: `BK-${Date.now().toString(36).toUpperCase()}`,
      serviceId: service.id,
      serviceTitle: service.title,
      categoryId: service.categoryId,
      categoryName: category?.name ?? 'Everyday Service',
      city: activeCity,
      date: selectedDate,
      formattedDate: formatReadableDate(selectedDate),
      timeSlot: selectedSlot,
      location: serviceLocation.trim(),
      specialInstructions: specialInstructions.trim(),
      duration: service.duration,
      customerId: user.id,
      customerIdentifier: user.identifier,
      customerName: user.name || user.identifier,
      ...(customerPhone ? { customerPhone } : {}),
      ...(customerEmail ? { customerEmail } : {}),
      workerId: selectedWorker.id,
      workerName: selectedWorker.name,
      status: 'Requested',
      paymentStatus: 'Pending',
      createdAt: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    const trimmedLoc = serviceLocation.trim();
    const alreadySaved = savedAddresses.some(
      (addr) =>
        addr.addressLine.trim().toLowerCase() === trimmedLoc.toLowerCase() &&
        addr.city === activeCity
    );
    if (saveEnteredAddress && onSaveNewAddress && !alreadySaved) {
      onSaveNewAddress({
        label: newAddressLabel.trim() || 'Saved Address',
        addressLine: trimmedLoc,
        city: activeCity,
        isDefault: savedAddresses.length === 0,
      });
    }

    onConfirmBooking(record);
    setConfirmedBooking(record);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const displayName = user.name || user.identifier;
  const formattedSelectedDate = selectedDate
    ? formatReadableDate(selectedDate)
    : 'Not selected';
  const showStandaloneNoWorkerView =
    !allWorkers && availableWorkers.length === 0 && !confirmedBooking;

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
        backLabel={
          onBackToWorkers && !confirmedBooking
            ? 'Back to Workers'
            : 'Back to Services'
        }
        onBack={
          onBackToWorkers && !confirmedBooking ? onBackToWorkers : onBack
        }
      />

      <main className="flex-1 mx-auto w-full max-w-6xl xl:max-w-7xl px-3.5 xs:px-4 sm:px-6 lg:px-8 py-5 sm:py-9 lg:py-10">
        {showStandaloneNoWorkerView ? (
          /* Strict No-Worker-Available View (Zero Demo/Proxy Data) */
          <section
            aria-labelledby="no-worker-heading"
            className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-9 text-center shadow-sm"
          >
            <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-600">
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

            <span className="mt-4 inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
              {category?.name ?? 'Service'} · {city}
            </span>

            <h1
              id="no-worker-heading"
              className="mt-3 font-display text-xl sm:text-2xl font-extrabold text-slate-900"
            >
              No worker available
            </h1>

            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              There is currently no registered worker available for{' '}
              <strong className="text-slate-900">{service.title}</strong> in{' '}
              <strong className="text-slate-900">{city}</strong>. Bookings can
              only be requested when a real worker is registered and available
              in your selected city.
            </p>

            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={onBack}
                className="w-full xs:w-auto rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 transition-colors cursor-pointer"
              >
                Back to Services
              </button>
            </div>
          </section>
        ) : confirmedBooking ? (
          /* Booking Confirmed View */
          <section
            aria-labelledby="booking-confirmed-heading"
            className="mx-auto max-w-2xl rounded-2xl border border-emerald-200 bg-white p-5 sm:p-8 shadow-lg shadow-slate-900/5"
          >
            <div className="flex flex-col items-center text-center">
              <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 text-2xl font-bold">
                ✓
              </span>
              <span className="mt-4 inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                Booking ID: {confirmedBooking.id} · {confirmedBooking.status}
              </span>
              <h1
                id="booking-confirmed-heading"
                className="mt-3 font-display text-2xl sm:text-3xl font-extrabold text-slate-900"
              >
                Booking Request Sent!
              </h1>
              <p className="mt-2 text-sm text-slate-600 max-w-md">
                Your booking request for{' '}
                <strong className="text-slate-900">
                  {confirmedBooking.serviceTitle}
                </strong>{' '}
                has been sent to{' '}
                <strong className="text-slate-900">
                  {confirmedBooking.workerName}
                </strong>
                . You can track its status anytime under My Bookings.
              </p>
            </div>

            <dl className="mt-7 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/70 px-4 sm:px-5 text-sm">
              <div className="py-3.5 flex flex-col xs:flex-row xs:items-start justify-between gap-1 xs:gap-4">
                <dt className="text-slate-500 font-medium">Service</dt>
                <dd className="xs:text-right font-semibold text-slate-900">
                  {confirmedBooking.serviceTitle}
                </dd>
              </div>
              <div className="py-3.5 flex flex-col xs:flex-row xs:items-start justify-between gap-1 xs:gap-4">
                <dt className="text-slate-500 font-medium">Assigned Worker</dt>
                <dd className="xs:text-right font-semibold text-slate-900">
                  {confirmedBooking.workerName}
                </dd>
              </div>
              <div className="py-3.5 flex flex-col xs:flex-row xs:items-start justify-between gap-1 xs:gap-4">
                <dt className="text-slate-500 font-medium">Date</dt>
                <dd className="xs:text-right font-semibold text-slate-900">
                  {confirmedBooking.formattedDate}
                </dd>
              </div>
              <div className="py-3.5 flex flex-col xs:flex-row xs:items-start justify-between gap-1 xs:gap-4">
                <dt className="text-slate-500 font-medium">Time Slot</dt>
                <dd className="xs:text-right font-semibold text-slate-900">
                  {confirmedBooking.timeSlot}
                </dd>
              </div>
              <div className="py-3.5 flex flex-col xs:flex-row xs:items-start justify-between gap-1 xs:gap-4">
                <dt className="text-slate-500 font-medium shrink-0">
                  Service Location
                </dt>
                <dd className="xs:text-right font-medium text-slate-900 break-words max-w-full xs:max-w-[62%]">
                  {confirmedBooking.location} ({confirmedBooking.city})
                </dd>
              </div>
              {confirmedBooking.specialInstructions ? (
                <div className="py-3.5 flex flex-col xs:flex-row xs:items-start justify-between gap-1 xs:gap-4">
                  <dt className="text-slate-500 font-medium shrink-0">
                    Special Instructions
                  </dt>
                  <dd className="xs:text-right text-slate-700 break-words max-w-full xs:max-w-[62%]">
                    {confirmedBooking.specialInstructions}
                  </dd>
                </div>
              ) : null}
            </dl>

            <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={onOpenMyBookings}
                className="w-full sm:w-auto rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 transition-colors cursor-pointer"
              >
                View My Bookings
              </button>
              <button
                type="button"
                onClick={onBack}
                className="w-full sm:w-auto rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Back to Services
              </button>
            </div>
          </section>
        ) : (
          /* Booking Form + Summary Page */
          <div>
            <div className="mb-6">
              <p className="text-xs font-medium text-slate-500">
                <button
                  type="button"
                  onClick={onBack}
                  className="hover:text-blue-600 transition-colors cursor-pointer"
                >
                  Services
                </button>{' '}
                /{' '}
                {onBackToWorkers ? (
                  <>
                    <button
                      type="button"
                      onClick={onBackToWorkers}
                      className="hover:text-blue-600 transition-colors cursor-pointer"
                    >
                      {service.title}
                    </button>{' '}
                    /{' '}
                  </>
                ) : (
                  <>
                    <span>{category?.name ?? 'Service'}</span> /{' '}
                  </>
                )}
                <span className="text-slate-900 font-semibold">
                  Booking Page
                </span>
              </p>
              <h1 className="mt-2 font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                Schedule Your Booking
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Confirm your worker in {activeCity}, select your date and time
                slot, and share your service location below.
              </p>
            </div>

            <form
              id="booking-form"
              onSubmit={handleSubmit}
              noValidate
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start"
            >
              {/* Left Column: Booking Steps */}
              <div className="lg:col-span-7 xl:col-span-8 space-y-4 sm:space-y-6">
                {/* 1. Select Available Worker */}
                <section className="rounded-xl sm:rounded-2xl border border-slate-200/90 bg-white p-3.5 sm:p-5 lg:p-6 shadow-2xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 sm:gap-2.5">
                      <span className="inline-flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full bg-blue-50 text-[11px] sm:text-xs font-bold text-blue-700">
                        1
                      </span>
                      <h2 className="font-display text-sm sm:text-base lg:text-lg font-bold text-slate-900">
                        Selected Worker
                      </h2>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2 sm:px-2.5 py-0.5 text-[11px] sm:text-xs font-semibold ${
                          eligibleWorkers.length > 0
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {eligibleWorkers.length} available in {activeCity}
                      </span>
                      {onBackToWorkers ? (
                        <button
                          type="button"
                          onClick={onBackToWorkers}
                          className="rounded-lg border border-slate-200 bg-white px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-semibold text-blue-600 hover:border-blue-300 hover:bg-blue-50/70 transition-colors cursor-pointer"
                        >
                          View All Workers
                        </button>
                      ) : null}
                    </div>
                  </div>

                  {workersInCity.length === 0 ? (
                    <div className="mt-3.5 sm:mt-4 rounded-xl border border-rose-200 bg-rose-50/70 p-4 text-xs sm:text-sm text-rose-900 space-y-2.5">
                      <p className="font-semibold">
                        No registered worker is currently available for{' '}
                        {service.title} in {activeCity}.
                      </p>
                      <p className="text-xs text-rose-800">
                        Change your service location in Step 4 below, or switch
                        to a city where workers are available:
                      </p>
                      {otherCitiesWithWorkers.length > 0 ? (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {otherCitiesWithWorkers.slice(0, 6).map((item) => (
                            <button
                              key={item.city}
                              type="button"
                              onClick={() => handleCityChange(item.city)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:border-blue-400 hover:text-blue-700 transition-colors cursor-pointer"
                            >
                              <span>{item.city}</span>
                              <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                                {item.count}
                              </span>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-rose-700">
                          No workers are currently listed in other cities for
                          this category.
                        </p>
                      )}
                    </div>
                  ) : (
                    <>
                      {anyRestrictedWorkerMatched ? (
                        <div className="mt-3 rounded-xl border border-blue-200/80 bg-blue-50/70 px-3 py-2 text-xs text-blue-900">
                          Worker availability updated for{' '}
                          <strong className="font-semibold">
                            {serviceLocation.trim()}
                          </strong>{' '}
                          ({activeCity}). Only workers serving this area can be
                          selected.
                        </div>
                      ) : null}

                      <div className="mt-3.5 sm:mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                        {workerLocationAssessments.map(
                          ({
                            worker,
                            matchedArea,
                            hasAreaRestrictions,
                            isLocationEligible,
                            locationReason,
                          }) => {
                            const isSelected = selectedWorker?.id === worker.id;
                            const workerSummary = getWorkerRatingSummary(
                              reviews,
                              worker.id
                            );
                            return (
                              <div
                                key={worker.id}
                                className={`rounded-xl border transition-all ${
                                  !isLocationEligible
                                    ? 'border-slate-200 bg-slate-100/80 opacity-60'
                                    : isSelected
                                      ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-600/15'
                                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                                }`}
                              >
                                <button
                                  type="button"
                                  disabled={!isLocationEligible}
                                  aria-disabled={!isLocationEligible}
                                  onClick={() => {
                                    if (!isLocationEligible) return;
                                    setSelectedWorkerId(worker.id);
                                  }}
                                  aria-pressed={isSelected}
                                  className={`w-full flex items-start justify-between gap-3 px-3 sm:px-4 pt-2.5 sm:pt-3 pb-2 text-left ${
                                    isLocationEligible
                                      ? 'cursor-pointer'
                                      : 'cursor-not-allowed'
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <div
                                      className={`text-xs sm:text-sm font-semibold truncate ${
                                        !isLocationEligible
                                          ? 'text-slate-500'
                                          : isSelected
                                            ? 'text-blue-700'
                                            : 'text-slate-900'
                                      }`}
                                    >
                                      {worker.name}
                                    </div>
                                    <div className="text-[11px] sm:text-xs text-slate-500 truncate">
                                      {worker.skills.length > 0
                                        ? worker.skills.slice(0, 2).join(' · ')
                                        : worker.serviceDetails || worker.city}
                                    </div>
                                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
                                      {typeof worker.experienceYears ===
                                        'number' && (
                                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">
                                          {worker.experienceYears}y exp
                                        </span>
                                      )}
                                      {matchedArea ? (
                                        <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-emerald-700">
                                          Covers {matchedArea}
                                        </span>
                                      ) : !isLocationEligible && locationReason ? (
                                        <span className="rounded bg-rose-100 px-1.5 py-0.5 text-rose-700">
                                          Outside area · {locationReason}
                                        </span>
                                      ) : hasAreaRestrictions ? (
                                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600 truncate max-w-[180px]">
                                          Areas:{' '}
                                          {worker.serviceAreas
                                            .slice(0, 2)
                                            .join(', ')}
                                        </span>
                                      ) : null}
                                    </div>
                                  </div>
                                  <span
                                    aria-hidden="true"
                                    className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold ${
                                      !isLocationEligible
                                        ? 'border-slate-200 bg-slate-100 text-transparent'
                                        : isSelected
                                          ? 'border-blue-600 bg-blue-600 text-white'
                                          : 'border-slate-300 bg-white text-transparent'
                                    }`}
                                  >
                                    ✓
                                  </span>
                                </button>

                                <div className="flex items-center justify-between gap-2 px-3 sm:px-4 pb-2.5 sm:pb-3 pt-1 border-t border-slate-100/80">
                                  <StarRatingDisplay
                                    rating={workerSummary.averageRating}
                                    totalReviews={workerSummary.totalReviews}
                                    size="xs"
                                  />
                                  <div className="flex items-center gap-2.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setProfileModalWorker(worker)
                                      }
                                      className="text-[11px] sm:text-xs font-semibold text-slate-700 hover:text-blue-700 hover:underline underline-offset-2 cursor-pointer"
                                    >
                                      View Profile
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setFeedbackModalTarget({
                                          kind: 'worker',
                                          worker,
                                        })
                                      }
                                      className="text-[11px] sm:text-xs font-semibold text-blue-600 hover:text-blue-800 hover:underline underline-offset-2 cursor-pointer"
                                    >
                                      Feedback
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          }
                        )}
                      </div>
                    </>
                  )}
                  {errors.worker ? (
                    <p
                      role="alert"
                      className="mt-2 text-xs font-medium text-red-600"
                    >
                      {errors.worker}
                    </p>
                  ) : null}
                </section>

                {/* 2. Select Date */}
                <section className="rounded-xl sm:rounded-2xl border border-slate-200/90 bg-white p-3.5 sm:p-5 lg:p-6 shadow-2xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 sm:gap-2.5">
                      <span className="inline-flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full bg-blue-50 text-[11px] sm:text-xs font-bold text-blue-700">
                        2
                      </span>
                      <h2 className="font-display text-sm sm:text-base lg:text-lg font-bold text-slate-900">
                        Select Date
                      </h2>
                    </div>
                    <span className="text-[11px] sm:text-xs font-medium text-slate-500">
                      Required
                    </span>
                  </div>

                  <div className="mt-3.5 sm:mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
                    {quickDates.map((item) => {
                      const isSelected = selectedDate === item.iso;
                      const itemAvailability = selectedWorker
                        ? getWorkerDateAvailability(selectedWorker, item.iso)
                        : null;
                      const isBlocked = Boolean(itemAvailability?.isBlocked);
                      return (
                        <button
                          key={item.iso}
                          type="button"
                          onClick={() => handleDateChange(item.iso)}
                          aria-pressed={isSelected}
                          className={`rounded-xl border px-2.5 py-2 sm:px-3 sm:py-2.5 text-left transition-all cursor-pointer ${
                            isBlocked
                              ? isSelected
                                ? 'border-rose-500 bg-rose-50 ring-2 ring-rose-500/20'
                                : 'border-rose-200 bg-rose-50/50 hover:border-rose-300'
                              : isSelected
                                ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-600/15'
                                : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <div
                              className={`text-[11px] sm:text-xs font-semibold ${
                                isBlocked
                                  ? 'text-rose-700'
                                  : isSelected
                                    ? 'text-blue-700'
                                    : 'text-slate-900'
                              }`}
                            >
                              {item.title}
                            </div>
                            {isBlocked && (
                              <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-rose-700">
                                Off
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[11px] sm:text-xs text-slate-500">
                            {item.subtitle}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-3.5 sm:mt-4">
                    <label
                      htmlFor="booking-date-input"
                      className="block text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5"
                    >
                      Or choose a specific date
                    </label>
                    <input
                      id="booking-date-input"
                      type="date"
                      min={todayIso}
                      value={selectedDate}
                      onChange={(e) => handleDateChange(e.target.value)}
                      aria-invalid={Boolean(errors.date)}
                      className={`w-full sm:max-w-xs rounded-xl border px-3 sm:px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm text-slate-900 transition-all focus:outline-none focus:ring-2 ${
                        errors.date
                          ? 'border-red-500 bg-red-50/30 focus:border-red-500 focus:ring-red-500/20'
                          : 'border-slate-200 bg-white hover:border-slate-300 focus:border-blue-600 focus:ring-blue-600/15'
                      }`}
                    />
                    {selectedWorker && selectedDateAvailability?.isBlocked ? (
                      <div className="mt-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                        {selectedDateAvailability.reason} Please select another
                        date or choose a different worker.
                      </div>
                    ) : selectedWorker &&
                      !selectedDateAvailability?.isWorkingDay ? (
                      <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                        Note: {selectedDateAvailability?.weekday} is outside{' '}
                        {selectedWorker.name}&apos;s regular working days (
                        {selectedWorker.workingDays.join(', ')}).
                      </div>
                    ) : null}
                    {errors.date ? (
                      <p
                        role="alert"
                        className="mt-1.5 text-xs font-medium text-red-600"
                      >
                        {errors.date}
                      </p>
                    ) : null}
                  </div>
                </section>

                {/* 3. Select Time Slot */}
                <section className="rounded-xl sm:rounded-2xl border border-slate-200/90 bg-white p-3.5 sm:p-5 lg:p-6 shadow-2xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 sm:gap-2.5">
                      <span className="inline-flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full bg-blue-50 text-[11px] sm:text-xs font-bold text-blue-700">
                        3
                      </span>
                      <h2 className="font-display text-sm sm:text-base lg:text-lg font-bold text-slate-900">
                        Select Time Slot
                      </h2>
                    </div>
                    <span className="text-[11px] sm:text-xs font-medium text-slate-500">
                      {selectedWorker?.workingHours
                        ? `Hours: ${selectedWorker.workingHours}`
                        : 'Required'}
                    </span>
                  </div>

                  <div className="mt-3.5 sm:mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
                    {TIME_SLOT_OPTIONS.map((slot) => {
                      const isSelected = selectedSlot === slot.label;
                      const slotStatus = evaluateSlotAvailability(
                        selectedWorker,
                        selectedDate,
                        slot.id,
                        slot.label,
                        bookings,
                        now
                      );
                      const isDisabled = !slotStatus.enabled;
                      const isPast = slotStatus.isPast;
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          disabled={isDisabled}
                          aria-disabled={isDisabled}
                          onClick={() => handleSlotChange(slot.label)}
                          aria-pressed={isSelected}
                          title={
                            isPast
                              ? 'This time slot has already passed'
                              : isDisabled
                                ? slotStatus.reason
                                : undefined
                          }
                          className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 sm:px-4 sm:py-3 text-left transition-all ${
                            isPast
                              ? 'border-slate-200/80 bg-slate-100/85 text-slate-400 opacity-75 cursor-not-allowed select-none'
                              : isDisabled
                                ? 'border-slate-200 bg-slate-100/80 text-slate-400 opacity-75 cursor-not-allowed select-none'
                                : isSelected
                                  ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-600/15 cursor-pointer'
                                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70 cursor-pointer'
                          }`}
                        >
                          <div
                            style={isPast ? { filter: 'blur(2px)' } : undefined}
                            className={
                              isPast
                                ? 'blur-[2px] opacity-60 select-none pointer-events-none'
                                : undefined
                            }
                          >
                            <div
                              className={`text-xs sm:text-sm font-semibold ${
                                isPast
                                  ? 'text-slate-400 line-through decoration-slate-400/70'
                                  : isDisabled
                                    ? 'text-slate-400'
                                    : isSelected
                                      ? 'text-blue-700'
                                      : 'text-slate-900'
                              }`}
                            >
                              {slot.label}
                            </div>
                            <div className="text-[11px] sm:text-xs text-slate-500">
                              {isPast
                                ? slot.period
                                : isDisabled
                                  ? slotStatus.reason
                                  : slot.period}
                            </div>
                          </div>
                          {isPast ? (
                            <span className="shrink-0 rounded-full bg-slate-200/90 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                              Past
                            </span>
                          ) : (
                            <span
                              aria-hidden="true"
                              className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold ${
                                isDisabled
                                  ? 'border-slate-200 bg-slate-100 text-transparent'
                                  : isSelected
                                    ? 'border-blue-600 bg-blue-600 text-white'
                                    : 'border-slate-300 bg-white text-transparent'
                              }`}
                            >
                              ✓
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {allSlotsPassedForDate ? (
                    <div className="mt-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                      All time slots for {formatReadableDate(selectedDate)} have
                      already passed. Please select Tomorrow or another upcoming
                      date.
                    </div>
                  ) : null}
                  {errors.timeSlot ? (
                    <p
                      role="alert"
                      className="mt-2 text-xs font-medium text-red-600"
                    >
                      {errors.timeSlot}
                    </p>
                  ) : null}
                </section>

                {/* 4. Enter Service Location */}
                <section className="rounded-xl sm:rounded-2xl border border-slate-200/90 bg-white p-3.5 sm:p-5 lg:p-6 shadow-2xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 sm:gap-2.5">
                      <span className="inline-flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full bg-blue-50 text-[11px] sm:text-xs font-bold text-blue-700">
                        4
                      </span>
                      <label
                        htmlFor="service-location"
                        className="font-display text-sm sm:text-base lg:text-lg font-bold text-slate-900"
                      >
                        Enter Service Location
                      </label>
                    </div>
                    <span className="rounded-full bg-slate-100 px-2 sm:px-2.5 py-0.5 text-[11px] sm:text-xs font-medium text-slate-600">
                      {activeCity}
                    </span>
                  </div>

                  {/* Service City Selector (updates worker availability live) */}
                  <div className="mt-4">
                    <label
                      htmlFor="booking-city-select"
                      className="block text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5"
                    >
                      Service City
                    </label>
                    <CitySelector
                      id="booking-city-select"
                      variant="form"
                      value={activeCity}
                      onChange={(nextCity) => handleCityChange(nextCity)}
                      placeholder="Select service city"
                    />
                  </div>

                  {savedAddresses.length > 0 && (
                    <div className="mt-4">
                      <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                        Quick Select from Saved Addresses
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {savedAddresses.map((addr) => {
                          const isSelected =
                            serviceLocation.trim() === addr.addressLine.trim() &&
                            addr.city === activeCity;
                          return (
                            <button
                              key={addr.id}
                              type="button"
                              onClick={() => handleSelectSavedAddress(addr)}
                              className={`max-w-full inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-left text-xs transition-all cursor-pointer ${
                                isSelected
                                  ? 'border-blue-600 bg-blue-50/70 text-blue-700 ring-2 ring-blue-600/15'
                                  : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-blue-300 hover:bg-white'
                              }`}
                            >
                              <span className="font-bold shrink-0">{addr.label}</span>
                              {addr.isDefault && (
                                <span className="shrink-0 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                                  Default
                                </span>
                              )}
                              {addr.city !== activeCity ? (
                                <span className="shrink-0 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                                  {addr.city.split(',')[0]}
                                </span>
                              ) : null}
                              <span className="min-w-0 truncate text-slate-500">
                                — {addr.addressLine}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="mt-4">
                    <label
                      htmlFor="service-location"
                      className="block text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5"
                    >
                      Address, Area &amp; Landmark
                    </label>
                    <textarea
                      id="service-location"
                      rows={2}
                      value={serviceLocation}
                      onChange={(e) => handleLocationChange(e.target.value)}
                      placeholder={`House / Flat No., Building Name, Street, Area, Landmark in ${activeCity}`}
                      aria-invalid={Boolean(errors.location)}
                      className={`w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:outline-none focus:ring-2 ${
                        errors.location
                          ? 'border-red-500 bg-red-50/30 focus:border-red-500 focus:ring-red-500/20'
                          : 'border-slate-200 bg-white hover:border-slate-300 focus:border-blue-600 focus:ring-blue-600/15'
                      }`}
                    />
                    {errors.location ? (
                      <p
                        role="alert"
                        className="mt-1.5 text-xs font-medium text-red-600"
                      >
                        {errors.location}
                      </p>
                    ) : (
                      <p className="mt-1.5 text-xs text-slate-500">
                        Include your area, flat number, and landmark. Worker
                        availability updates automatically when you change the
                        city or area.
                      </p>
                    )}

                    {/* Live Worker Availability Status for Selected Location */}
                    <div
                      aria-live="polite"
                      className={`mt-3 rounded-xl border px-3 py-2 text-xs font-medium flex flex-wrap items-center justify-between gap-2 ${
                        eligibleWorkers.length > 0
                          ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                          : 'border-rose-200 bg-rose-50/70 text-rose-900'
                      }`}
                    >
                      <span>
                        {eligibleWorkers.length > 0
                          ? `${eligibleWorkers.length} ${
                              eligibleWorkers.length === 1
                                ? 'worker'
                                : 'workers'
                            } available for ${activeCity}${
                              anyRestrictedWorkerMatched && serviceLocation.trim()
                                ? ' (matched to your area)'
                                : ''
                            }${
                              selectedWorker
                                ? ` · Selected: ${selectedWorker.name}`
                                : ''
                            }`
                          : `0 workers available in ${activeCity} for ${service.title}.`}
                      </span>
                      {eligibleWorkers.length === 0 &&
                      otherCitiesWithWorkers.length > 0 ? (
                        <button
                          type="button"
                          onClick={() =>
                            handleCityChange(otherCitiesWithWorkers[0].city)
                          }
                          className="shrink-0 font-semibold text-blue-700 hover:underline underline-offset-2 cursor-pointer"
                        >
                          Switch to {otherCitiesWithWorkers[0].city} (
                          {otherCitiesWithWorkers[0].count})
                        </button>
                      ) : null}
                    </div>

                    {onSaveNewAddress &&
                      serviceLocation.trim().length >= 5 &&
                      !savedAddresses.some(
                        (addr) =>
                          addr.addressLine.trim().toLowerCase() ===
                            serviceLocation.trim().toLowerCase() &&
                          addr.city === activeCity
                      ) && (
                        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5">
                          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={saveEnteredAddress}
                              onChange={(e) =>
                                setSaveEnteredAddress(e.target.checked)
                              }
                              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                            />
                            <span>Save this address to my profile</span>
                          </label>
                          {saveEnteredAddress && (
                            <input
                              type="text"
                              maxLength={30}
                              value={newAddressLabel}
                              onChange={(e) =>
                                setNewAddressLabel(e.target.value)
                              }
                              placeholder="Label (e.g., Home, Work)"
                              aria-label="Address label"
                              className="w-full xs:w-auto rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
                            />
                          )}
                        </div>
                      )}
                  </div>
                </section>

                {/* 5. Add Special Instructions */}
                <section className="rounded-xl sm:rounded-2xl border border-slate-200/90 bg-white p-3.5 sm:p-5 lg:p-6 shadow-2xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 sm:gap-2.5">
                      <span className="inline-flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full bg-blue-50 text-[11px] sm:text-xs font-bold text-blue-700">
                        5
                      </span>
                      <label
                        htmlFor="special-instructions"
                        className="font-display text-sm sm:text-base lg:text-lg font-bold text-slate-900"
                      >
                        Add Special Instructions
                      </label>
                    </div>
                    <span className="text-[11px] sm:text-xs font-medium text-slate-400">
                      Optional
                    </span>
                  </div>

                  <div className="mt-3 sm:mt-4">
                    <textarea
                      id="special-instructions"
                      rows={3}
                      maxLength={400}
                      value={specialInstructions}
                      onChange={(e) => setSpecialInstructions(e.target.value)}
                      placeholder="Share entry notes, specific issue details, or tools/items needed..."
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 sm:px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 transition-all"
                    />
                    <div className="mt-1.5 flex items-center justify-between text-[11px] sm:text-xs text-slate-400">
                      <span>Helpful details for your assigned worker.</span>
                      <span>{specialInstructions.length}/400</span>
                    </div>
                  </div>
                </section>
              </div>

              {/* Right Column: Service Details & Confirm Booking */}
              <aside className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-24 space-y-4 sm:space-y-5">
                <div className="rounded-xl sm:rounded-2xl border border-slate-200/90 bg-white p-3.5 sm:p-5 lg:p-6 shadow-md shadow-slate-900/5">
                  <div>
                    <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 sm:py-1 text-[11px] sm:text-xs font-semibold text-blue-700">
                      {category?.name ?? 'Everyday Service'}
                    </span>
                    <h2 className="mt-2 sm:mt-2.5 font-display text-base sm:text-lg font-bold text-slate-900">
                      {service.title}
                    </h2>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <StarRatingDisplay
                        rating={serviceRatingSummary.averageRating}
                        totalReviews={serviceRatingSummary.totalReviews}
                        size="xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setFeedbackModalTarget({ kind: 'service' })
                        }
                        className="text-xs font-semibold text-blue-600 hover:text-blue-800 hover:underline underline-offset-2 cursor-pointer"
                      >
                        View Service Feedback
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 rounded-xl bg-slate-50 p-3.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      What&apos;s Included
                    </div>
                    <ul className="mt-2 space-y-1.5">
                      {service.includes.map((point) => (
                        <li
                          key={point}
                          className="flex items-start gap-2 text-xs text-slate-700"
                        >
                          <span
                            aria-hidden="true"
                            className="mt-0.5 text-emerald-600 font-bold"
                          >
                            ✓
                          </span>
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <dl className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 text-xs sm:text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-slate-500 shrink-0">Booked by</dt>
                      <dd className="font-medium text-slate-800 truncate max-w-[60%]">
                        {displayName}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-slate-500 shrink-0">Worker</dt>
                      <dd className="font-semibold text-slate-900 truncate max-w-[60%]">
                        {selectedWorker?.name ?? 'No worker available'}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-slate-500 shrink-0">Date</dt>
                      <dd className="font-semibold text-slate-900 text-right">
                        {formattedSelectedDate}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-slate-500 shrink-0">Time Slot</dt>
                      <dd
                        className={`text-right font-semibold ${
                          selectedSlot ? 'text-slate-900' : 'text-amber-700'
                        }`}
                      >
                        {selectedSlot || 'Select an upcoming slot'}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-slate-500 shrink-0">Location</dt>
                      <dd className="text-right font-medium text-slate-800 break-words max-w-[62%]">
                        {serviceLocation.trim()
                          ? `${serviceLocation.trim()}, ${activeCity}`
                          : `Enter location (${activeCity})`}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 leading-relaxed">
                    No upfront price at booking. Pay the worker directly after
                    the work is completed — the worker will record the amount
                    collected.
                  </div>

                  <button
                    type="submit"
                    className="mt-5 w-full rounded-xl bg-blue-600 px-5 py-3.5 text-sm font-semibold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 transition-all cursor-pointer"
                  >
                    Confirm Booking
                  </button>

                  <button
                    type="button"
                    onClick={onBack}
                    className="mt-2.5 w-full rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </aside>
            </form>
          </div>
        )}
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
          reviews={reviews}
          primaryActionLabel="Select This Worker"
          onPrimaryAction={(w) => setSelectedWorkerId(w.id)}
          onClose={() => setProfileModalWorker(null)}
        />
      ) : null}
    </div>
  );
}
