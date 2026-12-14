import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import {
  formatIndianCity,
  INDIAN_CITIES,
  type IndianCity,
} from '../data/indianCities';
import {
  getIndianPincodeStats,
  isValidIndianPincode,
  loadIndianPincodeDirectory,
  lookupIndianPincodeOrPlace,
  searchIndianPincodeDirectory,
  type PincodeDirectoryStats,
} from '../utils/pincodeLookup';

interface CitySelectorProps {
  id?: string;
  value: string;
  onChange: (cityLabel: string) => void;
  variant?: 'hero' | 'form';
  hasError?: boolean;
  placeholder?: string;
}

interface DropdownPosition {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
}

const MAX_VISIBLE_RESULTS = 100;

function matchesCity(city: IndianCity, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (city.name.toLowerCase().includes(q)) return true;
  if (city.state.toLowerCase().includes(q)) return true;
  if (city.district?.toLowerCase().includes(q)) return true;
  if (city.pincode?.includes(q)) return true;
  if (formatIndianCity(city).toLowerCase().includes(q)) return true;
  return Boolean(
    city.aliases?.some((alias) => alias.toLowerCase().includes(q))
  );
}

export function CitySelector({
  id = 'city-select',
  value,
  onChange,
  variant = 'hero',
  hasError = false,
  placeholder = 'Select city or PIN code',
}: CitySelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [remoteCities, setRemoteCities] = useState<IndianCity[]>([]);
  const [directoryStats, setDirectoryStats] = useState<PincodeDirectoryStats>(
    () => getIndianPincodeStats()
  );
  const [isLoadingDirectory, setIsLoadingDirectory] = useState(false);
  const [isSearchingPostal, setIsSearchingPostal] = useState(false);
  const [postalLookupError, setPostalLookupError] = useState<string | null>(
    null
  );
  const [dropdownPos, setDropdownPos] = useState<DropdownPosition | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const updatePosition = useCallback(() => {
    const trigger = containerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const desiredWidth = Math.min(
      Math.max(rect.width, 310),
      viewportWidth - 16
    );
    const clampedLeft = Math.max(
      8,
      Math.min(rect.left, viewportWidth - desiredWidth - 8)
    );

    const spaceBelow = viewportHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openAbove = spaceBelow < 280 && spaceAbove > spaceBelow;

    if (openAbove) {
      setDropdownPos({
        left: clampedLeft,
        width: desiredWidth,
        bottom: viewportHeight - rect.top + 6,
      });
    } else {
      setDropdownPos({
        left: clampedLeft,
        width: desiredWidth,
        top: rect.bottom + 6,
      });
    }
  }, []);

  useLayoutEffect(() => {
    if (!isOpen) return;
    updatePosition();
  }, [isOpen, updatePosition]);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      const insideTrigger = containerRef.current?.contains(target);
      const insideDropdown = dropdownRef.current?.contains(target);
      if (!insideTrigger && !insideDropdown) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    const handleScrollOrResize = () => {
      updatePosition();
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [isOpen, updatePosition]);

  useEffect(() => {
    if (directoryStats.isLoaded) return;
    let active = true;
    setIsLoadingDirectory(true);
    loadIndianPincodeDirectory()
      .then((stats) => {
        if (!active) return;
        setDirectoryStats(stats);
        setIsLoadingDirectory(false);
      })
      .catch(() => {
        if (active) setIsLoadingDirectory(false);
      });
    return () => {
      active = false;
    };
  }, [directoryStats.isLoaded]);

  useEffect(() => {
    if (isOpen) {
      setSearch('');
      setRemoteCities([]);
      setIsSearchingPostal(false);
      setPostalLookupError(null);
      setTimeout(() => searchInputRef.current?.focus(), 0);
    }
  }, [isOpen]);

  const localMatchingCities = useMemo(() => {
    if (!search.trim()) {
      return INDIAN_CITIES;
    }
    return INDIAN_CITIES.filter((city) => matchesCity(city, search));
  }, [search]);

  const directorySearchResult = useMemo(() => {
    if (!directoryStats.isLoaded || !search.trim()) {
      return {
        cities: [] as IndianCity[],
        totalMatches: directoryStats.totalLocalities,
      };
    }
    return searchIndianPincodeDirectory(search, MAX_VISIBLE_RESULTS);
  }, [directoryStats.isLoaded, directoryStats.totalLocalities, search]);

  useEffect(() => {
    if (!isOpen) return;

    const trimmed = search.trim();
    const isPin = isValidIndianPincode(trimmed);
    const alphaOnly = trimmed.replace(/[^a-zA-Z\s]/g, '').trim();

    // If the offline 19k+ PIN-code directory is loaded and already found matches, skip live HTTP call
    if (
      directoryStats.isLoaded &&
      (directorySearchResult.cities.length > 0 || (!isPin && alphaOnly.length < 3))
    ) {
      setRemoteCities([]);
      setIsSearchingPostal(false);
      setPostalLookupError(null);
      return;
    }

    if (!isPin && alphaOnly.length < 3) {
      setRemoteCities([]);
      setIsSearchingPostal(false);
      setPostalLookupError(null);
      return;
    }

    const controller = new AbortController();
    setIsSearchingPostal(true);
    setPostalLookupError(null);

    const delayMs = isPin ? 60 : 280;
    const timerId = window.setTimeout(() => {
      lookupIndianPincodeOrPlace(trimmed, controller.signal)
        .then((res) => {
          if (controller.signal.aborted) return;
          setRemoteCities(res.cities);
          setPostalLookupError(
            res.source === 'error'
              ? 'Live PIN directory offline — showing built-in cities'
              : null
          );
          setIsSearchingPostal(false);
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setIsSearchingPostal(false);
          }
        });
    }, delayMs);

    return () => {
      window.clearTimeout(timerId);
      controller.abort();
    };
  }, [
    directorySearchResult.cities.length,
    directoryStats.isLoaded,
    isOpen,
    search,
  ]);

  const matchingCities = useMemo(() => {
    const trimmed = search.trim();
    if (!trimmed) {
      return localMatchingCities;
    }

    const pinCities =
      directorySearchResult.cities.length > 0
        ? directorySearchResult.cities
        : remoteCities;

    if (pinCities.length === 0) {
      return localMatchingCities;
    }

    const seen = new Set<string>();
    const combined: IndianCity[] = [];
    const isDigits = /^\d{1,6}$/.test(trimmed);

    // When searching by PIN digits, show PIN-code localities first
    const orderedSources = isDigits
      ? [...pinCities, ...localMatchingCities]
      : [...localMatchingCities, ...pinCities];

    for (const city of orderedSources) {
      const label = formatIndianCity(city).toLowerCase();
      if (!seen.has(label)) {
        seen.add(label);
        combined.push(city);
      }
    }
    return combined;
  }, [directorySearchResult.cities, localMatchingCities, remoteCities, search]);

  const visibleCities = useMemo(
    () => matchingCities.slice(0, MAX_VISIBLE_RESULTS),
    [matchingCities]
  );

  const totalMatchCount = useMemo(() => {
    if (!search.trim()) {
      return directoryStats.isLoaded
        ? INDIAN_CITIES.length + directoryStats.totalLocalities
        : INDIAN_CITIES.length;
    }
    if (directorySearchResult.totalMatches > 0) {
      return Math.max(
        matchingCities.length,
        localMatchingCities.length + directorySearchResult.totalMatches
      );
    }
    return matchingCities.length;
  }, [
    directorySearchResult.totalMatches,
    directoryStats.isLoaded,
    directoryStats.totalLocalities,
    localMatchingCities.length,
    matchingCities.length,
    search,
  ]);

  const isPartialDigits =
    !directoryStats.isLoaded && /^\d{1,5}$/.test(search.trim());

  const buttonClasses =
    variant === 'hero'
      ? 'h-12 w-full rounded-lg bg-white pl-10 pr-9 text-left text-sm font-medium text-slate-800 shadow-md focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer flex items-center'
      : `w-full rounded-xl border pl-10 pr-9 py-2.5 text-left text-sm transition-all focus:outline-none focus:ring-2 cursor-pointer flex items-center ${
          hasError
            ? 'border-red-500 bg-red-50/30 text-slate-900 focus:border-red-500 focus:ring-red-500/20'
            : 'border-slate-200 bg-white text-slate-900 hover:border-slate-300 focus:border-blue-600 focus:ring-blue-600/15'
        }`;

  const dropdownElement =
    isOpen && dropdownPos ? (
      <div
        ref={dropdownRef}
        style={{
          position: 'fixed',
          left: `${dropdownPos.left}px`,
          width: `${dropdownPos.width}px`,
          ...(dropdownPos.top !== undefined
            ? { top: `${dropdownPos.top}px` }
            : {}),
          ...(dropdownPos.bottom !== undefined
            ? { bottom: `${dropdownPos.bottom}px` }
            : {}),
        }}
        className="z-[9999] rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden text-left"
        role="dialog"
        aria-label="Select Indian City"
      >
        <div className="border-b border-slate-100 p-2.5 bg-slate-50/70">
          <input
            ref={searchInputRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search city, town, locality, or 6-digit PIN..."
            aria-label="Search city, town, locality, or 6-digit PIN code"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          />
          <div className="mt-1.5 flex items-center justify-between gap-2 px-0.5 text-[11px] text-slate-500">
            <span className="truncate">
              {isSearchingPostal
                ? 'Searching all India PIN-code locations...'
                : isLoadingDirectory && !search.trim()
                  ? `Loading 19,152+ PIN-code towns (${INDIAN_CITIES.length} cities ready)...`
                  : isPartialDigits
                    ? 'Enter all 6 digits for PIN lookup (e.g. 411038)'
                    : postalLookupError
                      ? postalLookupError
                      : !search.trim() && directoryStats.isLoaded
                        ? `${totalMatchCount.toLocaleString('en-IN')} locations (${directoryStats.totalPincodes.toLocaleString('en-IN')} PINs)`
                        : `${totalMatchCount.toLocaleString('en-IN')} matching ${
                            totalMatchCount === 1 ? 'location' : 'locations'
                          }`}
            </span>
            {!isSearchingPostal && totalMatchCount > MAX_VISIBLE_RESULTS ? (
              <span className="shrink-0">
                First {MAX_VISIBLE_RESULTS} — keep typing
              </span>
            ) : !search.trim() ? (
              <span className="shrink-0 text-slate-400">
                PIN &amp; towns supported
              </span>
            ) : null}
          </div>
        </div>

        <ul
          role="listbox"
          aria-label="Indian cities and PIN-code locations"
          className="max-h-56 sm:max-h-64 overflow-y-auto divide-y divide-slate-100"
        >
          {visibleCities.length > 0 ? (
            visibleCities.map((city) => {
              const label = formatIndianCity(city);
              const isSelected = value === label;
              const secondaryLabel = city.pincode
                ? city.district &&
                  city.district.toLowerCase() !== city.name.toLowerCase()
                  ? `${city.district} · ${city.pincode}, ${city.state}`
                  : `${city.pincode} · ${city.state}`
                : city.state;
              return (
                <li key={label}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(label);
                      setIsOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 sm:py-2 text-left text-xs sm:text-sm transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-blue-50 font-semibold text-blue-700'
                        : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <span className="min-w-0 flex items-center gap-1.5">
                      <span className="truncate font-medium">{city.name}</span>
                      {city.pincode ? (
                        <span className="shrink-0 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 border border-blue-200/70">
                          {city.pincode}
                        </span>
                      ) : null}
                    </span>
                    <span className="shrink-0 max-w-[46%] truncate text-[11px] text-slate-400">
                      {secondaryLabel}
                    </span>
                  </button>
                </li>
              );
            })
          ) : isSearchingPostal ? (
            <li className="px-3.5 py-4 text-center text-xs sm:text-sm text-slate-500">
              Looking up India Post PIN-code directory for &ldquo;{search}&rdquo;...
            </li>
          ) : (
            <li className="px-3.5 py-4 text-center text-xs sm:text-sm text-slate-500">
              {isPartialDigits
                ? 'Type all 6 digits of an Indian PIN code to see all towns and localities.'
                : `No Indian city, town, or PIN code found for “${search}”.`}
            </li>
          )}
        </ul>
      </div>
    ) : null;

  return (
    <div ref={containerRef} className="relative w-full">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
      >
        <svg
          className="h-4 w-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
          <circle cx="12" cy="10" r="3" />
        </svg>
      </span>

      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className={buttonClasses}
      >
        <span
          className={`truncate ${value ? 'text-slate-900' : 'text-slate-400'}`}
        >
          {value || placeholder}
        </span>
      </button>

      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500"
      >
        <svg
          className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </span>

      {dropdownElement && typeof document !== 'undefined'
        ? createPortal(dropdownElement, document.body)
        : null}
    </div>
  );
}
