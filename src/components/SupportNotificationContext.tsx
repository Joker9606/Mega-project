import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { SupportTicketRecord } from '../utils/networkStore';
import {
  TICKET_STATUS_META,
  TICKET_TYPE_META,
  formatSupportTimestamp,
} from '../utils/support';
import {
  buildUserSupportNotifications,
  loadShownToastIds,
  saveShownToastIds,
  type SupportNotificationItem,
} from '../utils/supportNotifications';

type BrowserNotifPermission = NotificationPermission | 'unsupported';

interface SupportNotificationContextValue {
  notifications: SupportNotificationItem[];
  unreadCount: number;
  unreadTicketIds: Set<string>;
  markTicketRead: (ticketId: string) => void;
  markAllRead: () => void;
  openTicketNotification: (ticketId: string) => void;
  browserNotifPermission: BrowserNotifPermission;
  requestBrowserNotifPermission: () => Promise<void>;
}

const SupportNotificationContext =
  createContext<SupportNotificationContextValue | null>(null);

export function useSupportNotifications(): SupportNotificationContextValue | null {
  return useContext(SupportNotificationContext);
}

interface SupportNotificationProviderProps {
  user: { id: string; identifier: string } | null;
  tickets: SupportTicketRecord[];
  localReadMap: Record<string, string>;
  onMarkTicketRead: (ticketId: string) => void;
  onMarkAllRead: () => void;
  onOpenTicket: (ticketId: string) => void;
  children: ReactNode;
}

function getBrowserNotifPermission(): BrowserNotifPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return window.Notification.permission;
}

