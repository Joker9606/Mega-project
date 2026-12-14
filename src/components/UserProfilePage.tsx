import { useMemo, useState, type FormEvent } from 'react';
import { SERVICE_CATEGORIES, type CategoryId } from '../data/servicesData';
import {
  getPasswordRequirements,
  hasInvalidAddressChars,
  sanitizeLettersAndSpaces,
  sanitizePhone,
  validateAddress,
  validateAddressLabel,
  validateCity,
  validateEmail,
  validateName,
  validatePassword,
  validatePhone,
  validateServiceCategories,
  validateServiceType,
} from '../utils/authValidation';
import {
  getAccountSavedAddresses,
  type SavedAddress,
  type StoredAccount,
} from '../utils/networkStore';
import { AppHeader } from './AppHeader';
import { CitySelector } from './CitySelector';

export type ProfileSectionId = 'personal' | 'addresses' | 'contact' | 'password';

export interface PersonalDetailsUpdate {
  name: string;
  city: string;
  serviceCategoryIds?: CategoryId[];
  serviceDetails?: string;
  isAvailable?: boolean;
}

export interface ContactInfoUpdate {
  phone: string;
  email: string;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
}

interface UserProfilePageProps {
  account: StoredAccount;
  bookingsCount: number;
  initialSection?: ProfileSectionId;
  onBack: () => void;
  onOpenMyBookings: () => void;
  onOpenHelpSupport?: () => void;
  onLogout: () => void;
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
}

const PROFILE_SECTIONS: {
  id: ProfileSectionId;
  label: string;
  subtitle: string;
}[] = [
  {
    id: 'personal',
    label: 'Personal Details',
    subtitle: 'Name, city & profile info',
  },
  {
    id: 'addresses',
    label: 'Saved Addresses',
    subtitle: 'Manage service locations',
  },
  {
    id: 'contact',
    label: 'Contact Information',
    subtitle: 'Phone number & email',
  },
  {
    id: 'password',
    label: 'Change Password',
    subtitle: 'Update login credentials',
  },
];

const ADDRESS_LABEL_PRESETS = ['Home', 'Work', 'Family', 'Other'];

function getInputClasses(hasError: boolean, extraRightPadding = false): string {
  const base =
    'w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:outline-none focus:ring-2';
  const padding = extraRightPadding ? 'pr-11' : '';
  const state = hasError
    ? 'border-red-500 bg-red-50/30 focus:border-red-500 focus:ring-red-500/20'
    : 'border-slate-200 bg-white hover:border-slate-300 focus:border-blue-600 focus:ring-blue-600/15';
  return `${base} ${padding} ${state}`;
}

