import { SITE_CONFIG } from '../config/site';
import {
  HOME_SERVICES,
  SERVICE_CATEGORIES,
  type CategoryId,
  type HomeServiceItem,
  type ServiceCategory,
} from '../data/servicesData';
import type { BookingPaymentStatus, BookingRecord } from './networkStore';

export interface CommissionConfig {
  globalRatePercent: number;
  platformFeeInr: number;
  categoryRates: Record<string, number>;
  updatedAt: string;
}

export type OfferDiscountType = 'percentage' | 'flat';

export interface OfferCoupon {
  id: string;
  code: string;
  title: string;
  description: string;
  discountType: OfferDiscountType;
  discountValue: number;
  maxDiscount?: number;
  minOrderAmount: number;
  categoryId: string; // 'all' or CategoryId
  validUntil: string; // YYYY-MM-DD
  usageLimit: number;
  usedCount: number;
  isActive: boolean;
  createdAt: string;
}

export interface PlatformSettings {
  brandName: string;
  supportEmail: string;
  supportPhone: string;
  currency: 'INR';
  taxPercent: number;
  cancellationWindowHours: number;
  requireWorkerApproval: boolean;
  enableCoupons: boolean;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  updatedAt: string;
}

export interface BookingFinancialSummary {
  grossAmount: number;
  discountAmount: number;
  platformFeeAmount: number;
  netPayableAmount: number;
  commissionRate: number;
  commissionAmount: number;
  workerPayout: number;
  paymentStatus: BookingPaymentStatus;
  refundAmount: number;
}

export const CATEGORIES_KEY = 'snhn_categories_v1';
export const SERVICES_KEY = 'snhn_services_v1';
export const COMMISSION_KEY = 'snhn_commission_v2';
export const OFFERS_KEY = 'snhn_offers_v1';
export const SETTINGS_KEY = 'snhn_platform_settings_v1';

export const DEFAULT_COMMISSION_CONFIG: CommissionConfig = {
  globalRatePercent: 0,
  platformFeeInr: 0,
  categoryRates: {},
  updatedAt: '2026-01-01T00:00:00.000Z',
};

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  brandName: SITE_CONFIG.brandName,
  supportEmail: SITE_CONFIG.contactEmail,
  supportPhone: SITE_CONFIG.contactPhone,
  currency: 'INR',
  taxPercent: 0,
  cancellationWindowHours: 6,
  requireWorkerApproval: false,
  enableCoupons: false,
  maintenanceMode: false,
  maintenanceMessage:
    'Scheduled platform maintenance is currently underway. New bookings may be temporarily paused.',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

export const DEFAULT_OFFERS: OfferCoupon[] = [
  {
    id: 'OFR-WELCOME15',
    code: 'WELCOME15',
    title: 'Welcome Neighborhood Offer',
    description: 'Get 15% off on any home service booking up to ₹150.',
    discountType: 'percentage',
    discountValue: 15,
    maxDiscount: 150,
    minOrderAmount: 199,
    categoryId: 'all',
    validUntil: '2027-12-31',
    usageLimit: 500,
    usedCount: 0,
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'OFR-FIX50',
    code: 'FIX50',
    title: 'Instant ₹50 Repair Discount',
    description: 'Flat ₹50 off on plumbing, electrical, or carpentry bookings.',
    discountType: 'flat',
    discountValue: 50,
    minOrderAmount: 299,
    categoryId: 'plumbing',
    validUntil: '2027-12-31',
    usageLimit: 250,
    usedCount: 0,
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

export const CATEGORY_GRADIENT_PRESETS: {
  label: string;
  accentBg: string;
  bgClass: string;
}[] = [
  { label: 'Ocean Blue', accentBg: 'bg-sky-50', bgClass: 'from-[#0369a1] to-[#075985]' },
  { label: 'Emerald Green', accentBg: 'bg-emerald-50', bgClass: 'from-[#047857] to-[#064e3b]' },
  { label: 'Royal Indigo', accentBg: 'bg-indigo-50', bgClass: 'from-[#4338ca] to-[#312e81]' },
  { label: 'Warm Amber', accentBg: 'bg-amber-50', bgClass: 'from-[#b45309] to-[#92400e]' },
  { label: 'Deep Teal', accentBg: 'bg-teal-50', bgClass: 'from-[#0e6b73] to-[#084d54]' },
  { label: 'Crimson Rose', accentBg: 'bg-rose-50', bgClass: 'from-[#be123c] to-[#881337]' },
  { label: 'Violet Glow', accentBg: 'bg-violet-50', bgClass: 'from-[#6d28d9] to-[#4c1d95]' },
  { label: 'Slate Dark', accentBg: 'bg-slate-100', bgClass: 'from-[#334155] to-[#0f172a]' },
];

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
    // Ignore storage quota errors
  }
}

