import { useState, type FormEvent, type ReactNode } from 'react';
import {
  SERVICE_CATEGORIES,
  type CategoryId,
  type ServiceCategory,
} from '../data/servicesData';
import {
  formatAadhaar,
  isReservedPlatformEmail,
  sanitizeLettersAndSpaces,
  sanitizePhone,
  validateAadhaar,
  validateAddress,
  validateCity,
  validateEmail,
  validateLoginIdentifier,
  validateName,
  validatePassword,
  validatePhone,
  validateServiceCategories,
  validateServiceType,
  verifyPlatformAdminAccess,
  type AuthFieldName,
  type AuthMode,
  type AuthenticatedRole,
  type FieldErrors,
  type LoginValues,
  type RegisterConsumerValues,
  type RegisterWorkerValues,
  type UserRole,
} from '../utils/authValidation';
import { logAppEvent } from '../firebase/config';
import {
  loginWithFirebaseAuth,
  registerWithFirebaseAuth,
  signOutFirebase,
} from '../firebase/authService';
import {
  findAccountInFirestore,
  saveAccountToFirestore,
} from '../firebase/firestoreService';
import {
  generateNextUserId,
  type StoredAccount,
} from '../utils/networkStore';
import { BrandLogo } from './BrandLogo';
import { CitySelector } from './CitySelector';

export interface AuthenticatedUser {
  id: string;
  identifier: string;
  role: AuthenticatedRole;
  name: string;
  city: string;
}

interface AuthPageProps {
  initialMode: AuthMode;
  initialRole: UserRole;
  accounts: StoredAccount[];
  categories?: ServiceCategory[];
  requireWorkerApproval?: boolean;
  onRegisterAccount: (account: StoredAccount) => Promise<void> | void;
  onLinkFirebaseUid?: (accountId: string, firebaseUid: string) => void;
  onBackHome: () => void;
  onLoginSuccess: (user: AuthenticatedUser) => void;
}

interface SubmissionSummary {
  mode: AuthMode;
  role: UserRole;
  submittedAt: string;
  registeredUser: AuthenticatedUser;
}

const INITIAL_CONSUMER: RegisterConsumerValues = {
  name: '',
  phone: '',
  email: '',
  city: '',
  address: '',
  password: '',
};

const INITIAL_WORKER: RegisterWorkerValues = {
  name: '',
  phone: '',
  email: '',
  city: '',
  serviceCategories: [],
  serviceType: '',
  aadhaar: '',
  password: '',
};

const INITIAL_LOGIN: LoginValues = {
  identifier: '',
  password: '',
};

function getInputClasses(hasError: boolean, extraRightPadding = false): string {
  const base =
    'w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:outline-none focus:ring-2';
  const padding = extraRightPadding ? 'pr-11' : '';
  const state = hasError
    ? 'border-red-500 bg-red-50/30 focus:border-red-500 focus:ring-red-500/20'
    : 'border-slate-200 bg-white hover:border-slate-300 focus:border-blue-600 focus:ring-blue-600/15';
  return `${base} ${padding} ${state}`;
}

interface FieldWrapperProps {
  id: string;
  label: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
}

function FieldWrapper({
  id,
  label,
  error,
  required = true,
  children,
}: FieldWrapperProps) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 flex items-center justify-between text-sm font-medium text-slate-800"
      >
        <span>
          {label}
          {required && <span className="ml-0.5 text-red-500">*</span>}
        </span>
      </label>
      {children}
      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-red-600"
        >
          <svg
            aria-hidden="true"
            className="mt-0.5 h-3.5 w-3.5 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" x2="12" y1="8" y2="12" />
            <line x1="12" x2="12.01" y1="16" y2="16" />
          </svg>
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}

interface PasswordInputProps {
  id: string;
  value: string;
  placeholder: string;
  autoComplete: string;
  hasError: boolean;
  showPassword: boolean;
  onToggleShow: () => void;
  onChange: (value: string) => void;
  onBlur: () => void;
}

