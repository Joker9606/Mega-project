import { useMemo, useState, type FormEvent } from 'react';
import {
  CATEGORY_SUGGESTED_SKILLS,
  COMMON_WORKER_LANGUAGES,
  SERVICE_CATEGORIES,
  WORKER_WORKING_DAYS,
  WORKER_WORKING_HOURS_PRESETS,
  type CategoryId,
} from '../data/servicesData';
import {
  getPasswordRequirements,
  sanitizeLettersAndSpaces,
  sanitizePhone,
  validateAlternatePhone,
  validateBio,
  validateCity,
  validateEmail,
  validateExperienceYears,
  validateName,
  validatePassword,
  validatePhone,
  validateServiceCategories,
  validateServiceType,
  validateTagEntry,
} from '../utils/authValidation';
import {
  getWorkerProfileCompleteness,
  normalizeAvailableSlotIds,
  normalizeBlockedDates,
  type BookingRecord,
  type ReviewRecord,
  type StoredAccount,
  type WorkerAvatarTone,
  type WorkerContactPreference,
  type WorkerProfile,
  type WorkerProfileDetailsUpdate,
} from '../utils/networkStore';
import {
  RATING_LABELS,
  getWorkerRatingSummary,
  type StarScore,
} from '../utils/reviews';
import { AppHeader } from './AppHeader';
import { CitySelector } from './CitySelector';
import { FeedbackCard } from './FeedbackCard';
import { RatingDistributionBars, StarRatingDisplay } from './StarRating';
import type { ActionResult, ContactInfoUpdate } from './UserProfilePage';
import {
  AVATAR_TONE_CLASSES,
  WorkerProfileModal,
} from './WorkerProfileModal';

export type WorkerProfileSectionId =
  | 'profile'
  | 'skills'
  | 'contact'
  | 'essentials'
  | 'ratings'
  | 'password';

interface WorkerProfilePageProps {
  account: StoredAccount;
  bookings: BookingRecord[];
  reviews: ReviewRecord[];
  initialSection?: WorkerProfileSectionId;
  onBack: () => void;
  onOpenMySchedule?: () => void;
  onOpenAllJobs: () => void;
  onOpenReviews?: () => void;
  onOpenHelpSupport?: () => void;
  onLogout: () => void;
  onUpdateWorkerProfileDetails: (
    accountId: string,
    updates: WorkerProfileDetailsUpdate
  ) => void;
  onUpdateContactInfo: (
    accountId: string,
    updates: ContactInfoUpdate
  ) => ActionResult;
  onChangePassword: (
    accountId: string,
    currentPassword: string,
    newPassword: string
  ) => Promise<ActionResult> | ActionResult;
  onReplyToReview?: (reviewId: string, replyText: string) => boolean;
}

const WORKER_SECTIONS: {
  id: WorkerProfileSectionId;
  label: string;
  subtitle: string;
}[] = [
  {
    id: 'profile',
    label: 'Name & Profile',
    subtitle: 'Identity, city, bio & status',
  },
  {
    id: 'skills',
    label: 'Skills & Expertise',
    subtitle: 'Skills, experience & languages',
  },
  {
    id: 'contact',
    label: 'Contact Details',
    subtitle: 'Phone, WhatsApp & email',
  },
  {
    id: 'essentials',
    label: 'Work Essentials',
    subtitle: 'Areas, schedule & trust',
  },
  {
    id: 'ratings',
    label: 'Ratings & Reviews',
    subtitle: 'Customer ratings, feedback & average',
  },
  {
    id: 'password',
    label: 'Change Password',
    subtitle: 'Update login credentials',
  },
];

const AVATAR_TONE_OPTIONS: { id: WorkerAvatarTone; label: string; dot: string }[] = [
  { id: 'blue', label: 'Royal Blue', dot: 'bg-blue-600' },
  { id: 'emerald', label: 'Emerald', dot: 'bg-emerald-600' },
  { id: 'indigo', label: 'Indigo', dot: 'bg-indigo-600' },
  { id: 'teal', label: 'Teal', dot: 'bg-teal-600' },
  { id: 'amber', label: 'Amber', dot: 'bg-amber-500' },
  { id: 'rose', label: 'Rose', dot: 'bg-rose-600' },
];

const CONTACT_PREFERENCES: WorkerContactPreference[] = [
  'Phone Call',
  'WhatsApp',
  'In-App Updates',
];

