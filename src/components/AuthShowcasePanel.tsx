import type { AuthMode, UserRole } from '../utils/authValidation';

interface AuthShowcasePanelProps {
  mode: AuthMode;
  role: UserRole;
  variant: 'desktop' | 'mobile';
}

const CONSUMER_HIGHLIGHTS = [
  {
    title: 'Plumbing & Quick Fixes',
    detail: 'Tap leaks, pipe fittings & daily maintenance',
    image: '/images/landing/service-plumbing.jpg',
    alt: 'Local plumber repairing a household pipe',
  },
  {
    title: 'Electrical & Appliances',
    detail: 'Fans, switches, wiring & urgent checks',
    image: '/images/landing/service-electrical.jpg',
    alt: 'Local electrician working safely on wiring',
  },
  {
    title: 'Home Care & Carpentry',
    detail: 'Cleaning, furniture repairs & upkeep',
    image: '/images/landing/service-carpentry.jpg',
    alt: 'Carpenter repairing wooden household fittings',
  },
];

const WORKER_HIGHLIGHTS = [
  {
    title: 'Work in Your Own City',
    detail: 'Get requests from households right in your area',
    image: '/images/landing/doorstep-help.jpg',
    alt: 'Service worker arriving at a neighborhood home',
  },
  {
    title: 'Clear Job Details First',
    detail: 'Review address, schedule & task before accepting',
    image: '/images/landing/service-homecare.jpg',
    alt: 'Household service preparation and tools',
  },
  {
    title: 'Control Your Availability',
    detail: 'Go online or pause bookings whenever you need',
    image: '/images/landing/home-care-interior.jpg',
    alt: 'Well-maintained neighborhood home interior',
  },
];

export function AuthShowcasePanel({
  mode,
  role,
  variant,
}: AuthShowcasePanelProps) {
  const isConsumer = role === 'consumer';
  const highlights = isConsumer ? CONSUMER_HIGHLIGHTS : WORKER_HIGHLIGHTS;

  const badgeText = isConsumer
    ? 'For Neighbors & Households'
    : 'For Local Skilled Workers';

  const headline =
    mode === 'login'
      ? isConsumer
        ? 'Your neighborhood helpers, right where you left off.'
        : 'Pick up today’s neighborhood jobs with ease.'
      : isConsumer
        ? 'Everyday home help, just a street away.'
        : 'Turn your everyday craft into steady local work.';

  const description = isConsumer
    ? 'Whether it is a leaking kitchen tap, a sudden power trip, or weekly home care, connect directly with real workers in your city.'
    : 'Reach nearby families looking for reliable plumbers, electricians, carpenters, cleaners, drivers, and more—without middlemen.';

  if (variant === 'mobile') {
    return (
      <div className="lg:hidden mb-4 flex items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-white/90 p-3 shadow-xs backdrop-blur-xs">
        <div className="h-14 w-16 shrink-0 overflow-hidden rounded-xl border border-slate-200/70 bg-slate-100">
          <img
            src={
              isConsumer
                ? '/images/landing/doorstep-help.jpg'
                : '/images/landing/service-plumbing.jpg'
            }
            alt={
              isConsumer
                ? 'Local helper arriving at a neighborhood doorstep'
                : 'Skilled local technician at work'
            }
            className="h-full w-full object-cover"
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-700">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />
            <span>{badgeText}</span>
          </div>
          <p className="mt-0.5 font-display text-sm font-bold leading-snug text-slate-900">
            {headline}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="hidden lg:flex lg:flex-col lg:justify-between space-y-6">
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-blue-50/90 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-blue-700 shadow-2xs">
          <span className="h-2 w-2 rounded-full bg-blue-600" />
          <span>{badgeText}</span>
        </div>

        <h2 className="mt-4 font-display text-3xl xl:text-[2.15rem] font-extrabold tracking-tight text-slate-900 leading-[1.15]">
          {headline}
        </h2>

        <p className="mt-3 text-sm xl:text-base leading-relaxed text-slate-600">
          {description}
        </p>
      </div>

      {/* Main Relatable Neighborhood Photo Card */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-2 shadow-xl shadow-slate-900/5">
        <div className="relative aspect-[16/9] overflow-hidden rounded-2xl bg-slate-100">
          <img
            src={
              isConsumer
                ? '/images/landing/doorstep-help.jpg'
                : '/images/landing/home-care-interior.jpg'
            }
            alt={
              isConsumer
                ? 'Local service worker arriving at a neighborhood home doorstep'
                : 'Clean neighborhood home cared for by local professionals'
            }
            className="h-full w-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-900/55 via-slate-900/10 to-transparent" />
          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-xs backdrop-blur-xs">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              {isConsumer
                ? 'Real neighborhood workers · Across Indian cities'
                : 'Direct bookings · Zero middleman clutter'}
            </span>
          </div>
        </div>
      </div>

      {/* Everyday Relatable Moments */}
      <div className="grid grid-cols-3 gap-3">
        {highlights.map((item) => (
          <div
            key={item.title}
            className="group rounded-2xl border border-slate-200/80 bg-white/90 p-2.5 shadow-2xs transition-all hover:border-blue-200 hover:shadow-md hover:shadow-blue-600/5"
          >
            <div className="aspect-[16/10] overflow-hidden rounded-xl bg-slate-100">
              <img
                src={item.image}
                alt={item.alt}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            </div>
            <p className="mt-2 text-xs font-semibold text-slate-900 leading-snug">
              {item.title}
            </p>
            <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
              {item.detail}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