function formatMemberSince(iso: string): string {
  if (!iso) return 'Recently joined';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Recently joined';
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function SectionIcon({ id }: { id: ProfileSectionId }) {
  switch (id) {
    case 'personal':
      return (
        <svg
          aria-hidden="true"
          className="h-4 w-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      );
    case 'addresses':
      return (
        <svg
          aria-hidden="true"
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
      );
    case 'contact':
      return (
        <svg
          aria-hidden="true"
          className="h-4 w-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
        </svg>
      );
    case 'password':
      return (
        <svg
          aria-hidden="true"
          className="h-4 w-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
      );
  }
}

interface PasswordToggleFieldProps {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  autoComplete: string;
  error?: string;
  show: boolean;
  onToggleShow: () => void;
  onChange: (value: string) => void;
  onBlur?: () => void;
}

function PasswordToggleField({
  id,
  label,
  value,
  placeholder,
  autoComplete,
  error,
  show,
  onToggleShow,
  onChange,
  onBlur,
}: PasswordToggleFieldProps) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-sm font-medium text-slate-800"
      >
        {label} <span className="text-red-500">*</span>
      </label>
      <div className="relative">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          value={value}
          placeholder={placeholder}
          autoComplete={autoComplete}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          className={getInputClasses(Boolean(error), true)}
        />
        <button
          type="button"
          onClick={onToggleShow}
          aria-label={show ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
        >
          {show ? (
            <svg
              aria-hidden="true"
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
              <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
              <line x1="1" x2="23" y1="1" y2="23" />
            </svg>
          ) : (
            <svg
              aria-hidden="true"
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          )}
        </button>
      </div>
      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-1.5 text-xs font-medium text-red-600"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function UserProfilePage({
  account,
  bookingsCount,
  initialSection = 'personal',
  onBack,
  onOpenMyBookings,
  onOpenHelpSupport,
  onLogout,
  onUpdatePersonalDetails,
  onUpdateContactInfo,
  onSaveAddresses,
  onChangePassword,
}: UserProfilePageProps) {
  const [activeSection, setActiveSection] =
    useState<ProfileSectionId>(initialSection);

  // Toast / status banner for active actions
  const [banner, setBanner] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);

  // -------------------------------------------------------------------------
  // 1. Personal Details State
  // -------------------------------------------------------------------------
  const [name, setName] = useState<string>(account.name);
  const [city, setCity] = useState<string>(account.city);
  const lockedWorkerCategories = useMemo(
    () => (account.serviceCategoryIds ?? []).slice(0, 1),
    [account.serviceCategoryIds]
  );
  const isJobLocked =
    account.role === 'worker' && lockedWorkerCategories.length > 0;

  const [workerCategories, setWorkerCategories] = useState<CategoryId[]>(
    lockedWorkerCategories
  );
  const [workerSpecialty, setWorkerSpecialty] = useState<string>(
    account.serviceDetails ?? ''
  );
  const [workerAvailable, setWorkerAvailable] = useState<boolean>(
    account.isAvailable ?? true
  );
  const [personalErrors, setPersonalErrors] = useState<{
    name?: string;
    city?: string;
    serviceCategories?: string;
    serviceType?: string;
  }>({});

  // -------------------------------------------------------------------------
  // 2. Saved Addresses State
  // -------------------------------------------------------------------------
  const savedAddresses = useMemo(
    () => getAccountSavedAddresses(account),
    [account]
  );

  const [isAddressFormOpen, setIsAddressFormOpen] = useState<boolean>(false);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [addressLabel, setAddressLabel] = useState<string>('Home');
  const [addressLine, setAddressLine] = useState<string>('');
  const [addressCity, setAddressCity] = useState<string>(account.city);
  const [addressIsDefault, setAddressIsDefault] = useState<boolean>(false);
  const [addressErrors, setAddressErrors] = useState<{
    label?: string;
    addressLine?: string;
    city?: string;
  }>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // -------------------------------------------------------------------------
  // 3. Contact Information State
  // -------------------------------------------------------------------------
  const [phone, setPhone] = useState<string>(account.phone);
  const [email, setEmail] = useState<string>(account.email);
  const [contactErrors, setContactErrors] = useState<{
    phone?: string;
    email?: string;
  }>({});

  // -------------------------------------------------------------------------
  // 4. Change Password State
  // -------------------------------------------------------------------------
  const [currentPassword, setCurrentPassword] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [showCurrentPw, setShowCurrentPw] = useState<boolean>(false);
  const [showNewPw, setShowNewPw] = useState<boolean>(false);
  const [showConfirmPw, setShowConfirmPw] = useState<boolean>(false);
  const [passwordErrors, setPasswordErrors] = useState<{
    current?: string;
    next?: string;
    confirm?: string;
  }>({});

  const passwordReqs = useMemo(
    () => getPasswordRequirements(newPassword),
    [newPassword]
  );

  const switchSection = (section: ProfileSectionId) => {
    setActiveSection(section);
    setBanner(null);
  };

  // -------------------------------------------------------------------------
  // Handlers: Personal Details
  // -------------------------------------------------------------------------
  const handleNameChange = (raw: string) => {
    const { value, hadInvalidChars } = sanitizeLettersAndSpaces(raw);
    setName(value);
    if (hadInvalidChars) {
      setPersonalErrors((prev) => ({
        ...prev,
        name: 'Letters and spaces only — numbers and symbols are removed.',
      }));
      return;
    }
    if (personalErrors.name) {
      setPersonalErrors((prev) => ({ ...prev, name: validateName(value) }));
    }
  };

  const handleSpecialtyChange = (raw: string) => {
    const { value, hadInvalidChars } = sanitizeLettersAndSpaces(raw);
    setWorkerSpecialty(value);
    if (hadInvalidChars) {
      setPersonalErrors((prev) => ({
        ...prev,
        serviceType: 'Letters and spaces only — numbers and symbols are removed.',
      }));
      return;
    }
    if (personalErrors.serviceType) {
      setPersonalErrors((prev) => ({
        ...prev,
        serviceType: validateServiceType(value),
      }));
    }
  };

  const handleSelectWorkerCategory = (categoryId: CategoryId) => {
    if (isJobLocked) return;
    const next: CategoryId[] = [categoryId];
    setWorkerCategories(next);
    setPersonalErrors((err) => ({
      ...err,
      serviceCategories: validateServiceCategories(next),
    }));
  };

  const handlePersonalSubmit = (e: FormEvent) => {
    e.preventDefault();
    setBanner(null);

    const nextErrors: typeof personalErrors = {
      name: validateName(name),
      city: validateCity(city),
    };

    if (account.role === 'worker') {
      if (!isJobLocked) {
        nextErrors.serviceCategories =
          validateServiceCategories(workerCategories);
      }
      nextErrors.serviceType = validateServiceType(workerSpecialty);
    }

    const filteredErrors = Object.fromEntries(
      Object.entries(nextErrors).filter(([, val]) => Boolean(val))
    ) as typeof personalErrors;

    setPersonalErrors(filteredErrors);
    if (Object.keys(filteredErrors).length > 0) return;

    onUpdatePersonalDetails(account.id, {
      name: name.trim(),
      city,
      ...(account.role === 'worker'
        ? {
            ...(!isJobLocked
              ? { serviceCategoryIds: workerCategories.slice(0, 1) }
              : {}),
            serviceDetails: workerSpecialty.trim(),
            isAvailable: workerAvailable,
          }
        : {}),
    });

    setBanner({
      tone: 'success',
      message: 'Personal details updated successfully.',
    });
  };

  // -------------------------------------------------------------------------
  // Handlers: Saved Addresses
  // -------------------------------------------------------------------------
  const openAddAddressForm = () => {
    setBanner(null);
    setEditingAddressId(null);
    setAddressLabel('Home');
    setAddressLine('');
    setAddressCity(account.city);
    setAddressIsDefault(savedAddresses.length === 0);
    setAddressErrors({});
    setIsAddressFormOpen(true);
  };

  const openEditAddressForm = (addr: SavedAddress) => {
    setBanner(null);
    setEditingAddressId(addr.id);
    setAddressLabel(addr.label);
    setAddressLine(addr.addressLine);
    setAddressCity(addr.city);
    setAddressIsDefault(addr.isDefault);
    setAddressErrors({});
    setIsAddressFormOpen(true);
  };

  const closeAddressForm = () => {
    setIsAddressFormOpen(false);
    setEditingAddressId(null);
    setAddressErrors({});
  };

  const handleAddressLineChange = (value: string) => {
    setAddressLine(value);
    if (hasInvalidAddressChars(value)) {
      setAddressErrors((prev) => ({
        ...prev,
        addressLine:
          'Address can include only letters, numbers, spaces, and common symbols (/, ,, -, #, .).',
      }));
      return;
    }
    if (addressErrors.addressLine) {
      setAddressErrors((prev) => ({
        ...prev,
        addressLine: validateAddress(value),
      }));
    }
  };

  const handleAddressSubmit = (e: FormEvent) => {
    e.preventDefault();
    setBanner(null);

    const nextErrors: typeof addressErrors = {
      label: validateAddressLabel(addressLabel),
      addressLine: validateAddress(addressLine),
      city: validateCity(addressCity),
    };

    const filteredErrors = Object.fromEntries(
      Object.entries(nextErrors).filter(([, val]) => Boolean(val))
    ) as typeof addressErrors;

    setAddressErrors(filteredErrors);
    if (Object.keys(filteredErrors).length > 0) return;

    const trimmedLabel = addressLabel.trim();
    const trimmedLine = addressLine.trim();
    const shouldBeDefault = addressIsDefault || savedAddresses.length === 0;

    let updated: SavedAddress[];
    if (editingAddressId) {
      updated = savedAddresses.map((addr) => {
        if (addr.id === editingAddressId) {
          return {
            ...addr,
            label: trimmedLabel,
            addressLine: trimmedLine,
            city: addressCity,
            isDefault: shouldBeDefault,
          };
        }
        return shouldBeDefault ? { ...addr, isDefault: false } : addr;
      });
    } else {
      const newEntry: SavedAddress = {
        id: `ADDR-${Date.now().toString(36).toUpperCase()}`,
        label: trimmedLabel,
        addressLine: trimmedLine,
        city: addressCity,
        isDefault: shouldBeDefault,
      };
      const baseList = shouldBeDefault
        ? savedAddresses.map((addr) => ({ ...addr, isDefault: false }))
        : savedAddresses;
      updated = [...baseList, newEntry];
    }

    onSaveAddresses(account.id, updated);
    closeAddressForm();
    setBanner({
      tone: 'success',
      message: editingAddressId
        ? `Updated saved address "${trimmedLabel}".`
        : `Saved new address "${trimmedLabel}".`,
    });
  };

  const handleSetDefaultAddress = (addressId: string) => {
    const target = savedAddresses.find((a) => a.id === addressId);
    if (!target) return;
    const updated = savedAddresses.map((addr) => ({
      ...addr,
      isDefault: addr.id === addressId,
    }));
    onSaveAddresses(account.id, updated);
    setBanner({
      tone: 'success',
      message: `"${target.label}" is now your default service address.`,
    });
  };

  const handleDeleteAddress = (addressId: string) => {
    const target = savedAddresses.find((a) => a.id === addressId);
    if (!target) return;
    const remaining = savedAddresses.filter((addr) => addr.id !== addressId);
    if (target.isDefault && remaining.length > 0) {
      remaining[0] = { ...remaining[0], isDefault: true };
    }
    onSaveAddresses(account.id, remaining);
    setConfirmDeleteId(null);
    if (editingAddressId === addressId) {
      closeAddressForm();
    }
    setBanner({
      tone: 'success',
      message: `Removed "${target.label}" from saved addresses.`,
    });
  };

  // -------------------------------------------------------------------------
  // Handlers: Contact Information
  // -------------------------------------------------------------------------
  const handlePhoneChange = (raw: string) => {
    const { value, hadInvalidChars } = sanitizePhone(raw);
    setPhone(value);
    if (hadInvalidChars) {
      setContactErrors((prev) => ({
        ...prev,
        phone: 'Numbers only — letters and symbols are removed.',
      }));
      return;
    }
    if (contactErrors.phone) {
      setContactErrors((prev) => ({ ...prev, phone: validatePhone(value) }));
    }
  };

  const handleContactSubmit = (e: FormEvent) => {
    e.preventDefault();
    setBanner(null);

    const nextErrors: typeof contactErrors = {
      phone: validatePhone(phone),
      email: validateEmail(email),
    };
    const filteredErrors = Object.fromEntries(
      Object.entries(nextErrors).filter(([, val]) => Boolean(val))
    ) as typeof contactErrors;

    setContactErrors(filteredErrors);
    if (Object.keys(filteredErrors).length > 0) return;

    const result = onUpdateContactInfo(account.id, {
      phone: phone.trim(),
      email: email.trim(),
    });

    if (!result.ok) {
      setBanner({
        tone: 'error',
        message:
          result.error ?? 'Could not update contact information. Try again.',
      });
      return;
    }

    setBanner({
      tone: 'success',
      message: 'Contact information updated successfully.',
    });
  };

  // -------------------------------------------------------------------------
  // Handlers: Change Password
  // -------------------------------------------------------------------------
  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBanner(null);

    const nextErrors: typeof passwordErrors = {};
    if (!currentPassword) {
      nextErrors.current = 'Please enter your current password.';
    }

    const newPwErr = validatePassword(newPassword);
    if (newPwErr) {
      nextErrors.next = newPwErr;
    } else if (currentPassword && newPassword === currentPassword) {
      nextErrors.next =
        'New password must be different from your current password.';
    }

    if (!confirmPassword) {
      nextErrors.confirm = 'Please confirm your new password.';
    } else if (confirmPassword !== newPassword) {
      nextErrors.confirm = 'Passwords do not match.';
    }

    setPasswordErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const result = await onChangePassword(account.id, currentPassword, newPassword);
    if (!result.ok) {
      if (result.error?.toLowerCase().includes('current password')) {
        setPasswordErrors({ current: result.error });
      } else {
        setBanner({
          tone: 'error',
          message: result.error ?? 'Unable to change password.',
        });
      }
      return;
    }

    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordErrors({});
    setBanner({
      tone: 'success',
      message:
        'Password changed successfully. Use your new password next time you log in.',
    });
  };

  return (
    <div className="min-h-dvh flex flex-col bg-slate-50/60 text-slate-900">
      {/* Top Sticky Header */}
      <AppHeader
        onBrandClick={onBack}
        navItems={[
          {
            id: 'bookings',
            label: account.role === 'worker' ? 'Job Requests' : 'My Bookings',
            badgeCount: bookingsCount,
            badgeTone: 'blue',
            onClick: onOpenMyBookings,
          },
          ...(onOpenHelpSupport
            ? [
                {
                  id: 'help',
                  label: 'Help & Support',
                  onClick: onOpenHelpSupport,
                },
              ]
            : []),
        ]}
        backLabel="Back to Services"
        onBack={onBack}
        onLogout={onLogout}
      />

      <main className="flex-1 mx-auto w-full max-w-6xl xl:max-w-7xl px-3.5 xs:px-4 sm:px-6 lg:px-8 py-5 sm:py-9 lg:py-10 space-y-5 sm:space-y-6">
        {/* Breadcrumb & Profile Overview Header */}
        <section className="rounded-xl sm:rounded-2xl border border-slate-200/90 bg-white p-3.5 xs:p-4 sm:p-6 lg:p-7 shadow-2xs">
          <p className="text-[11px] sm:text-xs font-medium text-slate-500">
            <button
              type="button"
              onClick={onBack}
              className="hover:text-blue-600 transition-colors cursor-pointer"
            >
              Home
            </button>{' '}
            / <span className="text-slate-900 font-semibold">User Profile</span>
          </p>

          <div className="mt-3.5 sm:mt-4 flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-5">
            <div className="flex items-center gap-3 sm:gap-4 min-w-0">
              <div
                aria-hidden="true"
                className="flex h-11 w-11 xs:h-12 xs:w-12 sm:h-14 sm:w-14 lg:h-16 lg:w-16 shrink-0 items-center justify-center rounded-xl sm:rounded-2xl bg-gradient-to-br from-blue-600 to-blue-700 font-display text-base xs:text-lg sm:text-xl lg:text-2xl font-extrabold text-white shadow-md shadow-blue-600/20"
              >
                {getInitials(account.name)}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <h1 className="font-display text-base xs:text-lg sm:text-2xl font-extrabold text-slate-900 truncate">
                    {account.name}
                  </h1>
                  <span className="rounded-full bg-blue-50 px-2 sm:px-2.5 py-0.5 text-[11px] sm:text-xs font-semibold text-blue-700">
                    {account.role === 'consumer' ? 'Resident' : 'Service Worker'}
                  </span>
                </div>
                <p className="mt-0.5 sm:mt-1 text-[11px] sm:text-sm text-slate-600">
                  {account.city} · Member since {formatMemberSince(account.createdAt)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 text-[11px] sm:text-xs">
              <div className="rounded-lg sm:rounded-xl border border-slate-200 bg-slate-50/80 px-2.5 sm:px-3.5 py-1.5 sm:py-2">
                <span className="text-slate-500">Account ID: </span>
                <span className="font-mono font-semibold text-slate-800">
                  {account.id}
                </span>
              </div>
              <div className="rounded-lg sm:rounded-xl border border-slate-200 bg-slate-50/80 px-2.5 sm:px-3.5 py-1.5 sm:py-2">
                <span className="text-slate-500">Saved Addresses: </span>
                <span className="font-semibold text-slate-900">
                  {savedAddresses.length}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Feedback Banner */}
        {banner && (
          <div
            role={banner.tone === 'error' ? 'alert' : 'status'}
            className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm font-medium ${
              banner.tone === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            <div className="flex items-center gap-2">
              <span aria-hidden="true" className="font-bold">
                {banner.tone === 'success' ? '✓' : '!'}
              </span>
              <span>{banner.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              aria-label="Dismiss message"
              className="opacity-70 hover:opacity-100 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* Two-Column Profile Navigation + Section Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
          {/* Left Section Menu */}
          <aside className="lg:col-span-4 xl:col-span-3">
            <nav
              aria-label="Profile sections"
              className="rounded-xl sm:rounded-2xl border border-slate-200/90 bg-white p-1.5 sm:p-2 shadow-2xs grid grid-cols-2 lg:grid-cols-1 gap-1.5"
            >
              {PROFILE_SECTIONS.map((section) => {
                const isActive = activeSection === section.id;
                return (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => switchSection(section.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex flex-col sm:flex-row items-start gap-1.5 sm:gap-3 rounded-lg sm:rounded-xl px-2.5 py-2 sm:px-3.5 sm:py-3 text-left transition-all cursor-pointer ${
                      isActive
                        ? 'bg-blue-50 text-blue-700 ring-1 ring-blue-200'
                        : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <span
                      className={`mt-0.5 inline-flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg ${
                        isActive
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <SectionIcon id={section.id} />
                    </span>
                    <span className="min-w-0 w-full flex-1">
                      <span className="flex items-center justify-between gap-1.5 text-[11px] xs:text-xs sm:text-sm font-semibold">
                        <span className="leading-snug">{section.label}</span>
                        {section.id === 'addresses' && (
                          <span
                            className={`shrink-0 rounded-full px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-[11px] font-bold ${
                              isActive
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {savedAddresses.length}
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 hidden sm:block text-xs text-slate-500 truncate">
                        {section.subtitle}
                      </span>
                    </span>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Right Content Panel */}
          <div className="lg:col-span-8 xl:col-span-9">
            {/* =============================================================== */}
            {/* 1. PERSONAL DETAILS                                             */}
            {/* =============================================================== */}
            {activeSection === 'personal' && (
              <section
                aria-labelledby="personal-details-heading"
                className="rounded-xl sm:rounded-2xl border border-slate-200/90 bg-white p-3.5 xs:p-4 sm:p-6 lg:p-7 shadow-2xs"
              >
                <div className="border-b border-slate-100 pb-4">
                  <h2
                    id="personal-details-heading"
                    className="font-display text-lg sm:text-xl font-bold text-slate-900"
                  >
                    Personal Details
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Keep your name and primary Indian city up to date across your
                    bookings and profile.
                  </p>
                </div>

                <form
                  onSubmit={handlePersonalSubmit}
                  noValidate
                  className="mt-6 space-y-5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="profile-name"
                        className="mb-1.5 block text-sm font-medium text-slate-800"
                      >
                        Full Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="profile-name"
                        type="text"
                        autoComplete="name"
                        value={name}
                        onChange={(e) => handleNameChange(e.target.value)}
                        onBlur={() =>
                          setPersonalErrors((prev) => ({
                            ...prev,
                            name: validateName(name),
                          }))
                        }
                        placeholder="Enter your full name"
                        aria-invalid={Boolean(personalErrors.name)}
                        aria-describedby={
                          personalErrors.name ? 'profile-name-error' : undefined
                        }
                        className={getInputClasses(Boolean(personalErrors.name))}
                      />
                      {personalErrors.name ? (
                        <p
                          id="profile-name-error"
                          role="alert"
                          className="mt-1.5 text-xs font-medium text-red-600"
                        >
                          {personalErrors.name}
                        </p>
                      ) : null}
                    </div>

                    <div>
                      <label
                        htmlFor="profile-city"
                        className="mb-1.5 block text-sm font-medium text-slate-800"
                      >
                        {account.role === 'worker'
                          ? 'Primary Service City (India)'
                          : 'City (India)'}{' '}
                        <span className="text-red-500">*</span>
                      </label>
                      <CitySelector
                        id="profile-city"
                        value={city}
                        onChange={(nextCity) => {
                          setCity(nextCity);
                          if (personalErrors.city) {
                            setPersonalErrors((prev) => ({
                              ...prev,
                              city: validateCity(nextCity),
                            }));
                          }
                        }}
                        variant="form"
                        hasError={Boolean(personalErrors.city)}
                      />
                      {personalErrors.city ? (
                        <p
                          role="alert"
                          className="mt-1.5 text-xs font-medium text-red-600"
                        >
                          {personalErrors.city}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {/* Read-only Account Metadata */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs">
                    <div>
                      <div className="font-semibold uppercase tracking-wider text-slate-400">
                        Account Role
                      </div>
                      <div className="mt-1 font-semibold text-slate-800">
                        {account.role === 'consumer'
                          ? 'Consumer (Resident)'
                          : 'Service Worker'}
                      </div>
                    </div>
                    <div>
                      <div className="font-semibold uppercase tracking-wider text-slate-400">
                        Account ID
                      </div>
                      <div className="mt-1 font-mono font-semibold text-slate-800">
                        {account.id}
                      </div>
                    </div>
                    <div>
                      <div className="font-semibold uppercase tracking-wider text-slate-400">
                        {account.role === 'worker' && account.aadhaarLast4
                          ? 'Aadhaar No'
                          : 'Joined On'}
                      </div>
                      <div className="mt-1 font-semibold text-slate-800">
                        {account.role === 'worker' && account.aadhaarLast4
                          ? `XXXX XXXX ${account.aadhaarLast4}`
                          : formatMemberSince(account.createdAt)}
                      </div>
                    </div>
                  </div>

                  {/* Worker-only Professional Details */}
                  {account.role === 'worker' && (
                    <div className="space-y-4 border-t border-slate-100 pt-5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">
                            Worker Service Preferences
                          </h3>
                          <p className="text-xs text-slate-500">
                            Manage your availability and specialty note. Your
                            registered job category cannot be changed.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setWorkerAvailable((prev) => !prev)}
                          aria-pressed={workerAvailable}
                          className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                            workerAvailable
                              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                              : 'bg-slate-200 text-slate-800 hover:bg-slate-300'
                          }`}
                        >
                          {workerAvailable
                            ? 'Available for Bookings'
                            : 'Currently Unavailable'}
                        </button>
                      </div>

                      <div>
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-slate-800">
                            Registered Job / Service Category{' '}
                            {!isJobLocked && (
                              <span className="text-red-500">*</span>
                            )}
                          </span>
                          {isJobLocked ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                              <svg
                                aria-hidden="true"
                                className="h-3.5 w-3.5 text-slate-400"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <rect
                                  width="18"
                                  height="11"
                                  x="3"
                                  y="11"
                                  rx="2"
                                  ry="2"
                                />
                                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                              </svg>
                              Locked (Cannot be changed)
                            </span>
                          ) : (
                            <span className="text-xs font-normal text-amber-700">
                              Choose 1 only · Cannot be changed later
                            </span>
                          )}
                        </div>

                        {isJobLocked ? (
                          <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3">
                            {(() => {
                              const catId = lockedWorkerCategories[0];
                              const cat = SERVICE_CATEGORIES.find(
                                (item) => item.id === catId
                              );
                              return (
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white">
                                  {cat?.name ?? catId}
                                </span>
                              );
                            })()}
                          </div>
                        ) : (
                          <div
                            role="radiogroup"
                            aria-label="Job or service category"
                            className="flex flex-wrap gap-2"
                          >
                            {SERVICE_CATEGORIES.map((cat) => {
                              const active = workerCategories[0] === cat.id;
                              return (
                                <button
                                  key={cat.id}
                                  type="button"
                                  role="radio"
                                  onClick={() =>
                                    handleSelectWorkerCategory(cat.id)
                                  }
                                  aria-checked={active}
                                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                                    active
                                      ? 'bg-blue-600 text-white'
                                      : 'border border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-slate-900'
                                  }`}
                                >
                                  {cat.name}
                                </button>
                              );
                            })}
                          </div>
                        )}
                        {personalErrors.serviceCategories ? (
                          <p
                            role="alert"
                            className="mt-1.5 text-xs font-medium text-red-600"
                          >
                            {personalErrors.serviceCategories}
                          </p>
                        ) : null}
                      </div>

                      <div>
                        <label
                          htmlFor="profile-specialty"
                          className="mb-1.5 block text-sm font-medium text-slate-800"
                        >
                          Specialty Note (Optional)
                        </label>
                        <input
                          id="profile-specialty"
                          type="text"
                          value={workerSpecialty}
                          onChange={(e) => handleSpecialtyChange(e.target.value)}
                          onBlur={() =>
                            setPersonalErrors((prev) => ({
                              ...prev,
                              serviceType: validateServiceType(workerSpecialty),
                            }))
                          }
                          placeholder="e.g., Residential wiring and appliance repair"
                          className={getInputClasses(
                            Boolean(personalErrors.serviceType)
                          )}
                        />
                        {personalErrors.serviceType ? (
                          <p
                            role="alert"
                            className="mt-1.5 text-xs font-medium text-red-600"
                          >
                            {personalErrors.serviceType}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                      type="submit"
                      className="w-full sm:w-auto rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 active:scale-[0.99] transition-all cursor-pointer"
                    >
                      Save Personal Details
                    </button>
                  </div>
                </form>
              </section>
            )}

            {/* =============================================================== */}
            {/* 2. SAVED ADDRESSES                                              */}
            {/* =============================================================== */}
            {activeSection === 'addresses' && (
              <section
                aria-labelledby="saved-addresses-heading"
                className="rounded-xl sm:rounded-2xl border border-slate-200/90 bg-white p-3.5 xs:p-4 sm:p-6 lg:p-7 shadow-2xs space-y-4 sm:space-y-6"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 border-b border-slate-100 pb-3.5 sm:pb-4">
                  <div>
                    <h2
                      id="saved-addresses-heading"
                      className="font-display text-base sm:text-lg lg:text-xl font-bold text-slate-900"
                    >
                      Saved Addresses
                    </h2>
                    <p className="mt-1 text-xs sm:text-sm text-slate-600">
                      Save your home, workplace, or family addresses for faster
                      checkout when booking services.
                    </p>
                  </div>
                  {!isAddressFormOpen && (
                    <button
                      type="button"
                      onClick={openAddAddressForm}
                      className="inline-flex w-full sm:w-auto shrink-0 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3.5 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-blue-700 transition-colors cursor-pointer"
                    >
                      <span aria-hidden="true">+</span>
                      <span>Add New Address</span>
                    </button>
                  )}
                </div>

                {/* Add / Edit Address Form */}
                {isAddressFormOpen && (
                  <form
                    onSubmit={handleAddressSubmit}
                    noValidate
                    className="rounded-xl border border-blue-200 bg-blue-50/30 p-3.5 sm:p-5 space-y-3.5 sm:space-y-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="font-display text-base font-bold text-slate-900">
                        {editingAddressId
                          ? 'Edit Saved Address'
                          : 'Add New Address'}
                      </h3>
                      <button
                        type="button"
                        onClick={closeAddressForm}
                        className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="address-label-input"
                          className="mb-1.5 block text-sm font-medium text-slate-800"
                        >
                          Address Label <span className="text-red-500">*</span>
                        </label>
                        <div className="mb-2 flex flex-wrap gap-1.5">
                          {ADDRESS_LABEL_PRESETS.map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => {
                                setAddressLabel(preset);
                                setAddressErrors((prev) => ({
                                  ...prev,
                                  label: undefined,
                                }));
                              }}
                              className={`rounded-full px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                                addressLabel === preset
                                  ? 'bg-blue-600 text-white'
                                  : 'border border-slate-200 bg-white text-slate-600 hover:border-blue-300'
                              }`}
                            >
                              {preset}
                            </button>
                          ))}
                        </div>
                        <input
                          id="address-label-input"
                          type="text"
                          maxLength={30}
                          value={addressLabel}
                          onChange={(e) => {
                            const val = e.target.value;
                            setAddressLabel(val);
                            if (addressErrors.label) {
                              setAddressErrors((prev) => ({
                                ...prev,
                                label: validateAddressLabel(val),
                              }));
                            }
                          }}
                          placeholder="e.g., Home, Office, Parents Home"
                          aria-invalid={Boolean(addressErrors.label)}
                          className={getInputClasses(
                            Boolean(addressErrors.label)
                          )}
                        />
                        {addressErrors.label ? (
                          <p
                            role="alert"
                            className="mt-1.5 text-xs font-medium text-red-600"
                          >
                            {addressErrors.label}
                          </p>
                        ) : null}
                      </div>

                      <div>
                        <label
                          htmlFor="address-city-select"
                          className="mb-1.5 block text-sm font-medium text-slate-800"
                        >
                          City (India) <span className="text-red-500">*</span>
                        </label>
                        <CitySelector
                          id="address-city-select"
                          value={addressCity}
                          onChange={(nextCity) => {
                            setAddressCity(nextCity);
                            if (addressErrors.city) {
                              setAddressErrors((prev) => ({
                                ...prev,
                                city: validateCity(nextCity),
                              }));
                            }
                          }}
                          variant="form"
                          hasError={Boolean(addressErrors.city)}
                        />
                        {addressErrors.city ? (
                          <p
                            role="alert"
                            className="mt-1.5 text-xs font-medium text-red-600"
                          >
                            {addressErrors.city}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="address-line-input"
                        className="mb-1.5 block text-sm font-medium text-slate-800"
                      >
                        Complete Address <span className="text-red-500">*</span>
                      </label>
                      <textarea
                        id="address-line-input"
                        rows={2}
                        value={addressLine}
                        onChange={(e) => handleAddressLineChange(e.target.value)}
                        onBlur={() =>
                          setAddressErrors((prev) => ({
                            ...prev,
                            addressLine: validateAddress(addressLine),
                          }))
                        }
                        placeholder="House / Flat No., Building Name, Street, Area, Landmark"
                        aria-invalid={Boolean(addressErrors.addressLine)}
                        className={getInputClasses(
                          Boolean(addressErrors.addressLine)
                        )}
                      />
                      {addressErrors.addressLine ? (
                        <p
                          role="alert"
                          className="mt-1.5 text-xs font-medium text-red-600"
                        >
                          {addressErrors.addressLine}
                        </p>
                      ) : null}
                    </div>

                    <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={addressIsDefault}
                        onChange={(e) => setAddressIsDefault(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span>Set as my default service address</span>
                    </label>

                    <div className="flex items-center justify-end gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={closeAddressForm}
                        className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="rounded-xl bg-blue-600 px-5 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-blue-700 cursor-pointer"
                      >
                        {editingAddressId ? 'Update Address' : 'Save Address'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Saved Address List */}
                {savedAddresses.length > 0 ? (
                  <div className="grid grid-cols-1 gap-3 sm:gap-3.5">
                    {savedAddresses.map((addr) => {
                      const isConfirmingDelete = confirmDeleteId === addr.id;
                      return (
                        <div
                          key={addr.id}
                          className={`rounded-xl border p-3 sm:p-4 transition-all ${
                            addr.isDefault
                              ? 'border-blue-200 bg-blue-50/30'
                              : 'border-slate-200 bg-white'
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 sm:gap-3">
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                                <span className="inline-flex items-center rounded-md bg-slate-900 px-2 sm:px-2.5 py-0.5 text-[11px] sm:text-xs font-semibold text-white">
                                  {addr.label}
                                </span>
                                {addr.isDefault && (
                                  <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 sm:px-2.5 py-0.5 text-[10px] sm:text-[11px] font-semibold text-emerald-700 border border-emerald-200/80">
                                    Default Address
                                  </span>
                                )}
                                <span className="text-[11px] sm:text-xs font-medium text-slate-500">
                                  {addr.city}
                                </span>
                              </div>
                              <p className="text-xs sm:text-sm text-slate-800 leading-relaxed pt-1">
                                {addr.addressLine}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
                              {!addr.isDefault && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleSetDefaultAddress(addr.id)
                                  }
                                  className="rounded-lg border border-slate-200 bg-white px-2.5 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors cursor-pointer"
                                >
                                  Set Default
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openEditAddressForm(addr)}
                                className="rounded-lg border border-slate-200 bg-white px-2.5 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 transition-colors cursor-pointer"
                              >
                                Edit
                              </button>

                              {isConfirmingDelete ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteAddress(addr.id)}
                                    className="rounded-lg bg-red-600 px-2.5 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
                                  >
                                    Confirm Delete
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="rounded-lg border border-slate-200 bg-white px-2 sm:px-2.5 py-1 sm:py-1.5 text-[11px] sm:text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(addr.id)}
                                  className="rounded-lg border border-red-200 bg-white px-2.5 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                >
                                  Delete
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-5 sm:p-8 text-center">
                    <p className="font-display text-sm sm:text-base font-bold text-slate-900">
                      No saved addresses yet
                    </p>
                    <p className="mt-1 text-xs sm:text-sm text-slate-600">
                      Add your home or work address so you can select it in one
                      click while booking neighborhood help.
                    </p>
                    {!isAddressFormOpen && (
                      <button
                        type="button"
                        onClick={openAddAddressForm}
                        className="mt-4 w-full sm:w-auto rounded-xl bg-blue-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
                      >
                        + Add Your First Address
                      </button>
                    )}
                  </div>
                )}
              </section>
            )}

            {/* =============================================================== */}
            {/* 3. CONTACT INFORMATION                                          */}
            {/* =============================================================== */}
            {activeSection === 'contact' && (
              <section
                aria-labelledby="contact-info-heading"
                className="rounded-xl sm:rounded-2xl border border-slate-200/90 bg-white p-3.5 xs:p-4 sm:p-6 lg:p-7 shadow-2xs"
              >
                <div className="border-b border-slate-100 pb-3.5 sm:pb-4">
                  <h2
                    id="contact-info-heading"
                    className="font-display text-base sm:text-lg lg:text-xl font-bold text-slate-900"
                  >
                    Contact Information
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-slate-600">
                    Manage the phone number and email address linked to your
                    account and booking notifications.
                  </p>
                </div>

                <form
                  onSubmit={handleContactSubmit}
                  noValidate
                  className="mt-4 sm:mt-6 space-y-4 sm:space-y-5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                    <div>
                      <label
                        htmlFor="profile-phone"
                        className="mb-1.5 block text-sm font-medium text-slate-800"
                      >
                        Phone Number <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="profile-phone"
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        autoComplete="tel-national"
                        value={phone}
                        onChange={(e) => handlePhoneChange(e.target.value)}
                        onBlur={() =>
                          setContactErrors((prev) => ({
                            ...prev,
                            phone: validatePhone(phone),
                          }))
                        }
                        placeholder="10-digit mobile number"
                        aria-invalid={Boolean(contactErrors.phone)}
                        aria-describedby={
                          contactErrors.phone
                            ? 'profile-phone-error'
                            : undefined
                        }
                        className={getInputClasses(Boolean(contactErrors.phone))}
                      />
                      {contactErrors.phone ? (
                        <p
                          id="profile-phone-error"
                          role="alert"
                          className="mt-1.5 text-xs font-medium text-red-600"
                        >
                          {contactErrors.phone}
                        </p>
                      ) : (
                        <p className="mt-1.5 text-xs text-slate-500">
                          Used for login and urgent booking coordination.
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="profile-email"
                        className="mb-1.5 block text-sm font-medium text-slate-800"
                      >
                        Email Address <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="profile-email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => {
                          const val = e.target.value;
                          setEmail(val);
                          if (contactErrors.email) {
                            setContactErrors((prev) => ({
                              ...prev,
                              email: validateEmail(val),
                            }));
                          }
                        }}
                        onBlur={() =>
                          setContactErrors((prev) => ({
                            ...prev,
                            email: validateEmail(email),
                          }))
                        }
                        placeholder="you@example.com"
                        aria-invalid={Boolean(contactErrors.email)}
                        aria-describedby={
                          contactErrors.email
                            ? 'profile-email-error'
                            : undefined
                        }
                        className={getInputClasses(Boolean(contactErrors.email))}
                      />
                      {contactErrors.email ? (
                        <p
                          id="profile-email-error"
                          role="alert"
                          className="mt-1.5 text-xs font-medium text-red-600"
                        >
                          {contactErrors.email}
                        </p>
                      ) : (
                        <p className="mt-1.5 text-xs text-slate-500">
                          Primary email identifier for your account.
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 sm:p-4 text-[11px] sm:text-xs text-slate-600">
                    You can log in using either your registered email address or
                    your 10-digit phone number. Updating your email or phone
                    keeps all your existing bookings linked to your account.
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-1">
                    <button
                      type="submit"
                      className="w-full sm:w-auto rounded-xl bg-blue-600 px-4 sm:px-5 py-2 sm:py-2.5 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-blue-700 active:scale-[0.99] transition-all cursor-pointer"
                    >
                      Save Contact Information
                    </button>
                  </div>
                </form>
              </section>
            )}

            {/* =============================================================== */}
            {/* 4. CHANGE PASSWORD                                              */}
            {/* =============================================================== */}
            {activeSection === 'password' && (
              <section
                aria-labelledby="change-password-heading"
                className="rounded-xl sm:rounded-2xl border border-slate-200/90 bg-white p-3.5 xs:p-4 sm:p-6 lg:p-7 shadow-2xs"
              >
                <div className="border-b border-slate-100 pb-3.5 sm:pb-4">
                  <h2
                    id="change-password-heading"
                    className="font-display text-base sm:text-lg lg:text-xl font-bold text-slate-900"
                  >
                    Change Password
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-slate-600">
                    Verify your current password and choose a strong new
                    password that combines letters and numbers.
                  </p>
                </div>

                <form
                  onSubmit={handlePasswordSubmit}
                  noValidate
                  className="mt-4 sm:mt-6 max-w-lg space-y-3.5 sm:space-y-4"
                >
                  <PasswordToggleField
                    id="current-password"
                    label="Current Password"
                    value={currentPassword}
                    placeholder="Enter your current password"
                    autoComplete="current-password"
                    error={passwordErrors.current}
                    show={showCurrentPw}
                    onToggleShow={() => setShowCurrentPw((prev) => !prev)}
                    onChange={(val) => {
                      setCurrentPassword(val);
                      if (passwordErrors.current) {
                        setPasswordErrors((prev) => ({
                          ...prev,
                          current: val
                            ? undefined
                            : 'Please enter your current password.',
                        }));
                      }
                    }}
                  />

                  <PasswordToggleField
                    id="new-password"
                    label="New Password"
                    value={newPassword}
                    placeholder="More than 8 chars (letters & numbers)"
                    autoComplete="new-password"
                    error={passwordErrors.next}
                    show={showNewPw}
                    onToggleShow={() => setShowNewPw((prev) => !prev)}
                    onChange={(val) => {
                      setNewPassword(val);
                      if (passwordErrors.next) {
                        const err = validatePassword(val);
                        setPasswordErrors((prev) => ({
                          ...prev,
                          next:
                            err ??
                            (currentPassword && val === currentPassword
                              ? 'New password must be different from your current password.'
                              : undefined),
                        }));
                      }
                      if (passwordErrors.confirm && confirmPassword) {
                        setPasswordErrors((prev) => ({
                          ...prev,
                          confirm:
                            confirmPassword === val
                              ? undefined
                              : 'Passwords do not match.',
                        }));
                      }
                    }}
                  />

                  {/* Password Requirements Checklist */}
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5 sm:p-3 text-[11px] sm:text-xs">
                    <li
                      className={`flex items-center gap-1.5 ${
                        passwordReqs.hasLetter
                          ? 'text-emerald-700 font-medium'
                          : 'text-slate-500'
                      }`}
                    >
                      <span aria-hidden="true">
                        {passwordReqs.hasLetter ? '✓' : '○'}
                      </span>
                      <span>Contains at least one letter</span>
                    </li>
                    <li
                      className={`flex items-center gap-1.5 ${
                        passwordReqs.hasNumber
                          ? 'text-emerald-700 font-medium'
                          : 'text-slate-500'
                      }`}
                    >
                      <span aria-hidden="true">
                        {passwordReqs.hasNumber ? '✓' : '○'}
                      </span>
                      <span>Contains at least one number</span>
                    </li>
                  </ul>

                  <PasswordToggleField
                    id="confirm-new-password"
                    label="Confirm New Password"
                    value={confirmPassword}
                    placeholder="Re-enter your new password"
                    autoComplete="new-password"
                    error={passwordErrors.confirm}
                    show={showConfirmPw}
                    onToggleShow={() => setShowConfirmPw((prev) => !prev)}
                    onChange={(val) => {
                      setConfirmPassword(val);
                      if (passwordErrors.confirm) {
                        setPasswordErrors((prev) => ({
                          ...prev,
                          confirm:
                            val === newPassword
                              ? undefined
                              : 'Passwords do not match.',
                        }));
                      }
                    }}
                  />

                  <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                      type="submit"
                      className="w-full sm:w-auto rounded-xl bg-blue-600 px-4 sm:px-5 py-2 sm:py-2.5 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-blue-700 active:scale-[0.99] transition-all cursor-pointer"
                    >
                      Update Password
                    </button>
                  </div>
                </form>
              </section>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
