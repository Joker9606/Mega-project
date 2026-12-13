import { SITE_CONFIG } from '../config/site';

interface BrandLogoProps {
  onClick?: () => void;
  variant?: 'light' | 'dark';
}

export function BrandLogo({ onClick, variant = 'light' }: BrandLogoProps) {
  const isDarkBg = variant === 'dark';
  const textColor = isDarkBg ? 'text-white' : 'text-slate-900';
  const badgeStyle = isDarkBg
    ? 'bg-white text-slate-900 shadow-sm shadow-black/20'
    : 'bg-gradient-to-br from-blue-600 to-blue-700 text-white shadow-sm shadow-blue-600/25';

  const content = (
    <>
      <span
        aria-hidden="true"
        className={`inline-flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105 ${badgeStyle}`}
      >
        <svg
          className="h-4.5 w-4.5 sm:h-5 sm:w-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 10.5 12 3l9 7.5" />
          <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
          <path d="M9.5 21v-6a2.5 2.5 0 0 1 5 0v6" />
        </svg>
      </span>
      <span className="truncate">{SITE_CONFIG.brandName}</span>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`inline-flex max-w-full overflow-hidden items-center gap-2 sm:gap-3 font-display font-bold tracking-tight text-sm xs:text-base sm:text-lg group cursor-pointer text-left min-w-0 ${textColor}`}
      >
        {content}
      </button>
    );
  }

  return (
    <a
      href="#"
      className={`inline-flex max-w-full overflow-hidden items-center gap-2 sm:gap-3 font-display font-bold tracking-tight text-sm xs:text-base sm:text-lg group min-w-0 ${textColor}`}
    >
      {content}
    </a>
  );
}
