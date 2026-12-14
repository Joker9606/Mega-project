import type { CategoryId } from '../data/servicesData';

export type AuthMode = 'register' | 'login';
export type UserRole = 'consumer' | 'worker';
export type AuthenticatedRole = UserRole | 'admin';

export interface RegisterConsumerValues {
  name: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  password: string;
}

export interface RegisterWorkerValues {
  name: string;
  phone: string;
  email: string;
  city: string;
  serviceCategories: CategoryId[];
  serviceType: string;
  aadhaar: string;
  password: string;
}

export interface LoginValues {
  identifier: string;
  password: string;
}

export type AuthFieldName =
  | 'name'
  | 'phone'
  | 'email'
  | 'city'
  | 'address'
  | 'serviceCategories'
  | 'serviceType'
  | 'aadhaar'
  | 'identifier'
  | 'password';

export type FieldErrors = Partial<Record<AuthFieldName, string>>;

const LETTERS_AND_SPACES_REGEX = /^[A-Za-z\s]+$/;
const PHONE_10_DIGITS_REGEX = /^[0-9]{10}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ADDRESS_ALLOWED_REGEX = /^[A-Za-z0-9\s/,#.-]+$/;
const PASSWORD_COMPLEXITY_REGEX = /^(?=.*[A-Za-z])(?=.*\d).+$/;
const AADHAAR_FORMATTED_REGEX = /^\d{4}\s\d{4}\s\d{4}$/;

/**
 * Strips any character that is not an ASCII letter or space.
 */
export function sanitizeLettersAndSpaces(raw: string): {
  value: string;
  hadInvalidChars: boolean;
} {
  const sanitized = raw.replace(/[^A-Za-z\s]/g, '');
  return {
    value: sanitized,
    hadInvalidChars: sanitized !== raw,
  };
}

/**
 * Keeps only digits up to 10 characters for phone numbers.
 */
export function sanitizePhone(raw: string): {
  value: string;
  hadInvalidChars: boolean;
} {
  const digitsOnly = raw.replace(/\D/g, '');
  return {
    value: digitsOnly.slice(0, 10),
    hadInvalidChars: digitsOnly !== raw,
  };
}

/**
 * Formats up to 12 digits into 4-4-4 Aadhaar groups (XXXX XXXX XXXX).
 */
export function formatAadhaar(raw: string): {
  value: string;
  hadInvalidChars: boolean;
} {
  const withoutAllowedSeparators = raw.replace(/[\d\s-]/g, '');
  const digitsOnly = raw.replace(/\D/g, '').slice(0, 12);
  const formatted = digitsOnly.replace(/(\d{4})(?=\d)/g, '$1 ');
  return {
    value: formatted,
    hadInvalidChars: withoutAllowedSeparators.length > 0,
  };
}

export function validateName(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) {
    return 'Full name is required (letters and spaces only).';
  }
  if (!LETTERS_AND_SPACES_REGEX.test(trimmed) || !/[A-Za-z]/.test(trimmed)) {
    return 'Name must contain letters and spaces only.';
  }
  return undefined;
}

export function validatePhone(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) {
    return 'Phone number is required.';
  }
  if (!PHONE_10_DIGITS_REGEX.test(trimmed)) {
    return 'Enter a valid 10-digit phone number (numbers only).';
  }
  return undefined;
}

export function validateEmail(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) {
    return 'Email address is required.';
  }
  if (!EMAIL_REGEX.test(trimmed)) {
    return 'Enter a valid email address (e.g., name@domain.com).';
  }
  return undefined;
}

export function validateAddress(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) {
    return 'Address is required.';
  }
  if (!ADDRESS_ALLOWED_REGEX.test(trimmed)) {
    return 'Address can include only letters, numbers, spaces, and common symbols (/, ,, -, #, .).';
  }
  if (!/[A-Za-z0-9]/.test(trimmed)) {
    return 'Enter a valid address (must include letters or numbers).';
  }
  return undefined;
}

export function validateCity(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) {
    return 'Please select your city in India.';
  }
  return undefined;
}

