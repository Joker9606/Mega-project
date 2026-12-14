import { useEffect, useId, useRef, useState } from 'react';
import { BrandLogo } from './BrandLogo';
import { SupportNotificationBell } from './SupportNotificationContext';

export interface AppHeaderNavItem {
  id: string;
  label: string;
  shortLabel?: string;
  badgeCount?: number;
  badgeTone?: 'blue' | 'amber' | 'emerald' | 'subtle';
  badgeTitle?: string;
  onClick: () => void;
}

export interface AppHeaderProfile {
  displayName: string;
  roleLabel: string;
  onClick?: () => void;
}

interface AppHeaderProps {
  variant?: 'light' | 'dark';
  onBrandClick?: () => void;
  navItems?: AppHeaderNavItem[];
  profile?: AppHeaderProfile;
  backLabel?: string;
  onBack?: () => void;
  onLogout?: () => void;
  logoutVariant?: 'outline' | 'solid' | 'translucent';
}

const BADGE_TONE_CLASSES: Record<
  NonNullable<AppHeaderNavItem['badgeTone']>,
  string
> = {
  blue: 'bg-blue-600 text-white',
  amber: 'bg-amber-500 text-white',
  emerald: 'bg-emerald-500 text-white',
  subtle: 'bg-white/15 text-white',
};