function getInputClasses(hasError: boolean, extraRightPadding = false): string {
  const base =
    'w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:outline-none focus:ring-2';
  const padding = extraRightPadding ? 'pr-11' : '';
  const state = hasError
    ? 'border-red-500 bg-red-50/30 focus:border-red-500 focus:ring-red-500/20'
    : 'border-slate-200 bg-white hover:border-slate-300 focus:border-blue-600 focus:ring-blue-600/15';
  return `${base} ${padding} ${state}`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'W';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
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

function WorkerSectionIcon({ id }: { id: WorkerProfileSectionId }) {
  switch (id) {
    case 'profile':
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
    case 'skills':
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
          <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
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
    case 'essentials':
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
          <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
          <line x1="16" x2="16" y1="2" y2="6" />
          <line x1="8" x2="8" y1="2" y2="6" />
          <line x1="3" x2="21" y1="10" y2="10" />
        </svg>
      );
    case 'ratings':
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
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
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

export function WorkerProfilePage({
  account,
  bookings,
  reviews,
  initialSection = 'profile',
  onBack,
  onOpenMySchedule,
  onOpenAllJobs,
  onOpenReviews,
  onOpenHelpSupport,
  onLogout,
  onUpdateWorkerProfileDetails,
  onUpdateContactInfo,
  onChangePassword,
  onReplyToReview,
}: WorkerProfilePageProps) {
  const [activeSection, setActiveSection] =
    useState<WorkerProfileSectionId>(initialSection);
  const [showPublicPreview, setShowPublicPreview] = useState<boolean>(false);
  const [banner, setBanner] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);

  // 1. Name & Profile State
  const [name, setName] = useState<string>(account.name);
  const [city, setCity] = useState<string>(account.city);
  const [bio, setBio] = useState<string>(account.bio ?? '');
  const [avatarTone, setAvatarTone] = useState<WorkerAvatarTone>(
    account.avatarTone ?? 'blue'
  );
  const [isAvailable, setIsAvailable] = useState<boolean>(
    account.isAvailable ?? true
  );
  const [emergencyAvailable, setEmergencyAvailable] = useState<boolean>(
    account.emergencyAvailable ?? false
  );
  const [profileErrors, setProfileErrors] = useState<{
    name?: string;
    city?: string;
    bio?: string;
  }>({});

  // 2. Skills & Expertise State
  const lockedWorkerCategories = useMemo(
    () => (account.serviceCategoryIds ?? []).slice(0, 1),
    [account.serviceCategoryIds]
  );
  const isJobLocked = lockedWorkerCategories.length > 0;
  const [workerCategories, setWorkerCategories] = useState<CategoryId[]>(
    lockedWorkerCategories
  );
  const [specialtyNote, setSpecialtyNote] = useState<string>(
    account.serviceDetails ?? ''
  );
  const [skills, setSkills] = useState<string[]>(account.skills ?? []);
  const [customSkillInput, setCustomSkillInput] = useState<string>('');
  const [skillInputError, setSkillInputError] = useState<string | undefined>();
  const [experienceYears, setExperienceYears] = useState<string>(
    typeof account.experienceYears === 'number'
      ? String(account.experienceYears)
      : ''
  );
  const [languages, setLanguages] = useState<string[]>(account.languages ?? []);
  const [customLangInput, setCustomLangInput] = useState<string>('');
  const [langInputError, setLangInputError] = useState<string | undefined>();
  const [toolsAvailable, setToolsAvailable] = useState<boolean>(
    account.toolsAvailable ?? false
  );
  const [skillsErrors, setSkillsErrors] = useState<{
    serviceCategories?: string;
    serviceType?: string;
    experienceYears?: string;
  }>({});

  // 3. Contact Details State
  const [phone, setPhone] = useState<string>(account.phone);
  const [email, setEmail] = useState<string>(account.email);
  const [alternatePhone, setAlternatePhone] = useState<string>(
    account.alternatePhone ?? ''
  );
  const [whatsappAvailable, setWhatsappAvailable] = useState<boolean>(
    account.whatsappAvailable ?? false
  );
  const [preferredContactMethod, setPreferredContactMethod] =
    useState<WorkerContactPreference>(
      account.preferredContactMethod ?? 'Phone Call'
    );
  const [contactErrors, setContactErrors] = useState<{
    phone?: string;
    email?: string;
    alternatePhone?: string;
  }>({});

  // 4. Work Essentials State
  const [serviceAreas, setServiceAreas] = useState<string[]>(
    account.serviceAreas ?? []
  );
  const [areaInput, setAreaInput] = useState<string>('');
  const [areaInputError, setAreaInputError] = useState<string | undefined>();
  const [workingDays, setWorkingDays] = useState<string[]>(
    account.workingDays ?? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  );
  const [workingHours, setWorkingHours] = useState<string>(
    account.workingHours ?? '8:00 AM – 8:00 PM'
  );
  const [essentialsErrors, setEssentialsErrors] = useState<{
    workingDays?: string;
    workingHours?: string;
  }>({});

  // 5. Password State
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

  const workerBookings = useMemo(
    () => bookings.filter((bk) => bk.workerId === account.id),
    [account.id, bookings]
  );

  const completedJobsCount = useMemo(
    () => workerBookings.filter((bk) => bk.status === 'Completed').length,
    [workerBookings]
  );

  const [ratingFilter, setRatingFilter] = useState<'all' | StarScore>('all');
  const [replyFilter, setReplyFilter] = useState<
    'all' | 'needs_reply' | 'replied'
  >('all');
  const [reviewSortOrder, setReviewSortOrder] = useState<
    'newest' | 'highest' | 'lowest'
  >('newest');

  const workerReviews = useMemo(
    () =>
      reviews
        .filter((rev) => rev.workerId === account.id)
        .sort(
          (a, b) =>
            new Date(b.updatedAt ?? b.createdAt).getTime() -
            new Date(a.updatedAt ?? a.createdAt).getTime()
        ),
    [account.id, reviews]
  );

  const ratingSummary = useMemo(
    () => getWorkerRatingSummary(reviews, account.id),
    [account.id, reviews]
  );

  const repliedReviewsCount = useMemo(
    () => workerReviews.filter((rev) => Boolean(rev.workerReply?.trim())).length,
    [workerReviews]
  );

  const reviewReplyRate =
    workerReviews.length > 0
      ? Math.round((repliedReviewsCount / workerReviews.length) * 100)
      : null;

  const filteredWorkerReviews = useMemo(() => {
    const list = workerReviews.filter((rev) => {
      if (ratingFilter !== 'all' && Math.round(rev.rating) !== ratingFilter) {
        return false;
      }
      const hasReply = Boolean(rev.workerReply?.trim());
      if (replyFilter === 'needs_reply' && hasReply) return false;
      if (replyFilter === 'replied' && !hasReply) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (reviewSortOrder === 'highest') {
        return (
          b.rating - a.rating ||
          new Date(b.updatedAt ?? b.createdAt).getTime() -
            new Date(a.updatedAt ?? a.createdAt).getTime()
        );
      }
      if (reviewSortOrder === 'lowest') {
        return (
          a.rating - b.rating ||
          new Date(b.updatedAt ?? b.createdAt).getTime() -
            new Date(a.updatedAt ?? a.createdAt).getTime()
        );
      }
      return (
        new Date(b.updatedAt ?? b.createdAt).getTime() -
        new Date(a.updatedAt ?? a.createdAt).getTime()
      );
    });
  }, [ratingFilter, replyFilter, reviewSortOrder, workerReviews]);

  const completeness = useMemo(
    () => getWorkerProfileCompleteness(account),
    [account]
  );

  const activeCategoryId = workerCategories[0];
  const suggestedSkills = useMemo(
    () =>
      activeCategoryId
        ? CATEGORY_SUGGESTED_SKILLS[activeCategoryId] ?? []
        : [],
    [activeCategoryId]
  );

  // Live preview object reflecting saved account + current unsaved edits
  const previewWorkerProfile = useMemo<WorkerProfile>(
    () => ({
      id: account.id,
      name: name.trim() || account.name,
      city: city || account.city,
      serviceCategoryIds: workerCategories.slice(0, 1),
      serviceDetails: specialtyNote.trim(),
      isAvailable,
      isBlocked: Boolean(account.isBlocked),
      workerApprovalStatus: account.workerApprovalStatus ?? 'Approved',
      workerApprovalNote: account.workerApprovalNote,
      isVerifiedByAdmin: Boolean(account.isVerifiedByAdmin),
      phone: phone.trim() || account.phone,
      email: email.trim() || account.email,
      alternatePhone: alternatePhone.trim() || undefined,
      whatsappAvailable,
      preferredContactMethod,
      bio: bio.trim(),
      skills,
      experienceYears:
        experienceYears.trim() !== '' &&
        Number.isFinite(Number(experienceYears))
          ? Number(experienceYears)
          : undefined,
      languages,
      serviceAreas,
      workingDays,
      workingHours: workingHours.trim() || '8:00 AM – 8:00 PM',
      availableSlotIds: normalizeAvailableSlotIds(account.availableSlotIds),
      blockedDates: normalizeBlockedDates(account.blockedDates),
      toolsAvailable,
      emergencyAvailable,
      isAadhaarVerified: Boolean(account.aadhaarLast4),
      joinedAt: account.createdAt,
      avatarTone,
    }),
    [
      account.aadhaarLast4,
      account.availableSlotIds,
      account.blockedDates,
      account.createdAt,
      account.email,
      account.id,
      account.isBlocked,
      account.isVerifiedByAdmin,
      account.name,
      account.phone,
      account.city,
      account.workerApprovalNote,
      account.workerApprovalStatus,
      alternatePhone,
      avatarTone,
      bio,
      city,
      email,
      emergencyAvailable,
      experienceYears,
      isAvailable,
      languages,
      name,
      phone,
      preferredContactMethod,
      serviceAreas,
      skills,
      specialtyNote,
      toolsAvailable,
      whatsappAvailable,
      workerCategories,
      workingDays,
      workingHours,
    ]
  );

  const switchSection = (section: WorkerProfileSectionId) => {
    setActiveSection(section);
    setBanner(null);
  };

  const handleReplySubmit = (reviewId: string, replyText: string) => {
    if (!onReplyToReview) return;
    const ok = onReplyToReview(reviewId, replyText);
    if (ok) {
      setBanner({
        tone: 'success',
        message: 'Your response to customer feedback has been published.',
      });
    } else {
      setBanner({
        tone: 'error',
        message: 'Unable to publish your reply right now. Please try again.',
      });
    }
  };

  // -------------------------------------------------------------------------
  // 1. Save Name & Profile
  // -------------------------------------------------------------------------
  const handleNameChange = (raw: string) => {
    const { value, hadInvalidChars } = sanitizeLettersAndSpaces(raw);
    setName(value);
    if (hadInvalidChars) {
      setProfileErrors((prev) => ({
        ...prev,
        name: 'Letters and spaces only — numbers and symbols are removed.',
      }));
      return;
    }
    if (profileErrors.name) {
      setProfileErrors((prev) => ({ ...prev, name: validateName(value) }));
    }
  };

  const handleProfileSubmit = (e: FormEvent) => {
    e.preventDefault();
    setBanner(null);

    const nextErrors: typeof profileErrors = {
      name: validateName(name),
      city: validateCity(city),
      bio: validateBio(bio),
    };
    const filtered = Object.fromEntries(
      Object.entries(nextErrors).filter(([, v]) => Boolean(v))
    ) as typeof profileErrors;

    setProfileErrors(filtered);
    if (Object.keys(filtered).length > 0) return;

    onUpdateWorkerProfileDetails(account.id, {
      name: name.trim(),
      city,
      bio: bio.trim(),
      avatarTone,
      isAvailable,
      emergencyAvailable,
    });

    setBanner({
      tone: 'success',
      message: 'Worker name and profile details updated successfully.',
    });
  };

  // -------------------------------------------------------------------------
  // 2. Skills & Expertise Handlers
  // -------------------------------------------------------------------------
  const toggleSkill = (skillLabel: string) => {
    setSkillInputError(undefined);
    setSkills((prev) => {
      const exists = prev.some(
        (s) => s.toLowerCase() === skillLabel.toLowerCase()
      );
      if (exists) {
        return prev.filter(
          (s) => s.toLowerCase() !== skillLabel.toLowerCase()
        );
      }
      if (prev.length >= 12) {
        setSkillInputError('You can add up to 12 skills on your profile.');
        return prev;
      }
      return [...prev, skillLabel];
    });
  };

  const handleAddCustomSkill = () => {
    const err = validateTagEntry(customSkillInput, 'skill');
    if (err) {
      setSkillInputError(err);
      return;
    }
    const trimmed = customSkillInput.trim();
    if (skills.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setSkillInputError('This skill is already added.');
      return;
    }
    if (skills.length >= 12) {
      setSkillInputError('You can add up to 12 skills on your profile.');
      return;
    }
    setSkills((prev) => [...prev, trimmed]);
    setCustomSkillInput('');
    setSkillInputError(undefined);
  };

  const toggleLanguage = (lang: string) => {
    setLangInputError(undefined);
    setLanguages((prev) => {
      const exists = prev.some((l) => l.toLowerCase() === lang.toLowerCase());
      if (exists) {
        return prev.filter((l) => l.toLowerCase() !== lang.toLowerCase());
      }
      if (prev.length >= 8) {
        setLangInputError('You can list up to 8 languages.');
        return prev;
      }
      return [...prev, lang];
    });
  };

  const handleAddCustomLanguage = () => {
    const err = validateTagEntry(customLangInput, 'language');
    if (err) {
      setLangInputError(err);
      return;
    }
    const trimmed = customLangInput.trim();
    if (languages.some((l) => l.toLowerCase() === trimmed.toLowerCase())) {
      setLangInputError('This language is already selected.');
      return;
    }
    if (languages.length >= 8) {
      setLangInputError('You can list up to 8 languages.');
      return;
    }
    setLanguages((prev) => [...prev, trimmed]);
    setCustomLangInput('');
    setLangInputError(undefined);
  };

  const handleSkillsSubmit = (e: FormEvent) => {
    e.preventDefault();
    setBanner(null);

    const nextErrors: typeof skillsErrors = {
      serviceType: validateServiceType(specialtyNote),
      experienceYears: validateExperienceYears(experienceYears),
    };
    if (!isJobLocked) {
      nextErrors.serviceCategories =
        validateServiceCategories(workerCategories);
    }

    const filtered = Object.fromEntries(
      Object.entries(nextErrors).filter(([, v]) => Boolean(v))
    ) as typeof skillsErrors;

    setSkillsErrors(filtered);
    if (Object.keys(filtered).length > 0) return;

    onUpdateWorkerProfileDetails(account.id, {
      ...(!isJobLocked
        ? { serviceCategoryIds: workerCategories.slice(0, 1) }
        : {}),
      serviceDetails: specialtyNote.trim(),
      skills,
      experienceYears:
        experienceYears.trim() !== '' ? Number(experienceYears.trim()) : undefined,
      languages,
      toolsAvailable,
    });

    setBanner({
      tone: 'success',
      message: 'Skills, experience, and languages saved to your worker profile.',
    });
  };

  // -------------------------------------------------------------------------
  // 3. Contact Details Handlers
  // -------------------------------------------------------------------------
  const handleContactSubmit = (e: FormEvent) => {
    e.preventDefault();
    setBanner(null);

    const nextErrors: typeof contactErrors = {
      phone: validatePhone(phone),
      email: validateEmail(email),
      alternatePhone: validateAlternatePhone(alternatePhone),
    };
    const filtered = Object.fromEntries(
      Object.entries(nextErrors).filter(([, v]) => Boolean(v))
    ) as typeof contactErrors;

    setContactErrors(filtered);
    if (Object.keys(filtered).length > 0) return;

    const result = onUpdateContactInfo(account.id, {
      phone: phone.trim(),
      email: email.trim(),
    });

    if (!result.ok) {
      setBanner({
        tone: 'error',
        message: result.error ?? 'Could not update contact details.',
      });
      return;
    }

    onUpdateWorkerProfileDetails(account.id, {
      alternatePhone: alternatePhone.trim() || undefined,
      whatsappAvailable,
      preferredContactMethod,
    });

    setBanner({
      tone: 'success',
      message: 'Contact details and communication preferences updated.',
    });
  };

  // -------------------------------------------------------------------------
  // 4. Work Essentials Handlers
  // -------------------------------------------------------------------------
  const handleAddServiceArea = () => {
    const err = validateTagEntry(areaInput, 'locality / area');
    if (err) {
      setAreaInputError(err);
      return;
    }
    const trimmed = areaInput.trim();
    if (serviceAreas.some((a) => a.toLowerCase() === trimmed.toLowerCase())) {
      setAreaInputError('This locality is already in your service areas.');
      return;
    }
    if (serviceAreas.length >= 12) {
      setAreaInputError('You can add up to 12 service areas.');
      return;
    }
    setServiceAreas((prev) => [...prev, trimmed]);
    setAreaInput('');
    setAreaInputError(undefined);
  };

  const toggleWorkingDay = (day: string) => {
    setEssentialsErrors((prev) => ({ ...prev, workingDays: undefined }));
    setWorkingDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleEssentialsSubmit = (e: FormEvent) => {
    e.preventDefault();
    setBanner(null);

    const nextErrors: typeof essentialsErrors = {};
    if (workingDays.length === 0) {
      nextErrors.workingDays = 'Select at least one working day.';
    }
    if (!workingHours.trim()) {
      nextErrors.workingHours = 'Enter or select your working hours.';
    }

    setEssentialsErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    onUpdateWorkerProfileDetails(account.id, {
      serviceAreas,
      workingDays: WORKER_WORKING_DAYS.filter((d) => workingDays.includes(d)),
      workingHours: workingHours.trim(),
    });

    setBanner({
      tone: 'success',
      message: 'Service areas and working schedule saved.',
    });
  };

  // -------------------------------------------------------------------------
  // 5. Password Handler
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

  const activeToneClass =
    AVATAR_TONE_CLASSES[avatarTone] ?? AVATAR_TONE_CLASSES.blue;
  const primaryCategory = lockedWorkerCategories[0]
    ? SERVICE_CATEGORIES.find((c) => c.id === lockedWorkerCategories[0])
    : undefined;

  return (
    <div className="min-h-dvh flex flex-col bg-slate-50/60 text-slate-900">
      <AppHeader
        onBrandClick={onBack}
        navItems={[
          ...(onOpenMySchedule
            ? [
                {
                  id: 'my-schedule',
                  label: 'My Schedule',
                  onClick: onOpenMySchedule,
                },
              ]
            : []),
          {
            id: 'all-jobs',
            label: 'All Jobs',
            badgeCount: workerBookings.length,
            badgeTone: 'blue',
            onClick: onOpenAllJobs,
          },
          ...(onOpenReviews
            ? [
                {
                  id: 'reviews',
                  label: 'My Reviews',
                  onClick: onOpenReviews,
                },
              ]
            : []),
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
        backLabel="Back to Dashboard"
        onBack={onBack}
        onLogout={onLogout}
      />

      <main className="flex-1 mx-auto w-full max-w-6xl xl:max-w-7xl px-3.5 xs:px-4 sm:px-6 lg:px-8 py-5 sm:py-9 space-y-5 sm:space-y-6">
        {/* Top Worker Profile Overview Header */}
        <section className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 lg:p-7 shadow-2xs space-y-5">
          <p className="text-[11px] sm:text-xs font-medium text-slate-500">
            <button
              type="button"
              onClick={onBack}
              className="hover:text-blue-600 transition-colors cursor-pointer"
            >
              Worker Dashboard
            </button>{' '}
            / <span className="text-slate-900 font-semibold">Worker Profile</span>
          </p>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-5">
            <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0">
              <div
                aria-hidden="true"
                className={`relative flex h-14 w-14 sm:h-16 sm:w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${activeToneClass} font-display text-lg sm:text-2xl font-extrabold text-white shadow-md`}
              >
                {getInitials(account.name)}
                <span
                  className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white ${
                    isAvailable ? 'bg-emerald-500' : 'bg-slate-400'
                  }`}
                />
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-lg sm:text-2xl font-extrabold text-slate-900 truncate">
                    {account.name}
                  </h1>
                  <span className="rounded-full bg-blue-50 border border-blue-200/70 px-2.5 py-0.5 text-[11px] sm:text-xs font-semibold text-blue-700">
                    {primaryCategory?.shortLabel ?? 'Service Worker'}
                  </span>
                </div>

                <p className="mt-1 text-xs sm:text-sm text-slate-600">
                  <span className="font-mono font-semibold text-slate-800">
                    {account.id}
                  </span>{' '}
                  · {account.city} · Member since{' '}
                  {formatMemberSince(account.createdAt)}
                </p>

                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => switchSection('ratings')}
                    className="inline-flex items-center gap-1.5 rounded-lg px-1.5 py-0.5 -ml-1.5 hover:bg-slate-100 transition-colors cursor-pointer"
                    title="View Ratings & Reviews"
                  >
                    <StarRatingDisplay
                      rating={ratingSummary.averageRating}
                      totalReviews={ratingSummary.totalReviews}
                      size="xs"
                    />
                  </button>
                  <span className="text-xs font-semibold text-slate-600">
                    {completedJobsCount}{' '}
                    {completedJobsCount === 1 ? 'job done' : 'jobs done'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const nextAvail = !isAvailable;
                  setIsAvailable(nextAvail);
                  onUpdateWorkerProfileDetails(account.id, {
                    isAvailable: nextAvail,
                  });
                  setBanner({
                    tone: 'success',
                    message: nextAvail
                      ? 'You are now marked Available for customer bookings.'
                      : 'You are now marked Unavailable for new bookings.',
                  });
                }}
                aria-pressed={isAvailable}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  isAvailable
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs'
                    : 'bg-slate-200 text-slate-800 hover:bg-slate-300'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${
                    isAvailable ? 'bg-white' : 'bg-slate-500'
                  }`}
                />
                <span>
                  {isAvailable ? 'Available for Bookings' : 'Unavailable'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowPublicPreview(true)}
                className="rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2 text-xs sm:text-sm font-semibold text-blue-700 hover:bg-blue-100 transition-colors cursor-pointer"
              >
                Preview Public Profile
              </button>
            </div>
          </div>

          {/* Profile Completeness Meter */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-800">
                Profile Completeness: {completeness.percent}%
              </span>
              <span className="text-slate-600">
                {completeness.missingItems.length > 0
                  ? `Add ${completeness.missingItems.slice(0, 3).join(', ')} to stand out to residents`
                  : 'All essential worker profile details completed!'}
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  completeness.percent >= 85
                    ? 'bg-emerald-500'
                    : completeness.percent >= 50
                      ? 'bg-blue-600'
                      : 'bg-amber-500'
                }`}
                style={{ width: `${completeness.percent}%` }}
              />
            </div>
          </div>
        </section>

        {/* Status Banner */}
        {banner && (
          <div
            role={banner.tone === 'error' ? 'alert' : 'status'}
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs sm:text-sm font-medium ${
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

        {/* Two-Column Worker Profile Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
          {/* Left Navigation */}
          <aside className="lg:col-span-4 xl:col-span-3">
            <nav
              aria-label="Worker profile sections"
              className="rounded-2xl border border-slate-200/90 bg-white p-2 shadow-2xs grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1.5"
            >
              {WORKER_SECTIONS.map((section) => {
                const isActive = activeSection === section.id;
                return (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => switchSection(section.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex flex-col sm:flex-row items-start gap-1.5 sm:gap-3 rounded-xl px-3 py-2.5 sm:px-3.5 sm:py-3 text-left transition-all cursor-pointer ${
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
                      <WorkerSectionIcon id={section.id} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-1.5 text-xs sm:text-sm font-semibold">
                        <span className="leading-snug">{section.label}</span>
                        {section.id === 'skills' && skills.length > 0 && (
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                              isActive
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {skills.length}
                          </span>
                        )}
                        {section.id === 'ratings' &&
                          ratingSummary.averageRating !== null && (
                            <span
                              className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                                isActive
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-amber-50 text-amber-800 border border-amber-200/80'
                              }`}
                            >
                              {ratingSummary.averageRating.toFixed(1)}★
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

          {/* Right Form Panels */}
          <div className="lg:col-span-8 xl:col-span-9">
            {/* =============================================================== */}
            {/* 1. NAME & PROFILE                                               */}
            {/* =============================================================== */}
            {activeSection === 'profile' && (
              <section
                aria-labelledby="worker-profile-heading"
                className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 lg:p-7 shadow-2xs"
              >
                <div className="border-b border-slate-100 pb-4">
                  <h2
                    id="worker-profile-heading"
                    className="font-display text-lg sm:text-xl font-bold text-slate-900"
                  >
                    Name &amp; Profile Overview
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-slate-600">
                    Customize how residents see your name, city, bio, and badge
                    appearance across service listings.
                  </p>
                </div>

                <form
                  onSubmit={handleProfileSubmit}
                  noValidate
                  className="mt-5 space-y-5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="wp-name"
                        className="mb-1.5 block text-sm font-medium text-slate-800"
                      >
                        Full Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="wp-name"
                        type="text"
                        autoComplete="name"
                        value={name}
                        onChange={(e) => handleNameChange(e.target.value)}
                        onBlur={() =>
                          setProfileErrors((prev) => ({
                            ...prev,
                            name: validateName(name),
                          }))
                        }
                        placeholder="Enter your full name"
                        aria-invalid={Boolean(profileErrors.name)}
                        className={getInputClasses(Boolean(profileErrors.name))}
                      />
                      {profileErrors.name ? (
                        <p
                          role="alert"
                          className="mt-1.5 text-xs font-medium text-red-600"
                        >
                          {profileErrors.name}
                        </p>
                      ) : null}
                    </div>

                    <div>
                      <label
                        htmlFor="wp-city"
                        className="mb-1.5 block text-sm font-medium text-slate-800"
                      >
                        Primary Service City (India){' '}
                        <span className="text-red-500">*</span>
                      </label>
                      <CitySelector
                        id="wp-city"
                        value={city}
                        onChange={(nextCity) => {
                          setCity(nextCity);
                          if (profileErrors.city) {
                            setProfileErrors((prev) => ({
                              ...prev,
                              city: validateCity(nextCity),
                            }));
                          }
                        }}
                        variant="form"
                        hasError={Boolean(profileErrors.city)}
                      />
                      {profileErrors.city ? (
                        <p
                          role="alert"
                          className="mt-1.5 text-xs font-medium text-red-600"
                        >
                          {profileErrors.city}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <label
                        htmlFor="wp-bio"
                        className="block text-sm font-medium text-slate-800"
                      >
                        Profile Summary / About You
                      </label>
                      <span className="text-xs text-slate-400">
                        {bio.trim().length}/400
                      </span>
                    </div>
                    <textarea
                      id="wp-bio"
                      rows={3}
                      maxLength={400}
                      value={bio}
                      onChange={(e) => {
                        setBio(e.target.value);
                        if (profileErrors.bio) {
                          setProfileErrors((prev) => ({
                            ...prev,
                            bio: validateBio(e.target.value),
                          }));
                        }
                      }}
                      onBlur={() =>
                        setProfileErrors((prev) => ({
                          ...prev,
                          bio: validateBio(bio),
                        }))
                      }
                      placeholder="Describe your work style, years in the trade, and the kinds of neighborhood jobs you handle best..."
                      aria-invalid={Boolean(profileErrors.bio)}
                      className={getInputClasses(Boolean(profileErrors.bio))}
                    />
                    {profileErrors.bio ? (
                      <p
                        role="alert"
                        className="mt-1.5 text-xs font-medium text-red-600"
                      >
                        {profileErrors.bio}
                      </p>
                    ) : (
                      <p className="mt-1 text-xs text-slate-500">
                        Shown on your public worker profile card when residents
                        compare workers.
                      </p>
                    )}
                  </div>

                  {/* Avatar Theme */}
                  <div>
                    <span className="mb-2 block text-sm font-medium text-slate-800">
                      Profile Avatar Color Theme
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {AVATAR_TONE_OPTIONS.map((tone) => {
                        const active = avatarTone === tone.id;
                        return (
                          <button
                            key={tone.id}
                            type="button"
                            onClick={() => setAvatarTone(tone.id)}
                            aria-pressed={active}
                            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                              active
                                ? 'border-blue-600 bg-blue-50 text-blue-800 ring-1 ring-blue-600/20'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                            }`}
                          >
                            <span
                              className={`h-3 w-3 rounded-full ${tone.dot}`}
                            />
                            <span>{tone.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Availability & Same-Day Toggle */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isAvailable}
                        onChange={(e) => setIsAvailable(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span>
                        <span className="block text-sm font-semibold text-slate-900">
                          Available for New Bookings
                        </span>
                        <span className="block text-xs text-slate-500">
                          Appear in live resident searches for {city}.
                        </span>
                      </span>
                    </label>

                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={emergencyAvailable}
                        onChange={(e) =>
                          setEmergencyAvailable(e.target.checked)
                        }
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span>
                        <span className="block text-sm font-semibold text-slate-900">
                          Urgent / Same-Day Visits
                        </span>
                        <span className="block text-xs text-slate-500">
                          Highlight that you accept urgent same-day repairs.
                        </span>
                      </span>
                    </label>
                  </div>

                  {/* Read-only Identity & Aadhaar Metadata */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs">
                    <div>
                      <div className="font-semibold uppercase tracking-wider text-slate-400">
                        Account Role
                      </div>
                      <div className="mt-1 font-semibold text-slate-800">
                        Service Worker
                      </div>
                    </div>
                    <div>
                      <div className="font-semibold uppercase tracking-wider text-slate-400">
                        Worker ID
                      </div>
                      <div className="mt-1 font-mono font-semibold text-slate-800">
                        {account.id}
                      </div>
                    </div>
                    <div>
                      <div className="font-semibold uppercase tracking-wider text-slate-400">
                        Aadhaar No
                      </div>
                      <div className="mt-1 font-semibold text-slate-800">
                        {account.aadhaarLast4
                          ? `XXXX XXXX ${account.aadhaarLast4}`
                          : 'Not provided'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-1">
                    <button
                      type="submit"
                      className="w-full sm:w-auto rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 active:scale-[0.99] transition-all cursor-pointer"
                    >
                      Save Name &amp; Profile
                    </button>
                  </div>
                </form>
              </section>
            )}

            {/* =============================================================== */}
            {/* 2. SKILLS & EXPERTISE                                           */}
            {/* =============================================================== */}
            {activeSection === 'skills' && (
              <section
                aria-labelledby="worker-skills-heading"
                className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 lg:p-7 shadow-2xs"
              >
                <div className="border-b border-slate-100 pb-4">
                  <h2
                    id="worker-skills-heading"
                    className="font-display text-lg sm:text-xl font-bold text-slate-900"
                  >
                    Skills &amp; Expertise
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-slate-600">
                    Showcase your specialized skills, years of hands-on
                    experience, and languages spoken.
                  </p>
                </div>

                <form
                  onSubmit={handleSkillsSubmit}
                  noValidate
                  className="mt-5 space-y-5"
                >
                  {/* Registered Job Category */}
                  <div>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-slate-800">
                        Registered Job Category{' '}
                        {!isJobLocked && (
                          <span className="text-red-500">*</span>
                        )}
                      </span>
                      {isJobLocked ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                          Locked at registration
                        </span>
                      ) : (
                        <span className="text-xs text-amber-700">
                          Choose 1 only · Cannot be changed later
                        </span>
                      )}
                    </div>

                    {isJobLocked ? (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                        <span className="inline-flex items-center rounded-full bg-blue-600 px-3 py-1 text-xs font-semibold text-white">
                          {primaryCategory?.name ?? lockedWorkerCategories[0]}
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {SERVICE_CATEGORIES.map((cat) => {
                          const active = workerCategories[0] === cat.id;
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => {
                                setWorkerCategories([cat.id]);
                                setSkillsErrors((prev) => ({
                                  ...prev,
                                  serviceCategories: undefined,
                                }));
                              }}
                              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                                active
                                  ? 'bg-blue-600 text-white'
                                  : 'border border-slate-200 bg-white text-slate-600 hover:border-blue-300'
                              }`}
                            >
                              {cat.name}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {skillsErrors.serviceCategories ? (
                      <p
                        role="alert"
                        className="mt-1.5 text-xs font-medium text-red-600"
                      >
                        {skillsErrors.serviceCategories}
                      </p>
                    ) : null}
                  </div>

                  {/* Specialty Headline & Experience */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="wp-specialty"
                        className="mb-1.5 block text-sm font-medium text-slate-800"
                      >
                        Specialty Headline (Optional)
                      </label>
                      <input
                        id="wp-specialty"
                        type="text"
                        value={specialtyNote}
                        onChange={(e) => {
                          const { value, hadInvalidChars } =
                            sanitizeLettersAndSpaces(e.target.value);
                          setSpecialtyNote(value);
                          if (hadInvalidChars) {
                            setSkillsErrors((prev) => ({
                              ...prev,
                              serviceType:
                                'Letters and spaces only — numbers and symbols are removed.',
                            }));
                            return;
                          }
                          if (skillsErrors.serviceType) {
                            setSkillsErrors((prev) => ({
                              ...prev,
                              serviceType: validateServiceType(value),
                            }));
                          }
                        }}
                        placeholder="e.g., Residential wiring and inverter setup"
                        className={getInputClasses(
                          Boolean(skillsErrors.serviceType)
                        )}
                      />
                      {skillsErrors.serviceType ? (
                        <p
                          role="alert"
                          className="mt-1.5 text-xs font-medium text-red-600"
                        >
                          {skillsErrors.serviceType}
                        </p>
                      ) : null}
                    </div>

                    <div>
                      <label
                        htmlFor="wp-experience"
                        className="mb-1.5 block text-sm font-medium text-slate-800"
                      >
                        Experience (Years)
                      </label>
                      <input
                        id="wp-experience"
                        type="number"
                        min={0}
                        max={60}
                        inputMode="numeric"
                        value={experienceYears}
                        onChange={(e) => {
                          setExperienceYears(e.target.value);
                          if (skillsErrors.experienceYears) {
                            setSkillsErrors((prev) => ({
                              ...prev,
                              experienceYears: validateExperienceYears(
                                e.target.value
                              ),
                            }));
                          }
                        }}
                        onBlur={() =>
                          setSkillsErrors((prev) => ({
                            ...prev,
                            experienceYears:
                              validateExperienceYears(experienceYears),
                          }))
                        }
                        placeholder="e.g., 5"
                        className={getInputClasses(
                          Boolean(skillsErrors.experienceYears)
                        )}
                      />
                      {skillsErrors.experienceYears ? (
                        <p
                          role="alert"
                          className="mt-1.5 text-xs font-medium text-red-600"
                        >
                          {skillsErrors.experienceYears}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {/* Core Skills Tag Manager */}
                  <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/60 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-sm font-semibold text-slate-900">
                          Your Skills ({skills.length}/12)
                        </span>
                        <p className="text-xs text-slate-500">
                          Tap suggested skills or add your own specific skills.
                        </p>
                      </div>
                    </div>

                    {suggestedSkills.length > 0 && (
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                          Quick Add for {primaryCategory?.shortLabel}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {suggestedSkills.map((item) => {
                            const selected = skills.some(
                              (s) => s.toLowerCase() === item.toLowerCase()
                            );
                            return (
                              <button
                                key={item}
                                type="button"
                                onClick={() => toggleSkill(item)}
                                aria-pressed={selected}
                                className={`rounded-full px-3 py-1 text-xs font-semibold transition-all cursor-pointer ${
                                  selected
                                    ? 'bg-blue-600 text-white shadow-2xs'
                                    : 'border border-slate-200 bg-white text-slate-700 hover:border-blue-300'
                                }`}
                              >
                                {selected ? `✓ ${item}` : `+ ${item}`}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Custom Skill Input */}
                    <div className="flex flex-col xs:flex-row gap-2 pt-1">
                      <input
                        type="text"
                        value={customSkillInput}
                        maxLength={40}
                        onChange={(e) => {
                          setCustomSkillInput(e.target.value);
                          if (skillInputError) setSkillInputError(undefined);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddCustomSkill();
                          }
                        }}
                        placeholder="Add custom skill (e.g., Geyser Thermostat Fix)"
                        className={getInputClasses(Boolean(skillInputError))}
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomSkill}
                        className="shrink-0 rounded-xl border border-blue-200 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer"
                      >
                        + Add Skill
                      </button>
                    </div>
                    {skillInputError ? (
                      <p role="alert" className="text-xs font-medium text-red-600">
                        {skillInputError}
                      </p>
                    ) : null}

                    {/* Active Skills */}
                    {skills.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {skills.map((skill) => (
                          <span
                            key={skill}
                            className="inline-flex items-center gap-1.5 rounded-full bg-blue-600/10 border border-blue-200 px-3 py-1 text-xs font-semibold text-blue-800"
                          >
                            <span>{skill}</span>
                            <button
                              type="button"
                              onClick={() => toggleSkill(skill)}
                              aria-label={`Remove ${skill}`}
                              className="rounded-full text-blue-600 hover:text-blue-900 cursor-pointer"
                            >
                              ✕
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Languages Spoken */}
                  <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/60 p-4">
                    <div>
                      <span className="text-sm font-semibold text-slate-900">
                        Languages Spoken ({languages.length}/8)
                      </span>
                      <p className="text-xs text-slate-500">
                        Helps residents communicate comfortably with you.
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {COMMON_WORKER_LANGUAGES.map((lang) => {
                        const selected = languages.some(
                          (l) => l.toLowerCase() === lang.toLowerCase()
                        );
                        return (
                          <button
                            key={lang}
                            type="button"
                            onClick={() => toggleLanguage(lang)}
                            aria-pressed={selected}
                            className={`rounded-full px-3 py-1 text-xs font-semibold transition-all cursor-pointer ${
                              selected
                                ? 'bg-slate-900 text-white'
                                : 'border border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                            }`}
                          >
                            {selected ? `✓ ${lang}` : lang}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-col xs:flex-row gap-2">
                      <input
                        type="text"
                        value={customLangInput}
                        maxLength={30}
                        onChange={(e) => {
                          setCustomLangInput(e.target.value);
                          if (langInputError) setLangInputError(undefined);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddCustomLanguage();
                          }
                        }}
                        placeholder="Add another language..."
                        className={getInputClasses(Boolean(langInputError))}
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomLanguage}
                        className="shrink-0 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        + Add Language
                      </button>
                    </div>
                    {langInputError ? (
                      <p role="alert" className="text-xs font-medium text-red-600">
                        {langInputError}
                      </p>
                    ) : null}
                  </div>

                  {/* Tools Toggle */}
                  <label className="flex items-start gap-3 rounded-xl border border-slate-200/80 bg-white p-3.5 cursor-pointer hover:border-blue-200 transition-colors">
                    <input
                      type="checkbox"
                      checked={toolsAvailable}
                      onChange={(e) => setToolsAvailable(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>
                      <span className="block text-sm font-semibold text-slate-900">
                        I bring my own tools &amp; essential equipment
                      </span>
                      <span className="block text-xs text-slate-500">
                        Displays a &ldquo;Brings Own Tools&rdquo; badge on your
                        worker profile.
                      </span>
                    </span>
                  </label>

                  <div className="flex items-center justify-end pt-1">
                    <button
                      type="submit"
                      className="w-full sm:w-auto rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 active:scale-[0.99] transition-all cursor-pointer"
                    >
                      Save Skills &amp; Expertise
                    </button>
                  </div>
                </form>
              </section>
            )}

            {/* =============================================================== */}
            {/* 3. CONTACT DETAILS                                              */}
            {/* =============================================================== */}
            {activeSection === 'contact' && (
              <section
                aria-labelledby="worker-contact-heading"
                className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 lg:p-7 shadow-2xs"
              >
                <div className="border-b border-slate-100 pb-4">
                  <h2
                    id="worker-contact-heading"
                    className="font-display text-lg sm:text-xl font-bold text-slate-900"
                  >
                    Contact Details
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-slate-600">
                    Manage your mobile number, WhatsApp availability, email, and
                    preferred contact method.
                  </p>
                </div>

                <form
                  onSubmit={handleContactSubmit}
                  noValidate
                  className="mt-5 space-y-5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="wp-phone"
                        className="mb-1.5 block text-sm font-medium text-slate-800"
                      >
                        Primary Mobile Number{' '}
                        <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="wp-phone"
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        autoComplete="tel-national"
                        value={phone}
                        onChange={(e) => {
                          const { value, hadInvalidChars } = sanitizePhone(
                            e.target.value
                          );
                          setPhone(value);
                          if (hadInvalidChars) {
                            setContactErrors((prev) => ({
                              ...prev,
                              phone:
                                'Numbers only — letters and symbols are removed.',
                            }));
                            return;
                          }
                          if (contactErrors.phone) {
                            setContactErrors((prev) => ({
                              ...prev,
                              phone: validatePhone(value),
                            }));
                          }
                        }}
                        onBlur={() =>
                          setContactErrors((prev) => ({
                            ...prev,
                            phone: validatePhone(phone),
                          }))
                        }
                        placeholder="10-digit mobile number"
                        className={getInputClasses(Boolean(contactErrors.phone))}
                      />
                      {contactErrors.phone ? (
                        <p
                          role="alert"
                          className="mt-1.5 text-xs font-medium text-red-600"
                        >
                          {contactErrors.phone}
                        </p>
                      ) : (
                        <p className="mt-1.5 text-xs text-slate-500">
                          Used for login and resident booking calls.
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="wp-alt-phone"
                        className="mb-1.5 block text-sm font-medium text-slate-800"
                      >
                        Alternate / WhatsApp Number (Optional)
                      </label>
                      <input
                        id="wp-alt-phone"
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={alternatePhone}
                        onChange={(e) => {
                          const { value, hadInvalidChars } = sanitizePhone(
                            e.target.value
                          );
                          setAlternatePhone(value);
                          if (hadInvalidChars) {
                            setContactErrors((prev) => ({
                              ...prev,
                              alternatePhone:
                                'Numbers only — letters and symbols are removed.',
                            }));
                            return;
                          }
                          if (contactErrors.alternatePhone) {
                            setContactErrors((prev) => ({
                              ...prev,
                              alternatePhone: validateAlternatePhone(value),
                            }));
                          }
                        }}
                        onBlur={() =>
                          setContactErrors((prev) => ({
                            ...prev,
                            alternatePhone:
                              validateAlternatePhone(alternatePhone),
                          }))
                        }
                        placeholder="Optional secondary 10-digit number"
                        className={getInputClasses(
                          Boolean(contactErrors.alternatePhone)
                        )}
                      />
                      {contactErrors.alternatePhone ? (
                        <p
                          role="alert"
                          className="mt-1.5 text-xs font-medium text-red-600"
                        >
                          {contactErrors.alternatePhone}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="wp-email"
                      className="mb-1.5 block text-sm font-medium text-slate-800"
                    >
                      Email Address <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="wp-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (contactErrors.email) {
                          setContactErrors((prev) => ({
                            ...prev,
                            email: validateEmail(e.target.value),
                          }));
                        }
                      }}
                      onBlur={() =>
                        setContactErrors((prev) => ({
                          ...prev,
                          email: validateEmail(email),
                        }))
                      }
                      placeholder="worker@example.com"
                      className={getInputClasses(Boolean(contactErrors.email))}
                    />
                    {contactErrors.email ? (
                      <p
                        role="alert"
                        className="mt-1.5 text-xs font-medium text-red-600"
                      >
                        {contactErrors.email}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={whatsappAvailable}
                        onChange={(e) => setWhatsappAvailable(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span>
                        <span className="block text-sm font-semibold text-slate-900">
                          Available on WhatsApp
                        </span>
                        <span className="block text-xs text-slate-500">
                          Lets residents know they can message or share photos
                          of the repair on WhatsApp.
                        </span>
                      </span>
                    </label>

                    <div className="pt-2 border-t border-slate-200/70">
                      <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Preferred Contact Method
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {CONTACT_PREFERENCES.map((method) => {
                          const active = preferredContactMethod === method;
                          return (
                            <button
                              key={method}
                              type="button"
                              onClick={() => setPreferredContactMethod(method)}
                              aria-pressed={active}
                              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                                active
                                  ? 'bg-blue-600 text-white'
                                  : 'border border-slate-200 bg-white text-slate-700 hover:border-blue-300'
                              }`}
                            >
                              {method}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end pt-1">
                    <button
                      type="submit"
                      className="w-full sm:w-auto rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 active:scale-[0.99] transition-all cursor-pointer"
                    >
                      Save Contact Details
                    </button>
                  </div>
                </form>
              </section>
            )}

            {/* =============================================================== */}
            {/* 4. WORK ESSENTIALS (AREAS & SCHEDULE)                           */}
            {/* =============================================================== */}
            {activeSection === 'essentials' && (
              <section
                aria-labelledby="worker-essentials-heading"
                className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 lg:p-7 shadow-2xs"
              >
                <div className="border-b border-slate-100 pb-4">
                  <h2
                    id="worker-essentials-heading"
                    className="font-display text-lg sm:text-xl font-bold text-slate-900"
                  >
                    Work Schedule &amp; Service Areas
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-slate-600">
                    Set the neighborhoods you cover in {city}, your working
                    hours, and working days.
                  </p>
                </div>

                <form
                  onSubmit={handleEssentialsSubmit}
                  noValidate
                  className="mt-5 space-y-5"
                >
                  {/* Service Areas */}
                  <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/60 p-4">
                    <div>
                      <span className="text-sm font-semibold text-slate-900">
                        Neighborhoods / Service Areas in {city} (
                        {serviceAreas.length}/12)
                      </span>
                      <p className="text-xs text-slate-500">
                        Add nearby sectors, colonies, or localities you can
                        reach quickly.
                      </p>
                    </div>

                    <div className="flex flex-col xs:flex-row gap-2">
                      <input
                        type="text"
                        value={areaInput}
                        maxLength={40}
                        onChange={(e) => {
                          setAreaInput(e.target.value);
                          if (areaInputError) setAreaInputError(undefined);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddServiceArea();
                          }
                        }}
                        placeholder={`e.g., Sector 15, Civil Lines, Main Market (${city})`}
                        className={getInputClasses(Boolean(areaInputError))}
                      />
                      <button
                        type="button"
                        onClick={handleAddServiceArea}
                        className="shrink-0 rounded-xl border border-blue-200 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer"
                      >
                        + Add Area
                      </button>
                    </div>
                    {areaInputError ? (
                      <p role="alert" className="text-xs font-medium text-red-600">
                        {areaInputError}
                      </p>
                    ) : null}

                    {serviceAreas.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {serviceAreas.map((area) => (
                          <span
                            key={area}
                            className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700"
                          >
                            <span aria-hidden="true">📍</span>
                            <span>{area}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setServiceAreas((prev) =>
                                  prev.filter((a) => a !== area)
                                )
                              }
                              aria-label={`Remove ${area}`}
                              className="text-slate-400 hover:text-slate-700 cursor-pointer"
                            >
                              ✕
                            </button>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">
                        No specific areas added yet — listed as covering all of{' '}
                        {city}.
                      </p>
                    )}
                  </div>

                  {/* Working Days */}
                  <div>
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-medium text-slate-800">
                        Working Days <span className="text-red-500">*</span>
                      </span>
                      <div className="flex items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() =>
                            setWorkingDays([
                              'Mon',
                              'Tue',
                              'Wed',
                              'Thu',
                              'Fri',
                              'Sat',
                            ])
                          }
                          className="font-semibold text-blue-600 hover:underline cursor-pointer"
                        >
                          Mon–Sat
                        </button>
                        <span className="text-slate-300">|</span>
                        <button
                          type="button"
                          onClick={() => setWorkingDays([...WORKER_WORKING_DAYS])}
                          className="font-semibold text-blue-600 hover:underline cursor-pointer"
                        >
                          All 7 Days
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {WORKER_WORKING_DAYS.map((day) => {
                        const active = workingDays.includes(day);
                        return (
                          <button
                            key={day}
                            type="button"
                            onClick={() => toggleWorkingDay(day)}
                            aria-pressed={active}
                            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                              active
                                ? 'bg-blue-600 text-white shadow-xs'
                                : 'border border-slate-200 bg-white text-slate-600 hover:border-blue-300'
                            }`}
                          >
                            {day}
                          </button>
                        );
                      })}
                    </div>
                    {essentialsErrors.workingDays ? (
                      <p
                        role="alert"
                        className="mt-1.5 text-xs font-medium text-red-600"
                      >
                        {essentialsErrors.workingDays}
                      </p>
                    ) : null}
                  </div>

                  {/* Working Hours */}
                  <div>
                    <label
                      htmlFor="wp-hours"
                      className="mb-1.5 block text-sm font-medium text-slate-800"
                    >
                      Working Hours <span className="text-red-500">*</span>
                    </label>
                    <div className="mb-2 flex flex-wrap gap-1.5">
                      {WORKER_WORKING_HOURS_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            setWorkingHours(preset);
                            setEssentialsErrors((prev) => ({
                              ...prev,
                              workingHours: undefined,
                            }));
                          }}
                          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                            workingHours === preset
                              ? 'bg-slate-900 text-white'
                              : 'border border-slate-200 bg-white text-slate-600 hover:border-blue-300'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                    <input
                      id="wp-hours"
                      type="text"
                      value={workingHours}
                      onChange={(e) => {
                        setWorkingHours(e.target.value);
                        if (essentialsErrors.workingHours) {
                          setEssentialsErrors((prev) => ({
                            ...prev,
                            workingHours: undefined,
                          }));
                        }
                      }}
                      placeholder="e.g., 8:00 AM – 8:00 PM"
                      className={getInputClasses(
                        Boolean(essentialsErrors.workingHours)
                      )}
                    />
                    {essentialsErrors.workingHours ? (
                      <p
                        role="alert"
                        className="mt-1.5 text-xs font-medium text-red-600"
                      >
                        {essentialsErrors.workingHours}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    {onOpenMySchedule ? (
                      <button
                        type="button"
                        onClick={onOpenMySchedule}
                        className="text-xs sm:text-sm font-semibold text-blue-700 hover:underline underline-offset-4 cursor-pointer"
                      >
                        Manage Slots &amp; Block Dates in My Schedule →
                      </button>
                    ) : (
                      <span />
                    )}
                    <button
                      type="submit"
                      className="w-full sm:w-auto rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 active:scale-[0.99] transition-all cursor-pointer"
                    >
                      Save Work Essentials
                    </button>
                  </div>
                </form>
              </section>
            )}

            {/* =============================================================== */}
            {/* 5. RATINGS & REVIEWS                                            */}
            {/* =============================================================== */}
            {activeSection === 'ratings' && (
              <section
                aria-labelledby="wp-ratings-heading"
                className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 lg:p-7 shadow-2xs space-y-6"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h2
                      id="wp-ratings-heading"
                      className="font-display text-lg sm:text-xl font-bold text-slate-900"
                    >
                      Ratings &amp; Reviews
                    </h2>
                    <p className="mt-1 text-xs sm:text-sm text-slate-600">
                      Your verified average rating, customer star breakdown, and
                      written customer feedback from completed bookings.
                    </p>
                  </div>
                  {onOpenReviews ? (
                    <button
                      type="button"
                      onClick={onOpenReviews}
                      className="self-start sm:self-auto shrink-0 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700 transition-colors cursor-pointer"
                    >
                      Open Community Reviews →
                    </button>
                  ) : null}
                </div>

                {/* Average Rating & Customer Ratings Overview */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
                  {/* Average Rating Card */}
                  <div className="lg:col-span-5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 sm:p-5 flex flex-col justify-between space-y-4">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Average Rating
                      </div>
                      <div className="mt-2.5 flex items-baseline gap-2.5">
                        <span className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900">
                          {ratingSummary.averageRating !== null
                            ? ratingSummary.averageRating.toFixed(1)
                            : '—'}
                        </span>
                        {ratingSummary.averageRating !== null ? (
                          <span className="text-sm font-semibold text-slate-500">
                            / 5.0
                          </span>
                        ) : null}
                      </div>

                      <div className="mt-2">
                        <StarRatingDisplay
                          rating={ratingSummary.averageRating}
                          totalReviews={ratingSummary.totalReviews}
                          size="sm"
                          showCount={false}
                          emptyLabel="No customer ratings yet"
                        />
                      </div>

                      <p className="mt-2 text-xs text-slate-600">
                        {ratingSummary.averageRating !== null ? (
                          <>
                            <strong className="text-slate-800">
                              {
                                RATING_LABELS[
                                  Math.min(
                                    5,
                                    Math.max(
                                      1,
                                      Math.round(ratingSummary.averageRating)
                                    )
                                  ) as StarScore
                                ]
                              }
                            </strong>{' '}
                            · Based on {ratingSummary.totalReviews}{' '}
                            {ratingSummary.totalReviews === 1
                              ? 'verified review'
                              : 'verified reviews'}
                          </>
                        ) : (
                          'Average rating updates automatically as customers review completed bookings.'
                        )}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-slate-200/80">
                      <div className="rounded-xl bg-white border border-slate-200/70 px-3 py-2">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Total Reviews
                        </div>
                        <div className="mt-0.5 font-display text-base font-extrabold text-slate-900">
                          {ratingSummary.totalReviews}
                        </div>
                      </div>
                      <div className="rounded-xl bg-white border border-slate-200/70 px-3 py-2">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Response Rate
                        </div>
                        <div className="mt-0.5 font-display text-base font-extrabold text-indigo-700">
                          {reviewReplyRate !== null
                            ? `${reviewReplyRate}%`
                            : '—'}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Customer Ratings Breakdown Card */}
                  <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Customer Ratings
                      </div>
                      {ratingFilter !== 'all' ? (
                        <button
                          type="button"
                          onClick={() => setRatingFilter('all')}
                          className="text-xs font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
                        >
                          Show all stars
                        </button>
                      ) : null}
                    </div>

                    <RatingDistributionBars
                      distribution={ratingSummary.distribution}
                      totalReviews={ratingSummary.totalReviews}
                    />

                    {/* Quick Star Filter Chips */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setRatingFilter('all')}
                        aria-pressed={ratingFilter === 'all'}
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                          ratingFilter === 'all'
                            ? 'bg-slate-900 text-white'
                            : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        All ({workerReviews.length})
                      </button>
                      {([5, 4, 3, 2, 1] as StarScore[]).map((star) => {
                        const count = ratingSummary.distribution[star] ?? 0;
                        const isSelected = ratingFilter === star;
                        return (
                          <button
                            key={star}
                            type="button"
                            onClick={() =>
                              setRatingFilter(isSelected ? 'all' : star)
                            }
                            aria-pressed={isSelected}
                            className={`rounded-full px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-amber-500 text-white'
                                : 'border border-slate-200 bg-white text-slate-600 hover:border-amber-300 hover:bg-amber-50/50'
                            }`}
                          >
                            {star}★ ({count})
                          </button>
                        );
                      })}
                    </div>

                    {/* Top Customer Praise Tags */}
                    <div className="pt-2 border-t border-slate-100">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                        Customer Highlights
                      </div>
                      {ratingSummary.topTags.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {ratingSummary.topTags.slice(0, 6).map((item) => (
                            <span
                              key={item.tag}
                              className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200/70 px-2.5 py-0.5 text-xs font-semibold text-blue-700"
                            >
                              <span>{item.tag}</span>
                              <span className="text-blue-900">
                                ({item.count})
                              </span>
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500">
                          Highlight tags such as Punctual or Quality Work appear
                          here once customers submit feedback.
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Customer Feedback List */}
                <div className="space-y-4 pt-2 border-t border-slate-100">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base sm:text-lg font-bold text-slate-900">
                        Customer Feedback ({filteredWorkerReviews.length})
                      </h3>
                      <p className="text-xs text-slate-500">
                        {workerReviews.length > 0
                          ? `${repliedReviewsCount} of ${workerReviews.length} ${
                              workerReviews.length === 1 ? 'review' : 'reviews'
                            } replied`
                          : 'Verified comments and ratings from customers you served.'}
                      </p>
                    </div>

                    {workerReviews.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2">
                        <label htmlFor="wp-reply-filter" className="sr-only">
                          Filter by reply status
                        </label>
                        <select
                          id="wp-reply-filter"
                          value={replyFilter}
                          onChange={(e) =>
                            setReplyFilter(
                              e.target.value as 'all' | 'needs_reply' | 'replied'
                            )
                          }
                          className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none cursor-pointer"
                        >
                          <option value="all">All Feedback</option>
                          <option value="needs_reply">Needs Reply</option>
                          <option value="replied">Replied</option>
                        </select>

                        <label htmlFor="wp-review-sort" className="sr-only">
                          Sort customer feedback
                        </label>
                        <select
                          id="wp-review-sort"
                          value={reviewSortOrder}
                          onChange={(e) =>
                            setReviewSortOrder(
                              e.target.value as 'newest' | 'highest' | 'lowest'
                            )
                          }
                          className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none cursor-pointer"
                        >
                          <option value="newest">Newest First</option>
                          <option value="highest">Highest Rated</option>
                          <option value="lowest">Lowest Rated</option>
                        </select>
                      </div>
                    )}
                  </div>

                  {filteredWorkerReviews.length > 0 ? (
                    <div className="space-y-3.5">
                      {filteredWorkerReviews.map((review) => (
                        <FeedbackCard
                          key={review.id}
                          review={review}
                          canReply={Boolean(onReplyToReview)}
                          onReplySubmit={handleReplySubmit}
                        />
                      ))}
                    </div>
                  ) : workerReviews.length > 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 p-8 text-center space-y-3">
                      <p className="text-sm font-semibold text-slate-800">
                        No customer feedback matches your current filters
                      </p>
                      <p className="text-xs text-slate-500">
                        Reset the star or reply filter to see all{' '}
                        {workerReviews.length} customer reviews.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setRatingFilter('all');
                          setReplyFilter('all');
                        }}
                        className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 cursor-pointer"
                      >
                        Reset Filters
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 p-8 text-center space-y-3">
                      <p className="font-display text-base font-bold text-slate-900">
                        No customer reviews yet
                      </p>
                      <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
                        Once a resident completes a booking with you and submits
                        their rating, their customer rating, written feedback,
                        and your average rating will appear here.
                      </p>
                      <button
                        type="button"
                        onClick={onOpenAllJobs}
                        className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
                      >
                        View My Jobs
                      </button>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* =============================================================== */}
            {/* 6. CHANGE PASSWORD                                              */}
            {/* =============================================================== */}
            {activeSection === 'password' && (
              <section
                aria-labelledby="wp-password-heading"
                className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 lg:p-7 shadow-2xs"
              >
                <div className="border-b border-slate-100 pb-4">
                  <h2
                    id="wp-password-heading"
                    className="font-display text-lg sm:text-xl font-bold text-slate-900"
                  >
                    Change Password
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-slate-600">
                    Verify your current password and choose a strong new
                    password combining letters and numbers.
                  </p>
                </div>

                <form
                  onSubmit={handlePasswordSubmit}
                  noValidate
                  className="mt-5 max-w-lg space-y-4"
                >
                  <div>
                    <label
                      htmlFor="wp-current-pw"
                      className="mb-1.5 block text-sm font-medium text-slate-800"
                    >
                      Current Password <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        id="wp-current-pw"
                        type={showCurrentPw ? 'text' : 'password'}
                        value={currentPassword}
                        onChange={(e) => {
                          setCurrentPassword(e.target.value);
                          if (passwordErrors.current) {
                            setPasswordErrors((prev) => ({
                              ...prev,
                              current: e.target.value
                                ? undefined
                                : 'Please enter your current password.',
                            }));
                          }
                        }}
                        placeholder="Enter current password"
                        autoComplete="current-password"
                        className={getInputClasses(
                          Boolean(passwordErrors.current),
                          true
                        )}
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPw((p) => !p)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 cursor-pointer"
                      >
                        {showCurrentPw ? 'Hide' : 'Show'}
                      </button>
                    </div>
                    {passwordErrors.current ? (
                      <p
                        role="alert"
                        className="mt-1.5 text-xs font-medium text-red-600"
                      >
                        {passwordErrors.current}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="wp-new-pw"
                      className="mb-1.5 block text-sm font-medium text-slate-800"
                    >
                      New Password <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        id="wp-new-pw"
                        type={showNewPw ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => {
                          const val = e.target.value;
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
                        }}
                        placeholder="More than 8 chars (letters & numbers)"
                        autoComplete="new-password"
                        className={getInputClasses(
                          Boolean(passwordErrors.next),
                          true
                        )}
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPw((p) => !p)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 cursor-pointer"
                      >
                        {showNewPw ? 'Hide' : 'Show'}
                      </button>
                    </div>
                    {passwordErrors.next ? (
                      <p
                        role="alert"
                        className="mt-1.5 text-xs font-medium text-red-600"
                      >
                        {passwordErrors.next}
                      </p>
                    ) : null}
                  </div>

                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs">
                    <li
                      className={`flex items-center gap-1.5 ${
                        passwordReqs.hasLetter
                          ? 'text-emerald-700 font-medium'
                          : 'text-slate-500'
                      }`}
                    >
                      <span>{passwordReqs.hasLetter ? '✓' : '○'}</span>
                      <span>Contains at least one letter</span>
                    </li>
                    <li
                      className={`flex items-center gap-1.5 ${
                        passwordReqs.hasNumber
                          ? 'text-emerald-700 font-medium'
                          : 'text-slate-500'
                      }`}
                    >
                      <span>{passwordReqs.hasNumber ? '✓' : '○'}</span>
                      <span>Contains at least one number</span>
                    </li>
                  </ul>

                  <div>
                    <label
                      htmlFor="wp-confirm-pw"
                      className="mb-1.5 block text-sm font-medium text-slate-800"
                    >
                      Confirm New Password{' '}
                      <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        id="wp-confirm-pw"
                        type={showConfirmPw ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => {
                          const val = e.target.value;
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
                        placeholder="Re-enter new password"
                        autoComplete="new-password"
                        className={getInputClasses(
                          Boolean(passwordErrors.confirm),
                          true
                        )}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPw((p) => !p)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 cursor-pointer"
                      >
                        {showConfirmPw ? 'Hide' : 'Show'}
                      </button>
                    </div>
                    {passwordErrors.confirm ? (
                      <p
                        role="alert"
                        className="mt-1.5 text-xs font-medium text-red-600"
                      >
                        {passwordErrors.confirm}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex items-center justify-end pt-2">
                    <button
                      type="submit"
                      className="w-full sm:w-auto rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 active:scale-[0.99] transition-all cursor-pointer"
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

      {showPublicPreview && (
        <WorkerProfileModal
          worker={previewWorkerProfile}
          bookings={bookings}
          reviews={reviews}
          isPreview
          onClose={() => setShowPublicPreview(false)}
        />
      )}
    </div>
  );
}
