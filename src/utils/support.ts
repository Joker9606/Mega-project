import {
  validateEmail,
  validatePhone,
  type AuthenticatedRole,
} from './authValidation';
import type {
  BookingRecord,
  PreferredContactMethod,
  SupportPriority,
  SupportTicketStatus,
  SupportTicketType,
} from './networkStore';

export const CONTACT_SUPPORT_TOPICS = [
  'Booking & Scheduling Help',
  'Account & Profile Assistance',
  'Service Availability in My City',
  'Worker Verification & Safety Info',
  'Technical Issue or Bug',
  'General Question / Feedback',
] as const;

export const COMPLAINT_CATEGORIES = [
  'Service Quality Issue',
  'Worker No-Show or Late Arrival',
  'Booking Cancellation / Reschedule Dispute',
  'Unprofessional Communication',
  'Incomplete Work',
  'Safety or Property Concern',
  'Other Complaint',
] as const;

export const COMPLAINT_RESOLUTIONS = [
  'Follow-up & Clarification',
  'Worker Reassignment Assistance',
  'Formal Quality Review',
  'Service Redo / Rectification',
  'Other Resolution',
] as const;

export const WORKER_REPORT_REASONS: {
  label: string;
  suggestedPriority: SupportPriority;
  description: string;
}[] = [
  {
    label: 'Safety or Misconduct',
    suggestedPriority: 'Critical',
    description: 'Unsafe conduct, boundary violation, or physical safety concern.',
  },
  {
    label: 'Harassment or Abusive Behavior',
    suggestedPriority: 'Critical',
    description: 'Threatening, disrespectful, or harassing language or actions.',
  },
  {
    label: 'Property Damage',
    suggestedPriority: 'Urgent',
    description: 'Damage to home, appliances, or personal belongings during service.',
  },
  {
    label: 'No-Show Without Notice',
    suggestedPriority: 'Urgent',
    description: 'Confirmed worker did not arrive and did not respond.',
  },
  {
    label: 'Fake or Misleading Profile',
    suggestedPriority: 'Urgent',
    description: 'Mismatch in identity, listed skills, or service city.',
  },
  {
    label: 'Unprofessional Behavior',
    suggestedPriority: 'Normal',
    description: 'Rude behavior, refusal to follow agreed scope, or unreliability.',
  },
  {
    label: 'Other Conduct Issue',
    suggestedPriority: 'Normal',
    description: 'Any other policy or conduct violation not listed above.',
  },
];

export const HELP_FAQ_ITEMS: {
  id: string;
  question: string;
  answer: string;
}[] = [
  {
    id: 'faq-real-workers',
    question: 'Why does a city sometimes show "No worker available"?',
    answer:
      'Smart Neighborhood Help Network only displays real registered worker accounts who are active and marked Available in your selected city. No placeholder or demo workers are listed.',
  },
  {
    id: 'faq-cancel-reschedule',
    question: 'When can I cancel or reschedule a booking?',
    answer:
      'Bookings in Requested or Accepted status can be cancelled or rescheduled from My Bookings at least 30 minutes before the scheduled start time. Within 30 minutes, schedule changes are locked.',
  },
  {
    id: 'faq-complaints-vs-reports',
    question: 'Should I use Raise a Complaint or Report a Worker?',
    answer:
      'Use Raise a Complaint for service quality, delays, incomplete work, or booking disputes. Use Report a Worker after completing a service booking with a worker if you experienced unsafe conduct, harassment, property damage, a fake profile, or repeated no-shows.',
  },
  {
    id: 'faq-emergency',
    question: 'What should I do in an immediate safety emergency?',
    answer:
      'This platform is not connected to live emergency dispatch. For any urgent police, medical, or fire emergency anywhere in India, dial 112 immediately.',
  },
  {
    id: 'faq-data-storage',
    question: 'Where are my support tickets and reports stored?',
    answer:
      'Support inquiries, complaints, and worker reports are stored in your local browser session so you can track status updates, add follow-up notes, and mark resolved tickets.',
  },
];

