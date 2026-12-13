import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type { HomeServiceItem, ServiceCategory } from '../data/servicesData';
import type {
  CommissionConfig,
  OfferCoupon,
  PlatformSettings,
} from '../utils/adminStore';
import type {
  BookingRecord,
  ReviewRecord,
  StoredAccount,
  SupportTicketRecord,
} from '../utils/networkStore';
import { db } from './config';

export const FIRESTORE_COLLECTIONS = {
  accounts: 'accounts',
  bookings: 'bookings',
  reviews: 'reviews',
  supportTickets: 'supportTickets',
  platformConfig: 'platformConfig',
} as const;

export const PLATFORM_CONFIG_DOCS = {
  categories: 'categories',
  services: 'services',
  commission: 'commission',
  offers: 'offers',
  settings: 'settings',
} as const;

/**
 * Recursively removes `undefined` fields so Firestore `setDoc` never rejects
 * objects with optional TypeScript properties.
 */
export function sanitizeForFirestore<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => sanitizeForFirestore(item)) as unknown as T;
  }

  if (value !== null && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (entry !== undefined) {
        result[key] = sanitizeForFirestore(entry);
      }
    }
    return result as T;
  }

  return value;
}

function toAccountFirestoreDoc(account: StoredAccount): Record<string, unknown> {
  // Never persist plaintext passwords in Firestore
  const { password: _omittedPassword, ...safeAccount } = account;
  return sanitizeForFirestore({
    ...safeAccount,
    emailLower: account.email.trim().toLowerCase(),
  });
}

function fromAccountFirestoreDoc(
  data: Record<string, unknown>,
  docId: string
): StoredAccount {
  const { emailLower: _omittedEmailLower, ...rest } = data;
  return {
    ...(rest as Omit<StoredAccount, 'password'>),
    id: typeof data.id === 'string' && data.id ? data.id : docId,
    password: '',
  };
}

function sortByCreatedAtDesc<T extends { createdAt?: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const timeA = a.createdAt ? Date.parse(a.createdAt) : 0;
    const timeB = b.createdAt ? Date.parse(b.createdAt) : 0;
    return (Number.isFinite(timeB) ? timeB : 0) - (Number.isFinite(timeA) ? timeA : 0);
  });
}

function sortByCreatedAtAsc<T extends { createdAt?: string; id?: string }>(
  items: T[]
): T[] {
  return [...items].sort((a, b) => {
    const timeA = a.createdAt ? Date.parse(a.createdAt) : 0;
    const timeB = b.createdAt ? Date.parse(b.createdAt) : 0;
    if (timeA !== timeB) {
      return (Number.isFinite(timeA) ? timeA : 0) - (Number.isFinite(timeB) ? timeB : 0);
    }
    return (a.id ?? '').localeCompare(b.id ?? '');
  });
}

export async function saveAccountToFirestore(
  account: StoredAccount
): Promise<void> {
  await setDoc(
    doc(db, FIRESTORE_COLLECTIONS.accounts, account.id),
    toAccountFirestoreDoc(account)
  );
}

export async function findAccountInFirestore(criteria: {
  uid?: string;
  email?: string;
  phone?: string;
}): Promise<StoredAccount | null> {
  const accountsRef = collection(db, FIRESTORE_COLLECTIONS.accounts);

  if (criteria.uid) {
    const snap = await getDocs(
      query(accountsRef, where('firebaseUid', '==', criteria.uid), limit(1))
    );
    if (!snap.empty) {
      const d = snap.docs[0];
      return fromAccountFirestoreDoc(d.data() as Record<string, unknown>, d.id);
    }
  }

  if (criteria.email) {
    const lower = criteria.email.trim().toLowerCase();
    const byLower = await getDocs(
      query(accountsRef, where('emailLower', '==', lower), limit(1))
    );
    if (!byLower.empty) {
      const d = byLower.docs[0];
      return fromAccountFirestoreDoc(d.data() as Record<string, unknown>, d.id);
    }
    const byExact = await getDocs(
      query(accountsRef, where('email', '==', criteria.email.trim()), limit(1))
    );
    if (!byExact.empty) {
      const d = byExact.docs[0];
      return fromAccountFirestoreDoc(d.data() as Record<string, unknown>, d.id);
    }
  }

  if (criteria.phone) {
    const byPhone = await getDocs(
      query(accountsRef, where('phone', '==', criteria.phone.trim()), limit(1))
    );
    if (!byPhone.empty) {
      const d = byPhone.docs[0];
      return fromAccountFirestoreDoc(d.data() as Record<string, unknown>, d.id);
    }
  }

  return null;
}