export function getSeedCategories(): ServiceCategory[] {
  return SERVICE_CATEGORIES.map((cat) => ({
    ...cat,
    isActive: cat.isActive ?? true,
  }));
}

export function getSeedServices(): HomeServiceItem[] {
  return HOME_SERVICES.map((svc) => ({
    ...svc,
    isActive: svc.isActive ?? true,
  }));
}

export function loadCategories(): ServiceCategory[] {
  const stored = readJson<ServiceCategory[] | null>(CATEGORIES_KEY, null);
  if (stored && Array.isArray(stored) && stored.length > 0) {
    return stored.map((cat) => ({
      ...cat,
      isActive: cat.isActive ?? true,
    }));
  }
  return getSeedCategories();
}

export function saveCategories(categories: ServiceCategory[]): void {
  writeJson(CATEGORIES_KEY, categories);
}

export function loadServices(): HomeServiceItem[] {
  const stored = readJson<HomeServiceItem[] | null>(SERVICES_KEY, null);
  if (stored && Array.isArray(stored) && stored.length > 0) {
    return stored.map((svc) => ({
      ...svc,
      isActive: svc.isActive ?? true,
    }));
  }
  return getSeedServices();
}

export function saveServices(services: HomeServiceItem[]): void {
  writeJson(SERVICES_KEY, services);
}

export function loadCommissionConfig(): CommissionConfig {
  const stored = readJson<Partial<CommissionConfig> | null>(
    COMMISSION_KEY,
    null
  );
  if (!stored) return DEFAULT_COMMISSION_CONFIG;
  return {
    globalRatePercent:
      typeof stored.globalRatePercent === 'number'
        ? stored.globalRatePercent
        : DEFAULT_COMMISSION_CONFIG.globalRatePercent,
    platformFeeInr:
      typeof stored.platformFeeInr === 'number'
        ? stored.platformFeeInr
        : DEFAULT_COMMISSION_CONFIG.platformFeeInr,
    categoryRates: stored.categoryRates ?? DEFAULT_COMMISSION_CONFIG.categoryRates,
    updatedAt: stored.updatedAt ?? DEFAULT_COMMISSION_CONFIG.updatedAt,
  };
}

export function saveCommissionConfig(config: CommissionConfig): void {
  writeJson(COMMISSION_KEY, config);
}

export function loadOffers(): OfferCoupon[] {
  const stored = readJson<OfferCoupon[] | null>(OFFERS_KEY, null);
  if (stored && Array.isArray(stored)) {
    return stored;
  }
  return DEFAULT_OFFERS;
}

export function saveOffers(offers: OfferCoupon[]): void {
  writeJson(OFFERS_KEY, offers);
}

export function loadPlatformSettings(): PlatformSettings {
  const stored = readJson<Partial<PlatformSettings> | null>(
    SETTINGS_KEY,
    null
  );
  if (!stored) return DEFAULT_PLATFORM_SETTINGS;
  return {
    ...DEFAULT_PLATFORM_SETTINGS,
    ...stored,
  };
}

export function savePlatformSettings(settings: PlatformSettings): void {
  writeJson(SETTINGS_KEY, settings);
}

export function getCommissionRateForCategory(
  categoryId: CategoryId,
  config: CommissionConfig
): number {
  const override = config.categoryRates[categoryId];
  if (typeof override === 'number' && Number.isFinite(override)) {
    return Math.max(0, Math.min(50, override));
  }
  return Math.max(0, Math.min(50, config.globalRatePercent));
}