export function SupportNotificationProvider({
  user,
  tickets,
  localReadMap,
  onMarkTicketRead,
  onMarkAllRead,
  onOpenTicket,
  children,
}: SupportNotificationProviderProps) {
  const [activeToasts, setActiveToasts] = useState<SupportNotificationItem[]>(
    []
  );
  const [browserNotifPermission, setBrowserNotifPermission] =
    useState<BrowserNotifPermission>(() => getBrowserNotifPermission());

  const shownIdsRef = useRef<Set<string>>(new Set());
  const activeUserIdRef = useRef<string | null>(null);

  const notifications = useMemo(() => {
    if (!user) return [];
    return buildUserSupportNotifications(tickets, user, localReadMap);
  }, [localReadMap, tickets, user]);

  const unreadNotifications = useMemo(
    () => notifications.filter((item) => !item.isRead),
    [notifications]
  );

  const unreadTicketIds = useMemo(
    () => new Set(unreadNotifications.map((item) => item.ticketId)),
    [unreadNotifications]
  );

  const dismissToast = useCallback((notificationId: string) => {
    setActiveToasts((prev) =>
      prev.filter((item) => item.id !== notificationId)
    );
  }, []);

  const markTicketRead = useCallback(
    (ticketId: string) => {
      onMarkTicketRead(ticketId);
      setActiveToasts((prev) =>
        prev.filter((item) => item.ticketId !== ticketId)
      );
    },
    [onMarkTicketRead]
  );

  const markAllRead = useCallback(() => {
    onMarkAllRead();
    setActiveToasts([]);
  }, [onMarkAllRead]);

  const openTicketNotification = useCallback(
    (ticketId: string) => {
      markTicketRead(ticketId);
      onOpenTicket(ticketId);
    },
    [markTicketRead, onOpenTicket]
  );

  const requestBrowserNotifPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setBrowserNotifPermission('unsupported');
      return;
    }
    try {
      const result = await window.Notification.requestPermission();
      setBrowserNotifPermission(result);
    } catch {
      setBrowserNotifPermission(getBrowserNotifPermission());
    }
  }, []);

  // Reset toast tracking whenever the signed-in user changes
  useEffect(() => {
    const nextUserId = user?.id ?? null;
    if (activeUserIdRef.current !== nextUserId) {
      activeUserIdRef.current = nextUserId;
      shownIdsRef.current = nextUserId
        ? loadShownToastIds(nextUserId)
        : new Set();
      setActiveToasts([]);
    }
  }, [user?.id]);

  // Detect newly arrived unread admin replies / status updates and trigger toast + optional browser alert
  useEffect(() => {
    if (!user) return;
    const freshUnread = unreadNotifications.filter(
      (item) => !shownIdsRef.current.has(item.id)
    );
    if (freshUnread.length === 0) return;

    for (const item of freshUnread) {
      shownIdsRef.current.add(item.id);
    }
    saveShownToastIds(user.id, shownIdsRef.current);

    // Show up to 2 most recent notifications in the live toast stack
    const toDisplay = freshUnread.slice(0, 2);
    setActiveToasts((prev) => {
      const existingIds = new Set(prev.map((t) => t.id));
      const merged = [
        ...toDisplay.filter((t) => !existingIds.has(t.id)),
        ...prev,
      ];
      return merged.slice(0, 3);
    });

    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      window.Notification.permission === 'granted'
    ) {
      const topItem = freshUnread[0];
      try {
        const desktopNotif = new window.Notification(
          `${topItem.title} (${topItem.ticketId})`,
          {
            body: `${topItem.ticketSubject} — ${topItem.message}`,
            tag: topItem.ticketId,
          }
        );
        desktopNotif.onclick = () => {
          window.focus();
          openTicketNotification(topItem.ticketId);
          desktopNotif.close();
        };
      } catch {
        // Ignore browser notification errors (e.g., restricted environments)
      }
    }
  }, [openTicketNotification, unreadNotifications, user]);

  // Auto-dismiss live toast cards after 12 seconds (items stay in the Bell dropdown)
  useEffect(() => {
    if (activeToasts.length === 0) return;
    const timers = activeToasts.map((toast) =>
      window.setTimeout(() => {
        dismissToast(toast.id);
      }, 12_000)
    );
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [activeToasts, dismissToast]);

  const value = useMemo<SupportNotificationContextValue>(
    () => ({
      notifications,
      unreadCount: unreadNotifications.length,
      unreadTicketIds,
      markTicketRead,
      markAllRead,
      openTicketNotification,
      browserNotifPermission,
      requestBrowserNotifPermission,
    }),
    [
      browserNotifPermission,
      markAllRead,
      markTicketRead,
      notifications,
      openTicketNotification,
      requestBrowserNotifPermission,
      unreadNotifications.length,
      unreadTicketIds,
    ]
  );

  return (
    <SupportNotificationContext.Provider value={value}>
      {children}
      {user && activeToasts.length > 0 ? (
        <div
          aria-live="polite"
          aria-label="Support Reply Notifications"
          className="fixed top-4 right-4 left-4 sm:left-auto sm:w-96 z-[60] flex flex-col gap-2.5 pointer-events-none"
        >
          {activeToasts.map((toast) => {
            const typeMeta = TICKET_TYPE_META[toast.ticketType];
            return (
              <div
                key={toast.id}
                role="status"
                className="pointer-events-auto rounded-2xl border border-blue-200 bg-white/95 backdrop-blur-md p-3.5 shadow-2xl shadow-slate-900/15 ring-1 ring-blue-600/10 space-y-2"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white">
                      <svg
                        aria-hidden="true"
                        className="h-3.5 w-3.5"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                      </svg>
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {toast.title}
                      </p>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span
                          className={`inline-flex rounded-full border px-1.5 py-0 text-[10px] font-semibold ${typeMeta.badgeClass}`}
                        >
                          {typeMeta.shortLabel}
                        </span>
                        <span className="font-mono text-[10px] text-slate-500">
                          {toast.ticketId}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => dismissToast(toast.id)}
                    aria-label="Dismiss notification"
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2">
                  <p className="text-[11px] font-semibold text-slate-800 truncate">
                    {toast.ticketSubject}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">
                    {toast.message}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400">
                    {formatSupportTimestamp(toast.createdAt)}
                  </span>
                  <button
                    type="button"
                    onClick={() => openTicketNotification(toast.ticketId)}
                    className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
                  >
                    View Reply →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </SupportNotificationContext.Provider>
  );
}

interface SupportNotificationBellProps {
  variant?: 'light' | 'dark';
}

export function SupportNotificationBell({
  variant = 'light',
}: SupportNotificationBellProps) {
  const ctx = useSupportNotifications();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isDark = variant === 'dark';

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  if (!ctx) return null;

  const {
    notifications,
    unreadCount,
    markAllRead,
    openTicketNotification,
    browserNotifPermission,
    requestBrowserNotifPermission,
  } = ctx;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={
          unreadCount > 0
            ? `Notifications (${unreadCount} unread)`
            : 'Notifications'
        }
        title={
          unreadCount > 0
            ? `${unreadCount} unread support notification${unreadCount === 1 ? '' : 's'}`
            : 'Support notifications'
        }
        className={
          isDark
            ? 'relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white/90 hover:bg-white/20 hover:text-white transition-colors cursor-pointer'
            : 'relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-2xs hover:border-blue-200 hover:bg-blue-50/60 hover:text-blue-700 transition-colors cursor-pointer'
        }
      >
        <svg
          aria-hidden="true"
          className="h-4 w-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>

        {unreadCount > 0 ? (
          <span className="absolute -top-1 -right-1 inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-white/90">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="region"
          aria-label="Notifications panel"
          className="absolute right-0 top-[calc(100%+8px)] z-50 w-[min(23rem,calc(100vw-1.5rem))] rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-4 py-3">
            <div className="flex items-center gap-2">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Notifications
              </h3>
              {unreadCount > 0 ? (
                <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                  {unreadCount} new
                </span>
              ) : null}
            </div>
            {unreadCount > 0 ? (
              <button
                type="button"
                onClick={markAllRead}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
              >
                Mark all read
              </button>
            ) : null}
          </div>

          {browserNotifPermission === 'default' ? (
            <div className="flex items-center justify-between gap-2 border-b border-blue-100 bg-blue-50/70 px-4 py-2 text-[11px] text-blue-900">
              <span>Get browser alerts when admin replies</span>
              <button
                type="button"
                onClick={() => void requestBrowserNotifPermission()}
                className="shrink-0 rounded-lg bg-blue-600 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-blue-700 cursor-pointer"
              >
                Enable
              </button>
            </div>
          ) : null}

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {notifications.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <p className="text-xs font-semibold text-slate-700">
                  No notifications yet
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  You&apos;ll be notified here as soon as an admin replies to
                  your complaint or support ticket.
                </p>
              </div>
            ) : (
              notifications.slice(0, 15).map((item) => {
                const typeMeta = TICKET_TYPE_META[item.ticketType];
                const statusMeta = TICKET_STATUS_META[item.ticketStatus];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      openTicketNotification(item.ticketId);
                    }}
                    className={`w-full px-4 py-3 text-left transition-colors hover:bg-slate-50 cursor-pointer ${
                      !item.isRead ? 'bg-blue-50/45' : 'bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        {!item.isRead ? (
                          <span
                            aria-label="Unread"
                            className="h-2 w-2 shrink-0 rounded-full bg-blue-600"
                          />
                        ) : null}
                        <span
                          className={`inline-flex rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${typeMeta.badgeClass}`}
                        >
                          {typeMeta.shortLabel}
                        </span>
                        <span className="font-mono text-[10px] text-slate-500">
                          {item.ticketId}
                        </span>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${statusMeta.badgeClass}`}
                      >
                        {item.ticketStatus}
                      </span>
                    </div>

                    <p className="mt-1.5 text-xs font-bold text-slate-900">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-[11px] font-medium text-slate-700 truncate">
                      {item.ticketSubject}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">
                      {item.message}
                    </p>
                    <p className="mt-1 text-[10px] text-slate-400">
                      {formatSupportTimestamp(item.createdAt)}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