function PasswordInput({
  id,
  value,
  placeholder,
  autoComplete,
  hasError,
  showPassword,
  onToggleShow,
  onChange,
  onBlur,
}: PasswordInputProps) {
  return (
    <div className="relative">
      <input
        id={id}
        type={showPassword ? 'text' : 'password'}
        value={value}
        autoComplete={autoComplete}
        placeholder={placeholder}
        aria-invalid={hasError}
        aria-describedby={hasError ? `${id}-error` : undefined}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        className={getInputClasses(hasError, true)}
      />
      <button
        type="button"
        onClick={onToggleShow}
        aria-label={showPassword ? 'Hide password' : 'Show password'}
        aria-pressed={showPassword}
        className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
      >
        {showPassword ? (
          <svg
            aria-hidden="true"
            className="h-4.5 w-4.5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
            <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
            <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
            <path d="m2 2 20 20" />
          </svg>
        ) : (
          <svg
            aria-hidden="true"
            className="h-4.5 w-4.5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        )}
      </button>
    </div>
  );
}

export function AuthPage({
  initialMode,
  initialRole,
  accounts,
  categories,
  requireWorkerApproval = false,
  onRegisterAccount,
  onLinkFirebaseUid,
  onBackHome,
  onLoginSuccess,
}: AuthPageProps) {
  const activeCategories = (categories ?? SERVICE_CATEGORIES).filter(
    (c) => c.isActive !== false
  );
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [role, setRole] = useState<UserRole>(initialRole);

  const [consumerForm, setConsumerForm] =
    useState<RegisterConsumerValues>(INITIAL_CONSUMER);
  const [workerForm, setWorkerForm] =
    useState<RegisterWorkerValues>(INITIAL_WORKER);
  const [loginForm, setLoginForm] = useState<LoginValues>(INITIAL_LOGIN);

  const [errors, setErrors] = useState<FieldErrors>({});
  const [authError, setAuthError] = useState<string | null>(null);
  const [touched, setTouched] = useState<Partial<Record<AuthFieldName, boolean>>>(
    {}
  );
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [summary, setSummary] = useState<SubmissionSummary | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const resetValidationState = () => {
    setErrors({});
    setAuthError(null);
    setTouched({});
    setHasAttemptedSubmit(false);
    setSummary(null);
  };

  const handleModeChange = (nextMode: AuthMode) => {
    if (nextMode === mode) return;
    if (summary && nextMode === 'login') {
      void signOutFirebase();
    }
    if (nextMode === 'login') {
      const registeredIdentifier =
        role === 'consumer' ? consumerForm.email : workerForm.email;
      if (registeredIdentifier && !loginForm.identifier) {
        setLoginForm((prev) => ({ ...prev, identifier: registeredIdentifier }));
      }
    }
    setMode(nextMode);
    setShowPassword(false);
    resetValidationState();
  };

  const handleRoleChange = (nextRole: UserRole) => {
    if (nextRole === role) return;
    setRole(nextRole);
    resetValidationState();
  };

  const setFieldError = (field: AuthFieldName, message?: string) => {
    setErrors((prev) => {
      if (!message) {
        if (!(field in prev)) return prev;
        const copy = { ...prev };
        delete copy[field];
        return copy;
      }
      return { ...prev, [field]: message };
    });
  };

  const validateSingleField = (
    field: AuthFieldName,
    value: string
  ): string | undefined => {
    switch (field) {
      case 'name':
        return validateName(value);
      case 'phone':
        return validatePhone(value);
      case 'email':
        return validateEmail(value);
      case 'city':
        return validateCity(value);
      case 'address':
        return validateAddress(value);
      case 'serviceType':
        return validateServiceType(value);
      case 'aadhaar':
        return validateAadhaar(value);
      case 'identifier':
        return validateLoginIdentifier(value);
      case 'password':
        if (mode === 'login') {
          return value ? undefined : 'Password is required.';
        }
        return validatePassword(value);
      case 'serviceCategories':
        return validateServiceCategories(workerForm.serviceCategories);
    }
  };

  const handleBlur = (field: AuthFieldName, value: string) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setFieldError(field, validateSingleField(field, value));
  };

  const revalidateIfActive = (field: AuthFieldName, value: string) => {
    if (touched[field] || hasAttemptedSubmit) {
      setFieldError(field, validateSingleField(field, value));
    } else {
      setFieldError(field, undefined);
    }
  };

  const handleLettersFieldChange = (
    field: 'name' | 'serviceType',
    raw: string
  ) => {
    const { value, hadInvalidChars } = sanitizeLettersAndSpaces(raw);
    if (mode === 'register' && role === 'consumer') {
      setConsumerForm((prev) => ({ ...prev, name: value }));
    } else if (mode === 'register' && role === 'worker') {
      setWorkerForm((prev) => ({ ...prev, [field]: value }));
    }

    if (hadInvalidChars) {
      setTouched((prev) => ({ ...prev, [field]: true }));
      setFieldError(
        field,
        'Letters and spaces only — digits and symbols are blocked.'
      );
      return;
    }

    revalidateIfActive(field, value);
  };

  const handlePhoneChange = (raw: string) => {
    const { value, hadInvalidChars } = sanitizePhone(raw);
    if (role === 'consumer') {
      setConsumerForm((prev) => ({ ...prev, phone: value }));
    } else {
      setWorkerForm((prev) => ({ ...prev, phone: value }));
    }

    if (hadInvalidChars) {
      setTouched((prev) => ({ ...prev, phone: true }));
      setFieldError('phone', 'Numbers only — letters and symbols are removed.');
      return;
    }

    revalidateIfActive('phone', value);
  };

  const handleEmailChange = (value: string) => {
    if (role === 'consumer') {
      setConsumerForm((prev) => ({ ...prev, email: value }));
    } else {
      setWorkerForm((prev) => ({ ...prev, email: value }));
    }
    revalidateIfActive('email', value);
  };

  const handleCityChange = (cityLabel: string) => {
    if (role === 'consumer') {
      setConsumerForm((prev) => ({ ...prev, city: cityLabel }));
    } else {
      setWorkerForm((prev) => ({ ...prev, city: cityLabel }));
    }
    revalidateIfActive('city', cityLabel);
  };

  const handleSelectWorkerCategory = (categoryId: CategoryId) => {
    setWorkerForm((prev) => {
      const next: CategoryId[] = [categoryId];
      if (touched.serviceCategories || hasAttemptedSubmit) {
        setFieldError('serviceCategories', validateServiceCategories(next));
      }
      return { ...prev, serviceCategories: next };
    });
  };

  const handleAddressChange = (value: string) => {
    setConsumerForm((prev) => ({ ...prev, address: value }));
    if (value && /[^A-Za-z0-9\s/,#.-]/.test(value)) {
      setTouched((prev) => ({ ...prev, address: true }));
      setFieldError(
        'address',
        'Address can include only letters, numbers, spaces, and common symbols (/, ,, -, #, .).'
      );
      return;
    }
    revalidateIfActive('address', value);
  };

  const handleAadhaarChange = (raw: string) => {
    const { value, hadInvalidChars } = formatAadhaar(raw);
    setWorkerForm((prev) => ({ ...prev, aadhaar: value }));

    if (hadInvalidChars) {
      setTouched((prev) => ({ ...prev, aadhaar: true }));
      setFieldError(
        'aadhaar',
        'Numbers only — non-digit characters are not allowed.'
      );
      return;
    }

    revalidateIfActive('aadhaar', value);
  };

  const handlePasswordChange = (value: string) => {
    if (mode === 'login') {
      setLoginForm((prev) => ({ ...prev, password: value }));
    } else if (role === 'consumer') {
      setConsumerForm((prev) => ({ ...prev, password: value }));
    } else {
      setWorkerForm((prev) => ({ ...prev, password: value }));
    }
    revalidateIfActive('password', value);
  };

  const checkDuplicateAccount = async (
    emailLower: string,
    phoneTrim: string
  ): Promise<boolean> => {
    const localDuplicate = accounts.find(
      (acc) =>
        acc.email.toLowerCase() === emailLower || acc.phone === phoneTrim
    );
    if (localDuplicate) return true;

    try {
      const [byEmail, byPhone] = await Promise.all([
        findAccountInFirestore({ email: emailLower }),
        findAccountInFirestore({ phone: phoneTrim }),
      ]);
      return Boolean(byEmail || byPhone);
    } catch {
      return false;
    }
  };

  const completeRegistration = async (
    accountDraft: Omit<StoredAccount, 'firebaseUid' | 'password'>,
    rawPassword: string
  ) => {
    const authRes = await registerWithFirebaseAuth(
      accountDraft.email,
      rawPassword,
      accountDraft.name
    );
    if (!authRes.ok || !authRes.uid) {
      setAuthError(
        authRes.error ?? 'Could not create your account. Please try again.'
      );
      return;
    }

    const finalAccount: StoredAccount = {
      ...accountDraft,
      firebaseUid: authRes.uid,
      password: '',
    };

    await onRegisterAccount(finalAccount);
    logAppEvent('sign_up', {
      role: finalAccount.role,
      city: finalAccount.city,
    });

    setSummary({
      mode: 'register',
      role: finalAccount.role,
      submittedAt: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
      registeredUser: {
        id: finalAccount.id,
        identifier: finalAccount.email,
        role: finalAccount.role,
        name: finalAccount.name,
        city: finalAccount.city,
      },
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setHasAttemptedSubmit(true);
    setAuthError(null);

    const nextErrors: FieldErrors = {};

    if (mode === 'login') {
      const idErr = validateLoginIdentifier(loginForm.identifier);
      const pwErr = loginForm.password ? undefined : 'Password is required.';
      if (idErr) nextErrors.identifier = idErr;
      if (pwErr) nextErrors.password = pwErr;

      setTouched({ identifier: true, password: true });
      setErrors(nextErrors);

      if (Object.keys(nextErrors).length > 0) return;

      if (
        verifyPlatformAdminAccess(loginForm.identifier, loginForm.password)
      ) {
        logAppEvent('login', { method: 'admin' });
        onLoginSuccess({
          id: 'ADMIN-00001',
          identifier: loginForm.identifier.trim().toLowerCase(),
          role: 'admin',
          name: 'Platform Admin',
          city: 'All Cities',
        });
        return;
      }

      const rawIdentifier = loginForm.identifier.trim();
      const normalizedId = rawIdentifier.toLowerCase();
      const isEmailLogin = rawIdentifier.includes('@');

      setIsSubmitting(true);
      try {
        let matched = accounts.find(
          (acc) =>
            acc.email.toLowerCase() === normalizedId ||
            acc.phone === rawIdentifier
        );

        if (!matched) {
          matched =
            (await findAccountInFirestore(
              isEmailLogin ? { email: normalizedId } : { phone: rawIdentifier }
            ).catch(() => null)) ?? undefined;
        }

        if (!matched && !isEmailLogin) {
          setAuthError(
            'No registered account found for this email or phone number. Please register first.'
          );
          return;
        }

        const emailToAuthenticate = matched ? matched.email : rawIdentifier;
        let authRes = await loginWithFirebaseAuth(
          emailToAuthenticate,
          loginForm.password
        );

        // Seamless migration for pre-Firebase local accounts
        if (
          !authRes.ok &&
          matched &&
          !matched.firebaseUid &&
          matched.password &&
          matched.password === loginForm.password
        ) {
          const migrated = await registerWithFirebaseAuth(
            matched.email,
            loginForm.password,
            matched.name
          );
          if (migrated.ok && migrated.uid) {
            authRes = migrated;
            const updatedAcc: StoredAccount = {
              ...matched,
              firebaseUid: migrated.uid,
            };
            matched = updatedAcc;
            await saveAccountToFirestore(updatedAcc).catch(() => undefined);
            onLinkFirebaseUid?.(matched.id, migrated.uid);
          }
        }

        if (!authRes.ok) {
          if (!matched) {
            setAuthError(
              'No registered account found for this email or phone number. Please register first.'
            );
          } else {
            setAuthError(
              authRes.error ?? 'Incorrect password. Please check and try again.'
            );
          }
          return;
        }

        if (!matched && authRes.uid) {
          matched =
            (await findAccountInFirestore({
              uid: authRes.uid,
              email: emailToAuthenticate,
            }).catch(() => null)) ?? undefined;
        }

        if (!matched) {
          await signOutFirebase();
          setAuthError(
            'No registered account found for this email or phone number. Please register first.'
          );
          return;
        }

        if (matched.role !== role) {
          await signOutFirebase();
          setAuthError(
            `This account is registered as a ${
              matched.role === 'consumer' ? 'User (Consumer)' : 'Worker'
            }. Switch the role selector above to log in.`
          );
          return;
        }

        if (matched.isBlocked) {
          await signOutFirebase();
          setAuthError(
            matched.blockedReason
              ? `Your account has been suspended: ${matched.blockedReason}`
              : 'Your account has been suspended by platform administration. Please contact support.'
          );
          return;
        }

        if (authRes.uid && matched.firebaseUid !== authRes.uid) {
          const linkedAccount: StoredAccount = {
            ...matched,
            firebaseUid: authRes.uid,
          };
          matched = linkedAccount;
          await saveAccountToFirestore(linkedAccount).catch(() => undefined);
          onLinkFirebaseUid?.(matched.id, authRes.uid);
        }

        logAppEvent('login', {
          role: matched.role,
          city: matched.city,
        });

        onLoginSuccess({
          id: matched.id,
          identifier: matched.email || matched.phone,
          role: matched.role,
          name: matched.name,
          city: matched.city,
        });
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (role === 'consumer') {
      const nameErr = validateName(consumerForm.name);
      const phoneErr = validatePhone(consumerForm.phone);
      const emailErr = validateEmail(consumerForm.email);
      const cityErr = validateCity(consumerForm.city);
      const addrErr = validateAddress(consumerForm.address);
      const pwErr = validatePassword(consumerForm.password);

      if (nameErr) nextErrors.name = nameErr;
      if (phoneErr) nextErrors.phone = phoneErr;
      if (emailErr) nextErrors.email = emailErr;
      if (cityErr) nextErrors.city = cityErr;
      if (addrErr) nextErrors.address = addrErr;
      if (pwErr) nextErrors.password = pwErr;

      setTouched({
        name: true,
        phone: true,
        email: true,
        city: true,
        address: true,
        password: true,
      });
      setErrors(nextErrors);

      if (Object.keys(nextErrors).length > 0) return;

      const emailLower = consumerForm.email.trim().toLowerCase();
      const phoneTrim = consumerForm.phone.trim();
      if (isReservedPlatformEmail(emailLower)) {
        setAuthError('This email address is unavailable. Please use another.');
        return;
      }

      setIsSubmitting(true);
      try {
        if (await checkDuplicateAccount(emailLower, phoneTrim)) {
          setAuthError(
            'An account with this email or phone number already exists. Please log in instead.'
          );
          return;
        }

        const trimmedAddress = consumerForm.address.trim();
        await completeRegistration(
          {
            id: generateNextUserId(accounts, 'consumer'),
            role: 'consumer',
            name: consumerForm.name.trim(),
            phone: phoneTrim,
            email: consumerForm.email.trim(),
            city: consumerForm.city,
            address: trimmedAddress,
            savedAddresses: [
              {
                id: `ADDR-${Date.now().toString(36).toUpperCase()}`,
                label: 'Home',
                addressLine: trimmedAddress,
                city: consumerForm.city,
                isDefault: true,
              },
            ],
            createdAt: new Date().toISOString(),
          },
          consumerForm.password
        );
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Worker registration
    const nameErr = validateName(workerForm.name);
    const phoneErr = validatePhone(workerForm.phone);
    const emailErr = validateEmail(workerForm.email);
    const cityErr = validateCity(workerForm.city);
    const catErr = validateServiceCategories(workerForm.serviceCategories);
    const serviceErr = validateServiceType(workerForm.serviceType);
    const aadhaarErr = validateAadhaar(workerForm.aadhaar);
    const pwErr = validatePassword(workerForm.password);

    if (nameErr) nextErrors.name = nameErr;
    if (phoneErr) nextErrors.phone = phoneErr;
    if (emailErr) nextErrors.email = emailErr;
    if (cityErr) nextErrors.city = cityErr;
    if (catErr) nextErrors.serviceCategories = catErr;
    if (serviceErr) nextErrors.serviceType = serviceErr;
    if (aadhaarErr) nextErrors.aadhaar = aadhaarErr;
    if (pwErr) nextErrors.password = pwErr;

    setTouched({
      name: true,
      phone: true,
      email: true,
      city: true,
      serviceCategories: true,
      serviceType: true,
      aadhaar: true,
      password: true,
    });
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) return;

    const emailLower = workerForm.email.trim().toLowerCase();
    const phoneTrim = workerForm.phone.trim();
    if (isReservedPlatformEmail(emailLower)) {
      setAuthError('This email address is unavailable. Please use another.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (await checkDuplicateAccount(emailLower, phoneTrim)) {
        setAuthError(
          'An account with this email or phone number already exists. Please log in instead.'
        );
        return;
      }

      const aadhaarDigits = workerForm.aadhaar.replace(/\D/g, '');
      await completeRegistration(
        {
          id: generateNextUserId(accounts, 'worker'),
          role: 'worker',
          name: workerForm.name.trim(),
          phone: phoneTrim,
          email: workerForm.email.trim(),
          city: workerForm.city,
          serviceCategoryIds: workerForm.serviceCategories.slice(0, 1),
          serviceDetails: workerForm.serviceType.trim(),
          aadhaarLast4: aadhaarDigits.slice(-4),
          isAvailable: true,
          workerApprovalStatus: requireWorkerApproval ? 'Pending' : 'Approved',
          isVerifiedByAdmin: false,
          createdAt: new Date().toISOString(),
        },
        workerForm.password
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const activePassword =
    mode === 'login'
      ? loginForm.password
      : role === 'consumer'
        ? consumerForm.password
        : workerForm.password;

  const activePhone =
    role === 'consumer' ? consumerForm.phone : workerForm.phone;

  const activeCity =
    role === 'consumer' ? consumerForm.city : workerForm.city;

  const isWorker = role === 'worker';
  const showcaseCategories = activeCategories.slice(0, 6);
  const categoryChipColors = [
    'bg-amber-400/20 text-amber-100 border-amber-300/30',
    'bg-cyan-400/20 text-cyan-50 border-cyan-300/30',
    'bg-emerald-400/20 text-emerald-50 border-emerald-300/30',
    'bg-rose-400/20 text-rose-50 border-rose-300/30',
    'bg-violet-400/20 text-violet-50 border-violet-300/30',
    'bg-sky-400/20 text-sky-50 border-sky-300/30',
  ];

  return (
    <div className="relative min-h-dvh flex flex-col overflow-x-hidden bg-gradient-to-br from-sky-50 via-indigo-50/70 to-emerald-50/80 text-slate-900">
      {/* Colorful Ambient Gradient Orbs & Texture */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-0 overflow-hidden"
      >
        <div className="absolute -top-28 -left-24 h-96 w-96 rounded-full bg-gradient-to-br from-blue-400/30 via-indigo-400/25 to-violet-400/20 blur-3xl" />
        <div className="absolute top-1/4 -right-24 h-96 w-96 rounded-full bg-gradient-to-br from-emerald-400/25 via-teal-400/25 to-cyan-400/20 blur-3xl" />
        <div className="absolute -bottom-24 left-1/3 h-80 w-80 rounded-full bg-gradient-to-tr from-amber-300/25 via-rose-300/20 to-fuchsia-300/20 blur-3xl" />
        <div className="absolute inset-0 opacity-30 [background-image:radial-gradient(#94a3b8_1px,transparent_1px)] [background-size:24px_24px] [mask-image:radial-gradient(ellipse_75%_75%_at_50%_40%,#000_25%,transparent_100%)]" />
      </div>

      {/* Top Bar */}
      <header className="relative z-10 w-full border-b border-indigo-200/60 bg-white/80 backdrop-blur-md">
        <div className="mx-auto max-w-6xl xl:max-w-7xl px-3.5 xs:px-4 sm:px-6 lg:px-8 py-3 sm:py-3.5 lg:py-4 flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <BrandLogo
              onClick={() => {
                if (summary) void signOutFirebase();
                onBackHome();
              }}
            />
          </div>

          <button
            type="button"
            onClick={() => {
              if (summary) void signOutFirebase();
              onBackHome();
            }}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-indigo-200/80 bg-gradient-to-r from-white to-indigo-50/80 px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold text-indigo-700 shadow-2xs hover:border-indigo-300 hover:from-blue-50 hover:to-indigo-100/80 transition-all cursor-pointer"
          >
            <span aria-hidden="true">←</span>
            <span className="hidden xs:inline">Back to Home</span>
            <span className="xs:hidden">Home</span>
          </button>
        </div>
      </header>

      {/* Colorful Split / Centered Auth Container */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-3.5 xs:px-4 sm:px-6 lg:px-8 py-6 sm:py-10 lg:py-12">
        <div className="w-full max-w-lg lg:max-w-5xl rounded-2xl sm:rounded-3xl border border-white/80 bg-white/95 backdrop-blur-xl shadow-2xl shadow-indigo-950/10 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Colorful Left Showcase Panel (Desktop) */}
          <aside
            className={`hidden lg:flex lg:col-span-5 relative flex-col justify-between p-8 xl:p-10 text-white overflow-hidden transition-colors duration-300 ${
              isWorker
                ? 'bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-600'
                : 'bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600'
            }`}
          >
            {/* Decorative Colorful Glows */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-16 -right-16 h-56 w-56 rounded-full bg-white/15 blur-2xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-20 -left-16 h-64 w-64 rounded-full bg-amber-300/20 blur-2xl"
            />

            <div className="relative z-10">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/15 px-3.5 py-1 text-xs font-semibold tracking-wide backdrop-blur-sm">
                <span className="h-2 w-2 rounded-full bg-amber-300" />
                {isWorker ? 'Worker Partner Portal' : 'Neighborhood Access'}
              </span>

              <h2 className="mt-6 font-display text-3xl font-extrabold tracking-tight leading-tight">
                {mode === 'login'
                  ? 'Pick up right where you left off.'
                  : isWorker
                    ? 'Turn your local skills into steady work.'
                    : 'Trusted local help, right in your city.'}
              </h2>

              <p className="mt-3 text-sm leading-relaxed text-white/85">
                {mode === 'login'
                  ? 'Sign in to manage bookings, view service requests, and stay connected with your local community.'
                  : isWorker
                    ? 'Create your verified service profile, choose your category, and receive direct bookings nearby.'
                    : 'Join in seconds to discover real available professionals across Indian cities.'}
              </p>

              {/* Colorful Service Category Pills */}
              {showcaseCategories.length > 0 && (
                <div className="mt-7">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-white/75 mb-2.5">
                    Popular Service Categories
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {showcaseCategories.map((cat, idx) => (
                      <span
                        key={cat.id}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium backdrop-blur-xs ${
                          categoryChipColors[idx % categoryChipColors.length]
                        }`}
                      >
                        {cat.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Feature Cards */}
            <div className="relative z-10 mt-8 space-y-2.5">
              <div className="flex items-center gap-3 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 backdrop-blur-sm">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-400/25 text-amber-200">
                  <svg
                    aria-hidden="true"
                    className="h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                </span>
                <div className="text-xs">
                  <div className="font-semibold text-white">
                    Pan-India City Matching
                  </div>
                  <div className="text-white/75">
                    Real local professionals filtered by your city
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 backdrop-blur-sm">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-400/25 text-emerald-200">
                  <svg
                    aria-hidden="true"
                    className="h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
                    <path d="m9 12 2 2 4-4" />
                  </svg>
                </span>
                <div className="text-xs">
                  <div className="font-semibold text-white">
                    Verified Two-Sided Accounts
                  </div>
                  <div className="text-white/75">
                    Dedicated Consumer and Worker dashboards
                  </div>
                </div>
              </div>
            </div>
          </aside>

          {/* Right Form Panel */}
          <div className="lg:col-span-7 flex flex-col">
            {/* Colorful Top Accent Banner (Mobile / Tablet) */}
            <div
              className={`lg:hidden px-4 xs:px-5 py-3.5 text-white ${
                isWorker
                  ? 'bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600'
                  : 'bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-xs">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
                  {isWorker ? 'Worker Portal' : 'Consumer Access'}
                </span>
                <span className="text-[11px] font-medium text-white/85">
                  {mode === 'login' ? 'Account Sign In' : 'New Registration'}
                </span>
              </div>
            </div>

            <div className="p-4 xs:p-5 sm:p-8 flex-1">
              {/* Mode Switcher: Register | Log In */}
              <div
                role="tablist"
                aria-label="Authentication mode"
                className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100/90 p-1.5 border border-slate-200/70"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'register'}
                  onClick={() => handleModeChange('register')}
                  className={`rounded-lg py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    mode === 'register'
                      ? isWorker
                        ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm shadow-emerald-600/25'
                        : 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-600/25'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  Register
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={() => handleModeChange('login')}
                  className={`rounded-lg py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    mode === 'login'
                      ? isWorker
                        ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm shadow-emerald-600/25'
                        : 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-600/25'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  Log In
                </button>
              </div>

              {/* Heading */}
              <div className="mt-5 sm:mt-6 text-center sm:text-left">
                <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
                  {mode === 'register'
                    ? role === 'consumer'
                      ? 'Create your Consumer account'
                      : 'Create your Worker account'
                    : 'Welcome back'}
                </h1>
                <p className="mt-1 text-xs sm:text-sm text-slate-600">
                  {mode === 'register'
                    ? role === 'consumer'
                      ? 'Sign up to find real available workers in your city.'
                      : 'Register your skills and city so nearby residents can book you.'
                    : 'Sign in with your registered email or 10-digit phone number.'}
                </p>
              </div>

              {/* Role Selector */}
              <div className="mt-5">
                <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Select Role
                </span>
                <div
                  role="radiogroup"
                  aria-label="Account role"
                  className="grid grid-cols-2 gap-2 sm:gap-3"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={role === 'consumer'}
                    onClick={() => handleRoleChange('consumer')}
                    className={`flex items-center gap-2 sm:gap-3 rounded-xl border px-2.5 sm:px-3.5 py-2.5 text-left transition-all cursor-pointer ${
                      role === 'consumer'
                        ? 'border-blue-500 bg-gradient-to-br from-blue-50 via-indigo-50/80 to-violet-50/70 text-blue-800 ring-2 ring-blue-500/20 shadow-xs'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/30'
                    }`}
                  >
                    <span
                      className={`inline-flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg transition-all ${
                        role === 'consumer'
                          ? 'bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-600/30'
                          : 'bg-blue-50 text-blue-600'
                      }`}
                    >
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
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs sm:text-sm font-semibold leading-tight">
                        User
                      </span>
                      <span className="block truncate text-[11px] sm:text-xs opacity-80">
                        Consumer
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={role === 'worker'}
                    onClick={() => handleRoleChange('worker')}
                    className={`flex items-center gap-2 sm:gap-3 rounded-xl border px-2.5 sm:px-3.5 py-2.5 text-left transition-all cursor-pointer ${
                      role === 'worker'
                        ? 'border-emerald-500 bg-gradient-to-br from-emerald-50 via-teal-50/80 to-cyan-50/70 text-emerald-800 ring-2 ring-emerald-500/20 shadow-xs'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/30'
                    }`}
                  >
                    <span
                      className={`inline-flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg transition-all ${
                        role === 'worker'
                          ? 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm shadow-emerald-600/30'
                          : 'bg-emerald-50 text-emerald-600'
                      }`}
                    >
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
                        <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
                      </svg>
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs sm:text-sm font-semibold leading-tight">
                        Worker
                      </span>
                      <span className="block truncate text-[11px] sm:text-xs opacity-80">
                        Service Provider
                      </span>
                    </span>
                  </button>
                </div>
              </div>

            {authError ? (
              <div
                role="alert"
                className="mt-5 rounded-xl border border-red-200 bg-red-50/70 px-4 py-3 text-xs sm:text-sm text-red-700"
              >
                <p className="font-medium">{authError}</p>
                {mode === 'login' && authError.includes('Please register') && (
                  <button
                    type="button"
                    onClick={() => handleModeChange('register')}
                    className="mt-1.5 font-semibold text-red-800 underline underline-offset-4 hover:text-red-950 cursor-pointer"
                  >
                    Create a new account now →
                  </button>
                )}
              </div>
            ) : null}

            {/* Confirmation Summary View OR Form */}
            {summary ? (
              <div
                role="status"
                aria-live="polite"
                className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5"
              >
                <div className="flex items-start gap-3">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
                    <svg
                      aria-hidden="true"
                      className="h-5 w-5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </span>
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900">
                      {summary.role === 'consumer'
                        ? 'Consumer Registration Complete'
                        : 'Worker Registration Complete'}
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                      Your{' '}
                      {summary.role === 'consumer'
                        ? 'User (Consumer)'
                        : 'Worker (Service Provider)'}{' '}
                      account in <strong>{summary.registeredUser.city}</strong>{' '}
                      was created at {summary.submittedAt}.
                    </p>
                    <div className="mt-2.5 inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs">
                      <span className="text-slate-500 font-medium">
                        User ID:
                      </span>
                      <span className="font-mono font-bold text-slate-900">
                        {summary.registeredUser.id}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleModeChange('login')}
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-blue-200 hover:bg-blue-50/60 hover:text-blue-700 transition-all cursor-pointer"
                  >
                    Proceed to Log In
                  </button>
                  <button
                    type="button"
                    onClick={() => onLoginSuccess(summary.registeredUser)}
                    className="flex-1 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-600/20 hover:bg-blue-700 transition-all cursor-pointer"
                  >
                    Continue to App
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                noValidate
                className="mt-6 space-y-4"
              >
                {mode === 'login' ? (
                  <>
                    <FieldWrapper
                      id="login-identifier"
                      label="Email / Phone"
                      error={errors.identifier}
                    >
                      <input
                        id="login-identifier"
                        type="text"
                        autoComplete="username"
                        value={loginForm.identifier}
                        placeholder="Registered email or 10-digit phone"
                        aria-invalid={Boolean(errors.identifier)}
                        aria-describedby={
                          errors.identifier
                            ? 'login-identifier-error'
                            : undefined
                        }
                        onChange={(e) => {
                          const val = e.target.value;
                          setLoginForm((prev) => ({
                            ...prev,
                            identifier: val,
                          }));
                          revalidateIfActive('identifier', val);
                        }}
                        onBlur={() =>
                          handleBlur('identifier', loginForm.identifier)
                        }
                        className={getInputClasses(Boolean(errors.identifier))}
                      />
                    </FieldWrapper>

                    <FieldWrapper
                      id="login-password"
                      label="Password"
                      error={errors.password}
                    >
                      <PasswordInput
                        id="login-password"
                        value={loginForm.password}
                        placeholder="Enter your password"
                        autoComplete="current-password"
                        hasError={Boolean(errors.password)}
                        showPassword={showPassword}
                        onToggleShow={() => setShowPassword((prev) => !prev)}
                        onChange={handlePasswordChange}
                        onBlur={() =>
                          handleBlur('password', loginForm.password)
                        }
                      />
                    </FieldWrapper>
                  </>
                ) : (
                  <>
                    <FieldWrapper
                      id="register-name"
                      label="Full Name"
                      error={errors.name}
                    >
                      <input
                        id="register-name"
                        type="text"
                        autoComplete="name"
                        value={
                          role === 'consumer'
                            ? consumerForm.name
                            : workerForm.name
                        }
                        placeholder="Enter your full name"
                        aria-invalid={Boolean(errors.name)}
                        aria-describedby={
                          errors.name ? 'register-name-error' : undefined
                        }
                        onChange={(e) =>
                          handleLettersFieldChange('name', e.target.value)
                        }
                        onBlur={() =>
                          handleBlur(
                            'name',
                            role === 'consumer'
                              ? consumerForm.name
                              : workerForm.name
                          )
                        }
                        className={getInputClasses(Boolean(errors.name))}
                      />
                    </FieldWrapper>

                    <FieldWrapper
                      id="register-phone"
                      label="Phone No"
                      error={errors.phone}
                    >
                      <input
                        id="register-phone"
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        autoComplete="tel-national"
                        value={activePhone}
                        placeholder="10-digit mobile number"
                        aria-invalid={Boolean(errors.phone)}
                        aria-describedby={
                          errors.phone ? 'register-phone-error' : undefined
                        }
                        onChange={(e) => handlePhoneChange(e.target.value)}
                        onBlur={() => handleBlur('phone', activePhone)}
                        className={getInputClasses(Boolean(errors.phone))}
                      />
                    </FieldWrapper>

                    <FieldWrapper
                      id="register-email"
                      label="Email"
                      error={errors.email}
                    >
                      <input
                        id="register-email"
                        type="email"
                        autoComplete="email"
                        value={
                          role === 'consumer'
                            ? consumerForm.email
                            : workerForm.email
                        }
                        placeholder="you@example.com"
                        aria-invalid={Boolean(errors.email)}
                        aria-describedby={
                          errors.email ? 'register-email-error' : undefined
                        }
                        onChange={(e) => handleEmailChange(e.target.value)}
                        onBlur={() =>
                          handleBlur(
                            'email',
                            role === 'consumer'
                              ? consumerForm.email
                              : workerForm.email
                          )
                        }
                        className={getInputClasses(Boolean(errors.email))}
                      />
                    </FieldWrapper>

                    <FieldWrapper
                      id="register-city"
                      label={
                        role === 'worker'
                          ? 'Service City (India)'
                          : 'City (India)'
                      }
                      error={errors.city}
                    >
                      <CitySelector
                        id="register-city"
                        value={activeCity}
                        onChange={handleCityChange}
                        variant="form"
                        hasError={Boolean(errors.city)}
                        placeholder="Select city"
                      />
                    </FieldWrapper>

                    {role === 'consumer' ? (
                      <FieldWrapper
                        id="register-address"
                        label="Address"
                        error={errors.address}
                      >
                        <textarea
                          id="register-address"
                          rows={2}
                          autoComplete="street-address"
                          value={consumerForm.address}
                          placeholder="House / Flat No., Street, Area, Landmark"
                          aria-invalid={Boolean(errors.address)}
                          aria-describedby={
                            errors.address ? 'register-address-error' : undefined
                          }
                          onChange={(e) => handleAddressChange(e.target.value)}
                          onBlur={() =>
                            handleBlur('address', consumerForm.address)
                          }
                          className={getInputClasses(Boolean(errors.address))}
                        />
                      </FieldWrapper>
                    ) : (
                      <>
                        {/* Worker: Single Job / Service Category Offered */}
                        <div>
                          <div className="mb-1.5 flex items-center justify-between gap-2 text-sm font-medium text-slate-800">
                            <span>
                              Job / Service You Offer
                              <span className="ml-0.5 text-red-500">*</span>
                            </span>
                            <span className="text-xs font-normal text-amber-700">
                              Choose 1 only · Cannot be changed later
                            </span>
                          </div>
                          <div
                            role="radiogroup"
                            aria-label="Job or service category"
                            className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 p-2.5 bg-slate-50/50"
                          >
                            {activeCategories.map((cat) => {
                              const selected =
                                workerForm.serviceCategories[0] === cat.id;
                              return (
                                <button
                                  key={cat.id}
                                  type="button"
                                  role="radio"
                                  onClick={() =>
                                    handleSelectWorkerCategory(cat.id)
                                  }
                                  aria-checked={selected}
                                  className={`rounded-full px-3 py-1 text-xs font-medium transition-all cursor-pointer ${
                                    selected
                                      ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-xs shadow-emerald-600/25'
                                      : 'border border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/40'
                                  }`}
                                >
                                  {cat.name}
                                </button>
                              );
                            })}
                          </div>
                          {errors.serviceCategories ? (
                            <p
                              role="alert"
                              className="mt-1.5 text-xs font-medium text-red-600"
                            >
                              {errors.serviceCategories}
                            </p>
                          ) : null}
                        </div>

                        <FieldWrapper
                          id="register-service"
                          label="Specialty Note"
                          required={false}
                          error={errors.serviceType}
                        >
                          <input
                            id="register-service"
                            type="text"
                            value={workerForm.serviceType}
                            placeholder="Optional detail (letters and spaces only)"
                            aria-invalid={Boolean(errors.serviceType)}
                            aria-describedby={
                              errors.serviceType
                                ? 'register-service-error'
                                : undefined
                            }
                            onChange={(e) =>
                              handleLettersFieldChange(
                                'serviceType',
                                e.target.value
                              )
                            }
                            onBlur={() =>
                              handleBlur('serviceType', workerForm.serviceType)
                            }
                            className={getInputClasses(
                              Boolean(errors.serviceType)
                            )}
                          />
                        </FieldWrapper>

                        <FieldWrapper
                          id="register-aadhaar"
                          label="Aadhaar No"
                          error={errors.aadhaar}
                        >
                          <input
                            id="register-aadhaar"
                            type="text"
                            inputMode="numeric"
                            maxLength={14}
                            value={workerForm.aadhaar}
                            placeholder="12-digit Aadhaar number"
                            aria-invalid={Boolean(errors.aadhaar)}
                            aria-describedby={
                              errors.aadhaar
                                ? 'register-aadhaar-error'
                                : undefined
                            }
                            onChange={(e) => handleAadhaarChange(e.target.value)}
                            onBlur={() =>
                              handleBlur('aadhaar', workerForm.aadhaar)
                            }
                            className={`${getInputClasses(
                              Boolean(errors.aadhaar)
                            )} tracking-wider font-mono`}
                          />
                        </FieldWrapper>
                      </>
                    )}

                    <FieldWrapper
                      id="register-password"
                      label="Password"
                      error={errors.password}
                    >
                      <PasswordInput
                        id="register-password"
                        value={activePassword}
                        placeholder="Create a password"
                        autoComplete="new-password"
                        hasError={Boolean(errors.password)}
                        showPassword={showPassword}
                        onToggleShow={() => setShowPassword((prev) => !prev)}
                        onChange={handlePasswordChange}
                        onBlur={() => handleBlur('password', activePassword)}
                      />
                    </FieldWrapper>
                  </>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`mt-2 w-full rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-lg active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                    isWorker
                      ? 'bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 shadow-emerald-600/25 hover:from-emerald-700 hover:via-teal-700 hover:to-cyan-700 hover:shadow-xl hover:shadow-emerald-600/30 focus-visible:outline-emerald-600'
                      : 'bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 shadow-blue-600/25 hover:from-blue-700 hover:via-indigo-700 hover:to-violet-700 hover:shadow-xl hover:shadow-blue-600/30 focus-visible:outline-blue-600'
                  }`}
                >
                  {isSubmitting
                    ? mode === 'register'
                      ? 'Creating Account...'
                      : 'Signing In...'
                    : mode === 'register'
                      ? role === 'consumer'
                        ? 'Create Consumer Account'
                        : 'Create Worker Account'
                      : `Log In as ${role === 'consumer' ? 'User' : 'Worker'}`}
                </button>

                <p className="pt-2 text-center text-sm text-slate-600">
                  {mode === 'login' ? (
                    <>
                      Don&apos;t have an account?{' '}
                      <button
                        type="button"
                        onClick={() => handleModeChange('register')}
                        className={`font-semibold hover:underline underline-offset-4 cursor-pointer ${
                          isWorker
                            ? 'text-emerald-600 hover:text-emerald-700'
                            : 'text-indigo-600 hover:text-indigo-700'
                        }`}
                      >
                        Register now
                      </button>
                    </>
                  ) : (
                    <>
                      Already have an account?{' '}
                      <button
                        type="button"
                        onClick={() => handleModeChange('login')}
                        className={`font-semibold hover:underline underline-offset-4 cursor-pointer ${
                          isWorker
                            ? 'text-emerald-600 hover:text-emerald-700'
                            : 'text-indigo-600 hover:text-indigo-700'
                        }`}
                      >
                        Log in instead
                      </button>
                    </>
                  )}
                </p>
              </form>
            )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