export interface CouponValidationResult {
  valid: boolean;
  offer?: OfferCoupon;
  discountAmount: number;
  message: string;
}

export function evaluateOfferCoupon(
  rawCode: string,
  offers: OfferCoupon[],
  orderAmount: number,
  categoryId: CategoryId
): CouponValidationResult {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return { valid: false, discountAmount: 0, message: 'Enter a promo code.' };
  }

  const offer = offers.find((o) => o.code.trim().toUpperCase() === code);
  if (!offer) {
    return { valid: false, discountAmount: 0, message: 'Invalid coupon code.' };
  }
  if (!offer.isActive) {
    return {
      valid: false,
      discountAmount: 0,
      message: 'This offer is currently paused.',
    };
  }
  const todayIso = new Date().toISOString().slice(0, 10);
  if (offer.validUntil && offer.validUntil < todayIso) {
    return {
      valid: false,
      discountAmount: 0,
      message: 'This coupon has expired.',
    };
  }
  if (offer.usageLimit > 0 && offer.usedCount >= offer.usageLimit) {
    return {
      valid: false,
      discountAmount: 0,
      message: 'Coupon usage limit has been reached.',
    };
  }
  if (offer.categoryId !== 'all' && offer.categoryId !== categoryId) {
    return {
      valid: false,
      discountAmount: 0,
      message: 'This coupon is not valid for the selected service category.',
    };
  }
  if (orderAmount < offer.minOrderAmount) {
    return {
      valid: false,
      discountAmount: 0,
      message: `Minimum order value of ₹${offer.minOrderAmount} is required.`,
    };
  }

  let discount =
    offer.discountType === 'percentage'
      ? Math.round((orderAmount * offer.discountValue) / 100)
      : offer.discountValue;

  if (
    offer.discountType === 'percentage' &&
    typeof offer.maxDiscount === 'number' &&
    offer.maxDiscount > 0
  ) {
    discount = Math.min(discount, offer.maxDiscount);
  }
  discount = Math.max(0, Math.min(discount, orderAmount));

  return {
    valid: true,
    offer,
    discountAmount: discount,
    message: `${offer.code} applied — you save ₹${discount}!`,
  };
}

export function computeBookingFinancials(
  booking: BookingRecord,
  _services: HomeServiceItem[],
  commissionConfig: CommissionConfig
): BookingFinancialSummary {
  const grossAmount =
    typeof booking.earningsAmount === 'number' && booking.earningsAmount >= 0
      ? booking.earningsAmount
      : 0;

  const discountAmount = Math.max(0, booking.discountAmount ?? 0);
  const platformFeeAmount = Math.max(0, booking.platformFeeAmount ?? 0);

  const discountedBase = Math.max(0, grossAmount - discountAmount);
  const netPayableAmount =
    grossAmount > 0 ? discountedBase + platformFeeAmount : 0;

  const commissionRate = getCommissionRateForCategory(
    booking.categoryId,
    commissionConfig
  );

  const commissionAmount =
    grossAmount > 0 ? Math.round((grossAmount * commissionRate) / 100) : 0;

  const workerPayout = Math.max(0, grossAmount - commissionAmount);

  const paymentStatus: BookingPaymentStatus =
    booking.paymentStatus ??
    (booking.status === 'Completed' && typeof booking.earningsAmount === 'number'
      ? 'Paid'
      : 'Pending');

  const refundAmount =
    paymentStatus === 'Refunded'
      ? booking.refundAmount ?? netPayableAmount
      : 0;

  return {
    grossAmount,
    discountAmount,
    platformFeeAmount,
    netPayableAmount,
    commissionRate,
    commissionAmount,
    workerPayout,
    paymentStatus,
    refundAmount,
  };
}

export function downloadCsvFile(
  filename: string,
  headers: string[],
  rows: (string | number | boolean | undefined | null)[][]
): void {
  const escapeCell = (val: string | number | boolean | undefined | null) => {
    const str = val === undefined || val === null ? '' : String(val);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvLines = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ];
  const blob = new Blob([csvLines.join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