export function AppHeader({
  variant = 'light',
  onBrandClick,
  navItems = [],
  profile,
  backLabel = 'Back to Services',
  onBack,
  onLogout,
  logoutVariant = 'outline',
}: AppHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);
  const drawerId = useId();
  const isDark = variant === 'dark';

  const totalBadgeAlert = navItems.reduce(
    (sum, item) => sum + (item.badgeTone && item.badgeTone !== 'subtle' ? (item.badgeCount ?? 0) : 0),
    0
  );

  useEffect(() => {
    if (!menuOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        headerRef.current &&
        !headerRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const wrapperClass = isDark
    ? 'relative z-40'
    : 'sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md';

  const containerClass = isDark
    ? 'mx-auto max-w-6xl xl:max-w-7xl px-3.5 xs:px-4 sm:px-6 lg:px-8 pt-3.5 sm:pt-4 pb-2 flex items-center justify-between gap-3'
    : 'mx-auto max-w-6xl xl:max-w-7xl px-3.5 xs:px-4 sm:px-6 lg:px-8 py-2.5 sm:py-3.5 flex items-center justify-between gap-3';

  const hasDrawerItems =
    navItems.length > 0 ||
    Boolean(profile) ||
    Boolean(onBack) ||
    Boolean(onLogout);

  const renderBadge = (item: AppHeaderNavItem) => {
    if (!item.badgeCount || item.badgeCount <= 0) return null;
    const tone = item.badgeTone ?? 'blue';
    const className =
      !isDark && tone === 'subtle'
        ? 'bg-slate-100 text-slate-700'
        : BADGE_TONE_CLASSES[tone];
    return (
      <span
        title={item.badgeTitle}
        className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold ${className}`}
      >
        {item.badgeCount}
      </span>
    );
  };

  const desktopLogoutClass =
    logoutVariant === 'translucent'
      ? 'rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 px-3 py-1.5 text-white font-semibold backdrop-blur-xs transition-all cursor-pointer'
      : logoutVariant === 'solid'
        ? 'rounded-full bg-slate-900 px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer'
        : 'rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs sm:text-sm font-medium text-slate-600 hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer';

  const useWideBreakpoint = navItems.length + (onBack ? 1 : 0) >= 5;
  const desktopNavVisibility = useWideBreakpoint ? 'hidden xl:flex' : 'hidden lg:flex';
  const compactNavVisibility = useWideBreakpoint ? 'xl:hidden' : 'lg:hidden';

  return (
    <header ref={headerRef} className={wrapperClass}>
      <div className={containerClass}>
        <div className="min-w-0 flex-1">
          <BrandLogo variant={variant} onClick={onBrandClick} />
        </div>

        {/* Desktop Inline Navigation */}
        <nav
          aria-label="Primary Navigation"
          className={`${desktopNavVisibility} items-center gap-3 text-sm font-medium shrink-0`}
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={
                isDark
                  ? 'inline-flex items-center gap-1.5 whitespace-nowrap text-white/90 hover:text-white transition-colors cursor-pointer'
                  : 'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs sm:text-sm font-medium text-slate-700 hover:border-blue-200 hover:bg-blue-50/60 hover:text-blue-700 transition-colors cursor-pointer'
              }
            >
              <span>{item.label}</span>
              {renderBadge(item)}
            </button>
          ))}

          <SupportNotificationBell variant={variant} />

          {profile ? (
            profile.onClick ? (
              <button
                type="button"
                onClick={profile.onClick}
                aria-label="Open User Profile"
                className={
                  isDark
                    ? 'inline-flex items-center gap-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 px-3 py-1 text-xs text-white/95 transition-all cursor-pointer'
                    : 'inline-flex items-center gap-2 rounded-full bg-slate-100 border border-slate-200/80 px-3 py-1 text-xs text-slate-700 hover:border-blue-300 hover:bg-blue-50/70 hover:text-blue-700 transition-colors cursor-pointer'
                }
              >
                <svg
                  aria-hidden="true"
                  className={`h-3.5 w-3.5 shrink-0 ${
                    isDark ? 'text-white/85' : 'text-slate-500'
                  }`}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                <span className="max-w-[130px] truncate font-medium">
                  {profile.displayName}
                </span>
                <span
                  className={
                    isDark
                      ? 'rounded-full bg-white/20 px-2 py-0.5 text-[10px] uppercase tracking-wider'
                      : 'rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-600'
                  }
                >
                  {profile.roleLabel}
                </span>
              </button>
            ) : (
              <div
                className={
                  isDark
                    ? 'inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-xs text-white/95'
                    : 'inline-flex items-center gap-2 rounded-full bg-slate-100 border border-slate-200/80 px-3 py-1 text-xs text-slate-700'
                }
              >
                <span className="max-w-[130px] truncate font-medium">
                  {profile.displayName}
                </span>
                <span
                  className={
                    isDark
                      ? 'rounded-full bg-white/20 px-2 py-0.5 text-[10px] uppercase tracking-wider'
                      : 'rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-600'
                  }
                >
                  {profile.roleLabel}
                </span>
              </div>
            )
          ) : null}

          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs sm:text-sm font-medium text-slate-700 shadow-2xs hover:border-blue-200 hover:bg-blue-50/70 hover:text-blue-700 transition-all cursor-pointer"
            >
              <span aria-hidden="true">←</span>
              <span>{backLabel}</span>
            </button>
          ) : null}

          {onLogout ? (
            <button
              type="button"
              onClick={onLogout}
              className={desktopLogoutClass}
            >
              Logout
            </button>
          ) : null}
        </nav>

        {/* Mobile & Tablet Compact Controls */}
        <div className={`flex ${compactNavVisibility} items-center gap-2 shrink-0`}>
          <SupportNotificationBell variant={variant} />
          {onBack ? (
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onBack();
              }}
              className={
                isDark
                  ? 'inline-flex items-center gap-1 rounded-full bg-white/15 border border-white/20 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/25 transition-colors cursor-pointer'
                  : 'inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 xs:px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:border-blue-200 hover:text-blue-700 transition-colors cursor-pointer'
              }
            >
              <span aria-hidden="true">←</span>
              <span className="hidden xs:inline">Back</span>
            </button>
          ) : null}

          {hasDrawerItems ? (
            <button
              type="button"
              aria-expanded={menuOpen}
              aria-controls={drawerId}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              onClick={() => setMenuOpen((prev) => !prev)}
              className={
                isDark
                  ? 'relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer'
                  : 'relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-2xs hover:border-blue-200 hover:bg-blue-50/60 hover:text-blue-700 transition-colors cursor-pointer'
              }
            >
              {menuOpen ? (
                <svg
                  aria-hidden="true"
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              ) : (
                <svg
                  aria-hidden="true"
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="4" y1="7" x2="20" y2="7" />
                  <line x1="4" y1="12" x2="20" y2="12" />
                  <line x1="4" y1="17" x2="20" y2="17" />
                </svg>
              )}
              {!menuOpen && totalBadgeAlert > 0 ? (
                <span
                  aria-hidden="true"
                  className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-blue-500 ring-2 ring-white"
                />
              ) : null}
            </button>
          ) : null}
        </div>
      </div>

      {/* Mobile & Tablet Navigation Drawer */}
      {menuOpen && hasDrawerItems ? (
        <div
          id={drawerId}
          className={
            isDark
              ? `${compactNavVisibility} absolute left-0 right-0 top-full z-50 mx-3 sm:mx-6 mt-2 rounded-2xl border border-white/15 bg-[#1b1a17]/95 backdrop-blur-md p-4 shadow-2xl space-y-3`
              : `${compactNavVisibility} absolute left-0 right-0 top-full z-50 border-b border-slate-200 bg-white px-4 sm:px-6 py-4 shadow-xl space-y-3`
          }
        >
          {profile ? (
            profile.onClick ? (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  profile.onClick?.();
                }}
                className={
                  isDark
                    ? 'w-full flex items-center justify-between gap-3 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-left text-white hover:bg-white/15 transition-colors cursor-pointer'
                    : 'w-full flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 text-left text-slate-900 hover:border-blue-200 hover:bg-blue-50/50 transition-colors cursor-pointer'
                }
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">
                    {profile.displayName}
                  </div>
                  <div
                    className={`text-xs ${
                      isDark ? 'text-white/70' : 'text-slate-500'
                    }`}
                  >
                    View &amp; manage profile
                  </div>
                </div>
                <span
                  className={
                    isDark
                      ? 'shrink-0 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-white'
                      : 'shrink-0 rounded-full bg-white border border-slate-200 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600'
                  }
                >
                  {profile.roleLabel}
                </span>
              </button>
            ) : (
              <div
                className={
                  isDark
                    ? 'flex items-center justify-between gap-3 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-white'
                    : 'flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 text-slate-900'
                }
              >
                <span className="text-sm font-semibold truncate">
                  {profile.displayName}
                </span>
                <span
                  className={
                    isDark
                      ? 'shrink-0 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-white'
                      : 'shrink-0 rounded-full bg-white border border-slate-200 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600'
                  }
                >
                  {profile.roleLabel}
                </span>
              </div>
            )
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  item.onClick();
                }}
                className={
                  isDark
                    ? 'w-full min-h-[44px] flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm font-medium text-white/95 hover:bg-white/15 transition-colors cursor-pointer'
                    : 'w-full min-h-[44px] flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 hover:border-blue-200 hover:bg-blue-50/60 hover:text-blue-700 transition-colors cursor-pointer'
                }
              >
                <span>{item.label}</span>
                {renderBadge(item)}
              </button>
            ))}

            {onBack ? (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onBack();
                }}
                className={
                  isDark
                    ? 'w-full min-h-[44px] flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm font-medium text-white/95 hover:bg-white/15 transition-colors cursor-pointer'
                    : 'w-full min-h-[44px] flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 hover:border-blue-200 hover:bg-blue-50/60 hover:text-blue-700 transition-colors cursor-pointer'
                }
              >
                <span aria-hidden="true">←</span>
                <span>{backLabel}</span>
              </button>
            ) : null}
          </div>

          {onLogout ? (
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onLogout();
              }}
              className={
                isDark
                  ? 'w-full min-h-[44px] rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 px-4 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer'
                  : 'w-full min-h-[44px] rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100 px-4 py-2.5 text-sm font-semibold text-rose-700 transition-colors cursor-pointer'
              }
            >
              Logout
            </button>
          ) : null}
        </div>
      ) : null}
    </header>
  );
}