export const TICKET_TYPE_META: Record<
  SupportTicketType,
  {
    label: string;
    shortLabel: string;
    prefix: string;
    badgeClass: string;
  }
> = {
  contact: {
    label: 'Contact Support',
    shortLabel: 'Support Inquiry',
    prefix: 'SUP',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200/80',
  },
  complaint: {
    label: 'Complaint',
    shortLabel: 'Service Complaint',
    prefix: 'CMP',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200/80',
  },
  report_worker: {
    label: 'Worker Report',
    shortLabel: 'Worker Report',
    prefix: 'RPT',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200/80',
  },
};

export const TICKET_STATUS_META: Record<
  SupportTicketStatus,
  {
    badgeClass: string;
    dotClass: string;
  }
> = {
  Open: {
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200/80',
    dotClass: 'bg-blue-500',
  },
  'Under Review': {
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200/80',
    dotClass: 'bg-amber-500',
  },
  Resolved: {
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    dotClass: 'bg-emerald-500',
  },
  Closed: {
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
    dotClass: 'bg-slate-400',
  },
};

export const TICKET_PRIORITY_STYLES: Record<SupportPriority, string> = {
  Normal: 'bg-slate-100 text-slate-700',
  Urgent: 'bg-amber-100 text-amber-800',
  Critical: 'bg-red-100 text-red-700',
};

export interface SupportFormValues {
  type: SupportTicketType;
  category: string;
  priority: SupportPriority;
  subject: string;
  description: string;
  preferredContactMethod: PreferredContactMethod;
  contactEmail: string;
  contactPhone: string;
  bookingId: string;
  desiredResolution: string;
  reportedWorkerId: string;
  incidentDate: string;
  evidenceSummary: string;
  goodFaithConfirmed: boolean;
}

export type SupportFormField =
  | 'category'
  | 'subject'
  | 'description'
  | 'bookingId'
  | 'contactEmail'
  | 'contactPhone'
  | 'reportedWorkerId'
  | 'incidentDate'
  | 'goodFaithConfirmed';

export type SupportFormErrors = Partial<Record<SupportFormField, string>>;

export function generateTicketId(type: SupportTicketType): string {
  const prefix = TICKET_TYPE_META[type].prefix;
  const timePart = Date.now().toString(36).toUpperCase().slice(-5);
  const randPart = Math.random().toString(36).substring(2, 5).toUpperCase();
  return `${prefix}-${timePart}${randPart}`;
}

export function isCompletedConsumerBookingForUser(
  booking: BookingRecord,
  user: {
    id?: string;
    identifier?: string;
    role?: AuthenticatedRole;
  }
): boolean {
  if (user.role && user.role !== 'consumer') return false;
  if (booking.status !== 'Completed') return false;
  if (user.id && booking.workerId === user.id) return false;
  const matchesIdentifier =
    Boolean(user.identifier) && booking.customerIdentifier === user.identifier;
  const matchesCustomerId =
    Boolean(user.id) && booking.customerId === user.id;
  return matchesIdentifier || matchesCustomerId;
}

export function hasCompletedServiceWithWorker(
  bookings: BookingRecord[],
  workerId: string,
  user: {
    id?: string;
    identifier?: string;
    role?: AuthenticatedRole;
  }
): boolean {
  const trimmedWorkerId = workerId.trim();
  if (!trimmedWorkerId) return false;
  return bookings.some(
    (bk) =>
      bk.workerId === trimmedWorkerId &&
      isCompletedConsumerBookingForUser(bk, user)
  );
}

