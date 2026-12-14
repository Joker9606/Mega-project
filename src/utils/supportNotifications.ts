import type {
  SupportFollowUpNote,
  SupportTicketRecord,
  SupportTicketStatus,
  SupportTicketType,
} from './networkStore';

export interface SupportNotificationItem {
  id: string;
  ticketId: string;
  ticketType: SupportTicketType;
  ticketSubject: string;
  ticketStatus: SupportTicketStatus;
  kind: 'reply' | 'status';
  title: string;
  message: string;
  authorName: string;
  createdAt: string;
  isRead: boolean;
}

const TICKET_READ_MAP_KEY = 'snhn_ticket_read_map_v1';
const SHOWN_TOAST_IDS_KEY_PREFIX = 'snhn_shown_support_toast_ids_v1_';

function parseIsoMs(iso?: string | null): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

function getLatestIso(a?: string | null, b?: string | null): string | null {
  if (!a && !b) return null;
  if (!a) return b ?? null;
  if (!b) return a;
  return parseIsoMs(a) >= parseIsoMs(b) ? a : b;
}

export function loadTicketReadMap(userId: string): Record<string, string> {
  if (typeof window === 'undefined' || !userId) return {};
  try {
    const raw = window.localStorage.getItem(TICKET_READ_MAP_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Record<string, string>>;
    const userMap = parsed[userId];
    return userMap && typeof userMap === 'object' ? userMap : {};
  } catch {
    return {};
  }
}

export function saveTicketReadEntries(
  userId: string,
  entries: Record<string, string>
): Record<string, string> {
  if (typeof window === 'undefined' || !userId) return entries;
  try {
    const raw = window.localStorage.getItem(TICKET_READ_MAP_KEY);
    const parsed = raw
      ? (JSON.parse(raw) as Record<string, Record<string, string>>)
      : {};
    const existing = parsed[userId] ?? {};
    const merged: Record<string, string> = { ...existing };
    for (const [ticketId, iso] of Object.entries(entries)) {
      const latest = getLatestIso(merged[ticketId], iso);
      if (latest) merged[ticketId] = latest;
    }
    parsed[userId] = merged;
    window.localStorage.setItem(TICKET_READ_MAP_KEY, JSON.stringify(parsed));
    return merged;
  } catch {
    return entries;
  }
}

export function loadShownToastIds(userId: string): Set<string> {
  if (typeof window === 'undefined' || !userId) return new Set();
  try {
    const raw = window.sessionStorage.getItem(
      `${SHOWN_TOAST_IDS_KEY_PREFIX}${userId}`
    );
    if (!raw) return new Set();
    const list = JSON.parse(raw) as string[];
    return Array.isArray(list) ? new Set(list) : new Set();
  } catch {
    return new Set();
  }
}

export function saveShownToastIds(userId: string, ids: Set<string>): void {
  if (typeof window === 'undefined' || !userId) return;
  try {
    const trimmed = Array.from(ids).slice(-100);
    window.sessionStorage.setItem(
      `${SHOWN_TOAST_IDS_KEY_PREFIX}${userId}`,
      JSON.stringify(trimmed)
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function isUserTicketOwner(
  ticket: SupportTicketRecord,
  user: { id: string; identifier: string }
): boolean {
  return (
    ticket.userId === user.id ||
    Boolean(user.identifier && ticket.userIdentifier === user.identifier)
  );
}

export function getTicketEffectiveReadAt(
  ticket: SupportTicketRecord,
  localReadMap: Record<string, string>
): string | null {
  return getLatestIso(ticket.userLastReadAt, localReadMap[ticket.id]);
}

function getReplyNotificationTitle(type: SupportTicketType): string {
  switch (type) {
    case 'complaint':
      return 'Admin replied to your complaint';
    case 'report_worker':
      return 'Admin replied to your worker report';
    case 'contact':
    default:
      return 'Support replied to your inquiry';
  }
}

function getStatusNotificationTitle(
  type: SupportTicketType,
  status: SupportTicketStatus
): string {
  switch (type) {
    case 'complaint':
      return `Complaint marked ${status}`;
    case 'report_worker':
      return `Worker report marked ${status}`;
    case 'contact':
    default:
      return `Support inquiry marked ${status}`;
  }
}

export function getLatestAdminReplyForTicket(
  ticket: SupportTicketRecord
): SupportFollowUpNote | null {
  const adminNotes = (ticket.followUpNotes ?? []).filter(
    (note) => note.authorRole === 'admin'
  );
  if (adminNotes.length === 0) return null;
  return adminNotes.reduce((latest, current) =>
    parseIsoMs(current.createdAt) >= parseIsoMs(latest.createdAt)
      ? current
      : latest
  );
}

export function buildUserSupportNotifications(
  tickets: SupportTicketRecord[],
  user: { id: string; identifier: string },
  localReadMap: Record<string, string>
): SupportNotificationItem[] {
  const items: SupportNotificationItem[] = [];

  for (const ticket of tickets) {
    if (!isUserTicketOwner(ticket, user)) continue;
    const readAtIso = getTicketEffectiveReadAt(ticket, localReadMap);
    const readAtMs = parseIsoMs(readAtIso);

    const adminNotes = (ticket.followUpNotes ?? []).filter(
      (note) => note.authorRole === 'admin'
    );
    for (const note of adminNotes) {
      const createdMs = parseIsoMs(note.createdAt);
      const isRead = readAtMs > 0 && createdMs <= readAtMs;
      items.push({
        id: `reply:${ticket.id}:${note.id}`,
        ticketId: ticket.id,
        ticketType: ticket.type,
        ticketSubject: ticket.subject,
        ticketStatus: ticket.status,
        kind: 'reply',
        title: getReplyNotificationTitle(ticket.type),
        message: note.message,
        authorName: note.authorName || 'Platform Support',
        createdAt: note.createdAt,
        isRead,
      });
    }

    if (ticket.adminStatusUpdatedAt) {
      const statusMs = parseIsoMs(ticket.adminStatusUpdatedAt);
      const isRead = readAtMs > 0 && statusMs <= readAtMs;
      items.push({
        id: `status:${ticket.id}:${ticket.adminStatusUpdatedAt}`,
        ticketId: ticket.id,
        ticketType: ticket.type,
        ticketSubject: ticket.subject,
        ticketStatus: ticket.status,
        kind: 'status',
        title: getStatusNotificationTitle(ticket.type, ticket.status),
        message: ticket.resolutionNote?.trim()
          ? ticket.resolutionNote.trim()
          : `Ticket status updated to ${ticket.status}.`,
        authorName: 'Platform Support',
        createdAt: ticket.adminStatusUpdatedAt,
        isRead,
      });
    }
  }

  return items.sort(
    (a, b) => parseIsoMs(b.createdAt) - parseIsoMs(a.createdAt)
  );
}

export function getLatestAdminTimestampForTicket(
  ticket: SupportTicketRecord
): string | null {
  let latest: string | null = ticket.adminStatusUpdatedAt ?? null;
  for (const note of ticket.followUpNotes ?? []) {
    if (note.authorRole === 'admin') {
      latest = getLatestIso(latest, note.createdAt);
    }
  }
  return latest;
}
