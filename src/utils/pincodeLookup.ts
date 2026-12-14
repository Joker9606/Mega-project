import {
  formatIndianCity,
  type IndianCity,
  normalizeStateToken,
} from '../data/indianCities';

interface PostalApiPostOffice {
  Name?: string;
  BranchType?: string;
  DeliveryStatus?: string;
  District?: string;
  Block?: string;
  Region?: string;
  State?: string;
  Pincode?: string;
}

interface PostalApiResponseItem {
  Status?: string;
  Message?: string;
  PostOffice?: PostalApiPostOffice[] | null;
}

export interface PincodeLookupResult {
  cities: IndianCity[];
  source: 'cache' | 'live' | 'error';
  error?: string;
}

const CACHE_KEY = 'snhn_pincode_lookup_cache_v1';
const MAX_CACHE_ENTRIES = 120;
const REQUEST_TIMEOUT_MS = 6500;

const CANONICAL_STATE_NAMES: Record<string, string> = {
  'andaman and nicobar islands': 'Andaman and Nicobar Islands',
  'andhra pradesh': 'Andhra Pradesh',
  'arunachal pradesh': 'Arunachal Pradesh',
  assam: 'Assam',
  bihar: 'Bihar',
  chandigarh: 'Chandigarh',
  chhattisgarh: 'Chhattisgarh',
  'dadra and nagar haveli and daman and diu':
    'Dadra and Nagar Haveli and Daman and Diu',
  delhi: 'Delhi',
  goa: 'Goa',
  gujarat: 'Gujarat',
  haryana: 'Haryana',
  'himachal pradesh': 'Himachal Pradesh',
  'jammu and kashmir': 'Jammu and Kashmir',
  jharkhand: 'Jharkhand',
  karnataka: 'Karnataka',
  kerala: 'Kerala',
  ladakh: 'Ladakh',
  lakshadweep: 'Lakshadweep',
  'madhya pradesh': 'Madhya Pradesh',
  maharashtra: 'Maharashtra',
  manipur: 'Manipur',
  meghalaya: 'Meghalaya',
  mizoram: 'Mizoram',
  nagaland: 'Nagaland',
  odisha: 'Odisha',
  puducherry: 'Puducherry',
  punjab: 'Punjab',
  rajasthan: 'Rajasthan',
  sikkim: 'Sikkim',
  'tamil nadu': 'Tamil Nadu',
  telangana: 'Telangana',
  tripura: 'Tripura',
  'uttar pradesh': 'Uttar Pradesh',
  uttarakhand: 'Uttarakhand',
  'west bengal': 'West Bengal',
};

const memoryCache = new Map<string, IndianCity[]>();

function loadPersistedCache(): Record<string, IndianCity[]> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function getCachedEntry(key: string): IndianCity[] | undefined {
  const inMemory = memoryCache.get(key);
  if (inMemory) return inMemory;

  const persisted = loadPersistedCache();
  const fromStorage = persisted[key];
  if (Array.isArray(fromStorage)) {
    memoryCache.set(key, fromStorage);
    return fromStorage;
  }
  return undefined;
}

function setCachedEntry(key: string, value: IndianCity[]): void {
  memoryCache.set(key, value);
  if (typeof window === 'undefined') return;
  try {
    const persisted = loadPersistedCache();
    const keys = Object.keys(persisted);
    if (keys.length >= MAX_CACHE_ENTRIES) {
      delete persisted[keys[0]];
    }
    persisted[key] = value;
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(persisted));
  } catch {
    // Ignore storage quota errors
  }
}

export function isValidIndianPincode(value: string): boolean {
  return /^[1-9]\d{5}$/.test(value.trim());
}

function toCanonicalState(rawState?: string): string {
  const trimmed = (rawState ?? '').trim();
  if (!trimmed) return 'India';
  const normalized = normalizeStateToken(trimmed);
  return CANONICAL_STATE_NAMES[normalized] ?? trimmed;
}