export async function deleteAccountFromFirestore(accountId: string): Promise<void> {
  await deleteDoc(doc(db, FIRESTORE_COLLECTIONS.accounts, accountId));
}

export async function saveBookingToFirestore(
  booking: BookingRecord
): Promise<void> {
  await setDoc(
    doc(db, FIRESTORE_COLLECTIONS.bookings, booking.id),
    sanitizeForFirestore(booking)
  );
}

export async function deleteBookingFromFirestore(bookingId: string): Promise<void> {
  await deleteDoc(doc(db, FIRESTORE_COLLECTIONS.bookings, bookingId));
}

export async function saveReviewToFirestore(
  review: ReviewRecord
): Promise<void> {
  await setDoc(
    doc(db, FIRESTORE_COLLECTIONS.reviews, review.id),
    sanitizeForFirestore(review)
  );
}

export async function deleteReviewFromFirestore(reviewId: string): Promise<void> {
  await deleteDoc(doc(db, FIRESTORE_COLLECTIONS.reviews, reviewId));
}

export async function saveSupportTicketToFirestore(
  ticket: SupportTicketRecord
): Promise<void> {
  await setDoc(
    doc(db, FIRESTORE_COLLECTIONS.supportTickets, ticket.id),
    sanitizeForFirestore(ticket)
  );
}

export async function savePlatformCategoriesToFirestore(
  categories: ServiceCategory[]
): Promise<void> {
  await setDoc(
    doc(
      db,
      FIRESTORE_COLLECTIONS.platformConfig,
      PLATFORM_CONFIG_DOCS.categories
    ),
    sanitizeForFirestore({ items: categories, updatedAt: new Date().toISOString() })
  );
}

export async function savePlatformServicesToFirestore(
  services: HomeServiceItem[]
): Promise<void> {
  await setDoc(
    doc(
      db,
      FIRESTORE_COLLECTIONS.platformConfig,
      PLATFORM_CONFIG_DOCS.services
    ),
    sanitizeForFirestore({ items: services, updatedAt: new Date().toISOString() })
  );
}

export async function saveCommissionConfigToFirestore(
  config: CommissionConfig
): Promise<void> {
  await setDoc(
    doc(
      db,
      FIRESTORE_COLLECTIONS.platformConfig,
      PLATFORM_CONFIG_DOCS.commission
    ),
    sanitizeForFirestore(config)
  );
}

export async function saveOffersToFirestore(offers: OfferCoupon[]): Promise<void> {
  await setDoc(
    doc(db, FIRESTORE_COLLECTIONS.platformConfig, PLATFORM_CONFIG_DOCS.offers),
    sanitizeForFirestore({ items: offers, updatedAt: new Date().toISOString() })
  );
}

export async function savePlatformSettingsToFirestore(
  settings: PlatformSettings
): Promise<void> {
  await setDoc(
    doc(
      db,
      FIRESTORE_COLLECTIONS.platformConfig,
      PLATFORM_CONFIG_DOCS.settings
    ),
    sanitizeForFirestore(settings)
  );
}