export function validateSupportSubmission(
  values: SupportFormValues,
  todayIso: string,
  options?: {
    userRole?: AuthenticatedRole;
    bookings?: BookingRecord[];
    userId?: string;
    userIdentifier?: string;
  }
): SupportFormErrors {
  const errors: SupportFormErrors = {};

  if (!values.category.trim()) {
    errors.category = 'Please select a category or reason.';
  }

  const subject = values.subject.trim();
  if (!subject) {
    errors.subject = 'Please enter a short summary subject.';
  } else if (subject.length < 5) {
    errors.subject = 'Subject must be at least 5 characters.';
  } else if (subject.length > 120) {
    errors.subject = 'Subject must be 120 characters or fewer.';
  }

  const description = values.description.trim();
  if (!description) {
    errors.description = 'Please describe the issue or request in detail.';
  } else if (description.length < 15) {
    errors.description =
      'Please provide at least 15 characters so we have enough context.';
  } else if (description.length > 1000) {
    errors.description = 'Description must be 1000 characters or fewer.';
  }

  if (values.type === 'contact') {
    if (values.preferredContactMethod === 'Email') {
      const emailErr = validateEmail(values.contactEmail);
      if (emailErr) errors.contactEmail = emailErr;
    } else if (values.contactEmail.trim()) {
      const emailErr = validateEmail(values.contactEmail);
      if (emailErr) errors.contactEmail = emailErr;
    }

    if (values.preferredContactMethod === 'Phone Call') {
      const phoneErr = validatePhone(values.contactPhone);
      if (phoneErr) errors.contactPhone = phoneErr;
    } else if (values.contactPhone.trim()) {
      const phoneErr = validatePhone(values.contactPhone);
      if (phoneErr) errors.contactPhone = phoneErr;
    }
  }

  if (values.type === 'complaint' || values.type === 'report_worker') {
    if (values.incidentDate && values.incidentDate > todayIso) {
      errors.incidentDate = 'Incident date cannot be in the future.';
    }
  }

  if (values.type === 'complaint' && options?.userRole === 'worker') {
    const selectedId = values.bookingId.trim();
    if (!selectedId) {
      errors.bookingId =
        'Workers can only raise a complaint after a job is completed. Select a completed job.';
    } else if (options.bookings) {
      const matched = options.bookings.find((bk) => bk.id === selectedId);
      if (!matched || matched.status !== 'Completed') {
        errors.bookingId =
          'Complaints cannot be raised before the completion of the job.';
      }
    }
  }

  if (values.type === 'report_worker') {
    const workerId = values.reportedWorkerId.trim();
    if (options?.userRole && options.userRole !== 'consumer') {
      errors.reportedWorkerId =
        'Only users who have taken a completed service can report a worker.';
    } else if (!workerId) {
      errors.reportedWorkerId =
        'Please select a worker you have taken a service from.';
    } else if (options?.bookings) {
      const userContext = {
        id: options.userId,
        identifier: options.userIdentifier,
        role: options.userRole,
      };
      const hasTakenService =
        options.userId || options.userIdentifier
          ? hasCompletedServiceWithWorker(options.bookings, workerId, userContext)
          : options.bookings.some(
              (bk) => bk.workerId === workerId && bk.status === 'Completed'
            );

      if (!hasTakenService) {
        errors.reportedWorkerId =
          'You can only report a worker after taking a completed service from them.';
      } else if (values.bookingId.trim()) {
        const matchedBooking = options.bookings.find(
          (bk) => bk.id === values.bookingId.trim()
        );
        if (
          !matchedBooking ||
          matchedBooking.status !== 'Completed' ||
          matchedBooking.workerId !== workerId
        ) {
          errors.bookingId =
            'Only a completed booking with the selected worker can be linked to this report.';
        }
      }
    }
    if (!values.goodFaithConfirmed) {
      errors.goodFaithConfirmed =
        'Please confirm that this report is accurate and submitted in good faith.';
    }
  }

  return errors;
}

export function formatSupportTimestamp(iso: string): string {
  if (!iso) return 'Just now';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