function cleanPostOfficeName(name: string): string {
  return name
    .replace(/\s+(S\.O|B\.O|H\.O|G\.P\.O|SO|BO|HO|GPO)$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function transformPostOffices(
  offices: PostalApiPostOffice[],
  isPincodeQuery: boolean
): IndianCity[] {
  const seenLabels = new Set<string>();
  const results: IndianCity[] = [];

  const sortedOffices = [...offices].sort((a, b) => {
    const rank = (office: PostalApiPostOffice) => {
      const bt = (office.BranchType ?? '').toLowerCase();
      if (bt.includes('head')) return 0;
      if (bt.includes('sub')) return 1;
      return 2;
    };
    return (
      rank(a) - rank(b) ||
      (a.Name ?? '').localeCompare(b.Name ?? '', 'en-IN')
    );
  });

  if (isPincodeQuery && sortedOffices.length > 0) {
    const first = sortedOffices[0];
    const pin = (first.Pincode ?? '').trim();
    const district = (first.District ?? '').trim();
    const state = toCanonicalState(first.State);
    if (pin && district) {
      const hasDistrictNamedOffice = sortedOffices.some(
        (office) =>
          cleanPostOfficeName(office.Name ?? '').toLowerCase() ===
          district.toLowerCase()
      );
      if (!hasDistrictNamedOffice) {
        const summaryEntry: IndianCity = {
          name: district,
          district,
          state,
          pincode: pin,
        };
        const label = formatIndianCity(summaryEntry);
        seenLabels.add(label.toLowerCase());
        results.push(summaryEntry);
      }
    }
  }

  for (const office of sortedOffices) {
    const rawName = (office.Name ?? '').trim();
    const name = cleanPostOfficeName(rawName);
    const district = (office.District ?? '').trim();
    const state = toCanonicalState(office.State);
    const pincode = (office.Pincode ?? '').trim();
    if (!name || !state || !pincode) continue;

    const entry: IndianCity = {
      name,
      district: district || undefined,
      state,
      pincode,
      aliases:
        office.Block &&
        office.Block.trim().toLowerCase() !== 'na' &&
        office.Block.trim().toLowerCase() !== name.toLowerCase()
          ? [office.Block.trim()]
          : undefined,
    };

    const label = formatIndianCity(entry).toLowerCase();
    if (!seenLabels.has(label)) {
      seenLabels.add(label);
      results.push(entry);
    }
  }

  return results;
}

export async function lookupIndianPincodeOrPlace(
  rawQuery: string,
  externalSignal?: AbortSignal
): Promise<PincodeLookupResult> {
  const query = rawQuery.trim();
  const isPin = isValidIndianPincode(query);
  const alphaOnly = query.replace(/[^a-zA-Z\s]/g, '').trim();

  if (!isPin && alphaOnly.length < 3) {
    return { cities: [], source: 'cache' };
  }

  const cacheKey = isPin
    ? `pin:${query}`
    : `place:${alphaOnly.toLowerCase().replace(/\s+/g, ' ')}`;

  const cached = getCachedEntry(cacheKey);
  if (cached) {
    return { cities: cached, source: 'cache' };
  }

  const endpoint = isPin
    ? `https://api.postalpincode.in/pincode/${encodeURIComponent(query)}`
    : `https://api.postalpincode.in/postoffice/${encodeURIComponent(alphaOnly)}`;

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const response = await fetch(endpoint, {
      method: 'GET',
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`Postal lookup returned ${response.status}`);
    }

    const payload = (await response.json()) as PostalApiResponseItem[];
    const firstItem = Array.isArray(payload) ? payload[0] : undefined;
    const offices =
      firstItem?.Status === 'Success' && Array.isArray(firstItem.PostOffice)
        ? firstItem.PostOffice
        : [];

    const cities = transformPostOffices(offices, isPin);
    if (cities.length > 0 || firstItem?.Status === 'Error') {
      setCachedEntry(cacheKey, cities);
    }

    return { cities, source: 'live' };
  } catch (err) {
    if (externalSignal?.aborted) {
      throw err;
    }
    return {
      cities: [],
      source: 'error',
      error:
        err instanceof Error
          ? err.message
          : 'Unable to reach India Post PIN lookup',
    };
  } finally {
    window.clearTimeout(timeoutId);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}