export interface FirestoreSyncHandlers {
  onAccounts: (accounts: StoredAccount[]) => void;
  onBookings: (bookings: BookingRecord[]) => void;
  onReviews: (reviews: ReviewRecord[]) => void;
  onSupportTickets: (tickets: SupportTicketRecord[]) => void;
  onCategories: (categories: ServiceCategory[]) => void;
  onServices: (services: HomeServiceItem[]) => void;
  onCommissionConfig: (config: CommissionConfig) => void;
  onOffers: (offers: OfferCoupon[]) => void;
  onPlatformSettings: (settings: PlatformSettings) => void;
  onError?: (scope: string, error: Error) => void;
}

/**
 * Subscribes to all core Firestore collections and platform configuration docs.
 * Returns a cleanup function that detaches every active listener.
 */
export function subscribeToFirestoreData(
  handlers: FirestoreSyncHandlers
): Unsubscribe {
  const handleErr = (scope: string) => (err: Error) => {
    handlers.onError?.(scope, err);
  };

  const unsubAccounts = onSnapshot(
    collection(db, FIRESTORE_COLLECTIONS.accounts),
    (snapshot) => {
      if (snapshot.metadata.fromCache && snapshot.empty) return;
      const list = snapshot.docs.map((d) =>
        fromAccountFirestoreDoc(d.data() as Record<string, unknown>, d.id)
      );
      handlers.onAccounts(sortByCreatedAtAsc(list));
    },
    handleErr('accounts')
  );

  const unsubBookings = onSnapshot(
    collection(db, FIRESTORE_COLLECTIONS.bookings),
    (snapshot) => {
      if (snapshot.metadata.fromCache && snapshot.empty) return;
      const list = snapshot.docs.map((d) => d.data() as BookingRecord);
      handlers.onBookings(sortByCreatedAtDesc(list));
    },
    handleErr('bookings')
  );

  const unsubReviews = onSnapshot(
    collection(db, FIRESTORE_COLLECTIONS.reviews),
    (snapshot) => {
      if (snapshot.metadata.fromCache && snapshot.empty) return;
      const list = snapshot.docs.map((d) => d.data() as ReviewRecord);
      handlers.onReviews(sortByCreatedAtDesc(list));
    },
    handleErr('reviews')
  );

  const unsubTickets = onSnapshot(
    collection(db, FIRESTORE_COLLECTIONS.supportTickets),
    (snapshot) => {
      if (snapshot.metadata.fromCache && snapshot.empty) return;
      const list = snapshot.docs.map((d) => d.data() as SupportTicketRecord);
      handlers.onSupportTickets(sortByCreatedAtDesc(list));
    },
    handleErr('supportTickets')
  );

  const unsubConfig = onSnapshot(
    collection(db, FIRESTORE_COLLECTIONS.platformConfig),
    (snapshot) => {
      for (const docSnap of snapshot.docs) {
        const data = docSnap.data() as Record<string, unknown>;
        switch (docSnap.id) {
          case PLATFORM_CONFIG_DOCS.categories:
            if (Array.isArray(data.items) && data.items.length > 0) {
              handlers.onCategories(data.items as ServiceCategory[]);
            }
            break;
          case PLATFORM_CONFIG_DOCS.services:
            if (Array.isArray(data.items) && data.items.length > 0) {
              handlers.onServices(data.items as HomeServiceItem[]);
            }
            break;
          case PLATFORM_CONFIG_DOCS.commission:
            handlers.onCommissionConfig(data as unknown as CommissionConfig);
            break;
          case PLATFORM_CONFIG_DOCS.offers:
            if (Array.isArray(data.items)) {
              handlers.onOffers(data.items as OfferCoupon[]);
            }
            break;
          case PLATFORM_CONFIG_DOCS.settings:
            handlers.onPlatformSettings(data as unknown as PlatformSettings);
            break;
        }
      }
    },
    handleErr('platformConfig')
  );

  return () => {
    unsubAccounts();
    unsubBookings();
    unsubReviews();
    unsubTickets();
    unsubConfig();
  };
}