export function validateServiceCategories(
  categories: CategoryId[]
): string | undefined {
  if (!categories || categories.length === 0) {
    return 'Select one job / service category you offer.';
  }
  if (categories.length > 1) {
    return 'You can choose only one job / service category.';
  }
  return undefined;
}

export function validateServiceType(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }
  if (!LETTERS_AND_SPACES_REGEX.test(trimmed) || !/[A-Za-z]/.test(trimmed)) {
    return 'Specialty note must contain letters and spaces only.';
  }
  return undefined;
}

export function validateAadhaar(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) {
    return 'Aadhaar number is required.';
  }
  if (!AADHAAR_FORMATTED_REGEX.test(trimmed)) {
    return 'Enter a valid 12-digit Aadhaar number (XXXX XXXX XXXX).';
  }
  return undefined;
}

export function validatePassword(value: string): string | undefined {
  if (!value) {
    return 'Password is required.';
  }
  if (value.length <= 8) {
    return 'Password must contain more than 8 characters.';
  }
  if (!PASSWORD_COMPLEXITY_REGEX.test(value)) {
    return 'Password must combine both letters and numbers.';
  }
  return undefined;
}

export function validateLoginIdentifier(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) {
    return 'Email address or 10-digit phone number is required.';
  }

  // If it looks like an email attempt (contains '@' or letters), validate as email
  if (trimmed.includes('@') || /[A-Za-z]/.test(trimmed)) {
    if (!EMAIL_REGEX.test(trimmed)) {
      return 'Enter a valid email address (name@domain.com) or 10-digit phone number.';
    }
    return undefined;
  }

  // Otherwise require 10 digits
  if (!PHONE_10_DIGITS_REGEX.test(trimmed)) {
    return 'Enter a valid 10-digit phone number or email address.';
  }
  return undefined;
}

export function validateAddressLabel(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) {
    return 'Address label is required (e.g., Home, Work).';
  }
  if (trimmed.length > 30) {
    return 'Address label must be 30 characters or fewer.';
  }
  if (!/[A-Za-z0-9]/.test(trimmed)) {
    return 'Address label must include letters or numbers.';
  }
  return undefined;
}

export function hasInvalidAddressChars(value: string): boolean {
  return Boolean(value) && /[^A-Za-z0-9\s/,#.-]/.test(value);
}

export function getPasswordRequirements(value: string): {
  hasLetter: boolean;
  hasNumber: boolean;
  isValid: boolean;
} {
  const hasLetter = /[A-Za-z]/.test(value);
  const hasNumber = /\d/.test(value);
  return {
    hasLetter,
    hasNumber,
    isValid: hasLetter && hasNumber,
  };
}

export function validateBio(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (trimmed.length < 10) {
    return 'Profile summary should be at least 10 characters (or leave blank).';
  }
  if (trimmed.length > 400) {
    return 'Profile summary must be 400 characters or fewer.';
  }
  return undefined;
}

export function validateAlternatePhone(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (!PHONE_10_DIGITS_REGEX.test(trimmed)) {
    return 'Enter a valid 10-digit alternate / WhatsApp number (numbers only).';
  }
  return undefined;
}

export function validateExperienceYears(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || !Number.isInteger(num) || num < 0 || num > 60) {
    return 'Enter whole years of experience between 0 and 60.';
  }
  return undefined;
}

export function validateTagEntry(
  value: string,
  label: string
): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return `Enter a ${label} name to add.`;
  if (trimmed.length < 2) {
    return `${label} must be at least 2 characters.`;
  }
  if (trimmed.length > 40) {
    return `${label} must be 40 characters or fewer.`;
  }
  return undefined;
}

const RESERVED_ADMIN_EMAIL = 'admin@gmail.com';
const RESERVED_ADMIN_SECRET = 'admin123';

export function isReservedPlatformEmail(email: string): boolean {
  return email.trim().toLowerCase() === RESERVED_ADMIN_EMAIL;
}

export function verifyPlatformAdminAccess(
  identifier: string,
  password: string
): boolean {
  return (
    identifier.trim().toLowerCase() === RESERVED_ADMIN_EMAIL &&
    password === RESERVED_ADMIN_SECRET
  );
}


