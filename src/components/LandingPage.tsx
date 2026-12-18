import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import homeRepairToolsImg from '../assets/landing/home-repair-tools.jpg';
import householdHelpImg from '../assets/landing/household-help.jpg';
import neighborhoodHousesImg from '../assets/landing/neighborhood-houses.jpg';
import { SITE_CONFIG } from '../config/site';
import type { AuthMode, UserRole } from '../utils/authValidation';
import { BrandLogo } from './BrandLogo';

export type LandingInfoDialogKind = 'about' | 'privacy' | 'terms' | 'faq';

interface LandingPageProps {
  isRoleSelectOpen: boolean;
  onOpenRoleSelect: () => void;
  onCloseRoleSelect: () => void;
  onOpenAuth: (mode: AuthMode, role: UserRole) => void;
  onOpenInfoDialog: (dialog: LandingInfoDialogKind) => void;
}

interface ServiceVisualCard {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  alt: string;
}

const SERVICE_VISUAL_CARDS: ServiceVisualCard[] = [
  {
    id: 'electrical',
    title: 'Electrical & Repairs',
    subtitle: 'Switches, wiring, fans, lighting & everyday fixes.',
    image: '/images/landing/service-electrical.jpg',
    alt: 'Electrical switchboard and repair tools illustration',
  },
  {
    id: 'plumbing',
    title: 'Plumbing & Fittings',
    subtitle: 'Taps, pipelines, leak checks & bathroom maintenance.',
    image: '/images/landing/service-plumbing.jpg',
    alt: 'Plumbing pipes, valve, and wrench illustration',
  },
  {
    id: 'carpentry',
    title: 'Carpentry & Painting',
    subtitle: 'Woodwork, shelves, doors & fresh interior walls.',
    image: '/images/landing/service-carpentry.jpg',
    alt: 'Paint roller, wooden cabinet, and carpentry plane illustration',
  },
  {
    id: 'homecare',
    title: 'Home Care & Daily Help',
    subtitle: 'Cooking, housekeeping, tailoring & household support.',
    image: '/images/landing/service-homecare.jpg',
    alt: 'Home cooking pot, indoor plant, broom, and sewing spool illustration',
  },
];

const HERO_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function LandingPage({
  isRoleSelectOpen,
  onOpenRoleSelect,
  onCloseRoleSelect,
  onOpenAuth,
  onOpenInfoDialog,
}: LandingPageProps) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-dvh flex flex-col bg-white text-slate-900 overflow-x-clip">
        {/* Soft Light-Theme Ambient Gradient & Dot Backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-0 h-[640px] bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,rgba(37,99,235,0.12),rgba(59,130,246,0.03)_55%,transparent)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-0 h-[520px] opacity-35 [background-image:radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:24px_24px] [mask-image:radial-gradient(ellipse_75%_70%_at_50%_25%,#000_25%,transparent_100%)]"
        />

        {/* Header */}
        <motion.header
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: HERO_EASE }}
          className="sticky top-0 z-30 w-full border-b border-slate-200/70 bg-white/85 backdrop-blur-md"
        >
          <div className="mx-auto max-w-6xl xl:max-w-7xl px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <BrandLogo />
            </div>

            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onOpenAuth('login', 'consumer')}
              className="shrink-0 rounded-full border border-slate-200 bg-white px-4 sm:px-5 py-1.5 text-xs sm:text-sm font-medium text-slate-700 shadow-2xs hover:border-blue-200 hover:bg-blue-50/70 hover:text-blue-700 transition-colors cursor-pointer"
            >
              Login
            </motion.button>
          </div>
        </motion.header>

        {/* Main Content */}
        <main className="relative z-10 flex-1">
          {/* Hero Section */}
          <section className="mx-auto max-w-6xl xl:max-w-7xl px-4 sm:px-6 lg:px-8 pt-10 sm:pt-16 lg:pt-20 pb-14 sm:pb-20">
            <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
              {/* Left Copy Column */}
              <div className="lg:col-span-6 text-center lg:text-left">
                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, ease: HERO_EASE }}
                  className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-blue-50/90 px-3.5 sm:px-4 py-1.5 text-[11px] sm:text-xs font-semibold tracking-wide text-blue-700 shadow-2xs mb-6"
                >
                  <motion.span
                    aria-hidden="true"
                    animate={{ scale: [1, 1.35, 1], opacity: [1, 0.55, 1] }}
                    transition={{
                      duration: 2.2,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                    className="h-2 w-2 shrink-0 rounded-full bg-blue-600"
                  />
                  <span>Everyday Essentials Across All Cities of India</span>
                </motion.div>

                <motion.h1
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.55, delay: 0.08, ease: HERO_EASE }}
                  className="font-display text-3xl xs:text-4xl sm:text-5xl xl:text-[3.5rem] font-extrabold tracking-tight text-slate-900 leading-[1.1]"
                >
                  Expert Help at Your Doorstep,{' '}
                  <span className="bg-gradient-to-r from-blue-600 to-blue-500 bg-clip-text text-transparent">
                    Simplified.
                  </span>
                </motion.h1>

                <motion.p
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.55, delay: 0.16, ease: HERO_EASE }}
                  className="mx-auto lg:mx-0 mt-5 sm:mt-6 max-w-xl text-sm xs:text-base sm:text-lg leading-relaxed text-slate-600"
                >
                  {SITE_CONFIG.brandName} connects you directly with real local
                  workers—Plumber, Electrician, Carpenter, Painter, Cook,
                  Housemaid, Driver, Mason, Mechanic, Tailor, and more—across
                  every city in India.
                </motion.p>

                <motion.div
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.55, delay: 0.24, ease: HERO_EASE }}
                  className="mt-8 sm:mt-9 flex flex-col xs:flex-row items-center justify-center lg:justify-start gap-3.5"
                >
                  <motion.button
                    type="button"
                    whileHover={{ y: -2, scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={onOpenRoleSelect}
                    className="group w-full xs:w-auto inline-flex items-center justify-center gap-2.5 rounded-xl bg-blue-600 px-8 py-3.5 sm:py-4 text-sm sm:text-base font-semibold text-white shadow-lg shadow-blue-600/25 hover:bg-blue-700 hover:shadow-xl hover:shadow-blue-600/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 transition-colors cursor-pointer"
                  >
                    <span>Get Started</span>
                    <svg
                      aria-hidden="true"
                      className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.25"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M5 12h14" />
                      <path d="m12 5 7 7-7 7" />
                    </svg>
                  </motion.button>

                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => onOpenAuth('login', 'consumer')}
                    className="w-full xs:w-auto inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-3.5 sm:py-4 text-sm sm:text-base font-medium text-slate-700 hover:border-blue-200 hover:bg-blue-50/50 hover:text-blue-700 transition-colors cursor-pointer"
                  >
                    Sign In
                  </motion.button>
                </motion.div>
              </div>

              {/* Right Visual Collage Column */}
              <div className="lg:col-span-6 relative">
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ duration: 0.65, delay: 0.14, ease: HERO_EASE }}
                  className="relative mx-auto max-w-xl lg:max-w-none"
                >
                  {/* Soft ambient blue halo */}
                  <div
                    aria-hidden="true"
                    className="absolute -inset-4 rounded-[2rem] bg-gradient-to-tr from-blue-100/70 via-sky-50/40 to-white blur-2xl"
                  />

                  {/* Main Hero Photograph */}
                  <motion.div
                    animate={{ y: [0, -6, 0] }}
                    transition={{
                      duration: 6,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                    className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-2 shadow-2xl shadow-slate-900/10"
                  >
                    <div className="relative overflow-hidden rounded-2xl aspect-[16/10] bg-slate-100">
                      <img
                        src="/images/landing/doorstep-help.jpg"
                        alt="Local service worker arriving at a neighborhood home doorstep"
                        className="h-full w-full object-cover"
                      />
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-900/45 via-slate-900/10 to-transparent" />
                      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 rounded-full bg-white/95 backdrop-blur-xs px-3.5 py-1.5 text-xs font-semibold text-slate-800 shadow-sm">
                          <span className="h-2 w-2 rounded-full bg-blue-600" />
                          Doorstep Neighborhood Help
                        </span>
                      </div>
                    </div>
                  </motion.div>

                  {/* Floating Bottom-Left Home Care Card */}
                  <motion.div
                    initial={{ opacity: 0, x: -16, y: 16 }}
                    animate={{ opacity: 1, x: 0, y: 0 }}
                    transition={{ duration: 0.6, delay: 0.35, ease: HERO_EASE }}
                    className="hidden sm:block absolute -bottom-7 -left-5 w-52 md:w-56"
                  >
                    <motion.div
                      animate={{ y: [0, 5, 0] }}
                      transition={{
                        duration: 5.2,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                      className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xl shadow-slate-900/10"
                    >
                      <div className="overflow-hidden rounded-xl aspect-[16/10] bg-slate-100">
                        <img
                          src="/images/landing/home-care-interior.jpg"
                          alt="Clean and well-maintained modern home interior"
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="px-2 pt-2 pb-1">
                        <p className="text-xs font-semibold text-slate-900">
                          Home Care &amp; Upkeep
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Direct local bookings
                        </p>
                      </div>
                    </motion.div>
                  </motion.div>

                  {/* Floating Top-Right City Coverage Visual Chip */}
                  <motion.div
                    initial={{ opacity: 0, x: 16, y: -12 }}
                    animate={{ opacity: 1, x: 0, y: 0 }}
                    transition={{ duration: 0.6, delay: 0.42, ease: HERO_EASE }}
                    className="hidden sm:block absolute -top-5 -right-4 w-48"
                  >
                    <motion.div
                      animate={{ y: [0, -4, 0] }}
                      transition={{
                        duration: 4.8,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                      className="flex items-center gap-2.5 rounded-2xl border border-slate-200/90 bg-white/95 backdrop-blur-md p-2 pr-3 shadow-lg shadow-slate-900/10"
                    >
                      <img
                        src="/illustrations/landing-full-bg.jpg"
                        alt="City service map network illustration"
                        className="h-11 w-14 shrink-0 rounded-xl object-cover border border-slate-100"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 truncate">
                          City-Wide Network
                        </p>
                        <p className="text-[11px] text-blue-600 font-medium truncate">
                          Across India
                        </p>
                      </div>
                    </motion.div>
                  </motion.div>
                </motion.div>
              </div>
            </div>
          </section>

          {/* Project Services Showcase Strip */}
          <section className="mx-auto max-w-6xl xl:max-w-7xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.5, ease: HERO_EASE }}
              className="text-center max-w-2xl mx-auto mb-10"
            >
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Everyday Services Around Your Neighborhood
              </h2>
              <p className="mt-2.5 text-sm sm:text-base text-slate-600">
                Browse essential home repairs and daily support offered by real
                workers registered in your city.
              </p>
            </motion.div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {SERVICE_VISUAL_CARDS.map((card, index) => (
                <motion.button
                  key={card.id}
                  type="button"
                  initial={{ opacity: 0, y: 22 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{
                    duration: 0.5,
                    delay: index * 0.08,
                    ease: HERO_EASE,
                  }}
                  whileHover={{ y: -6 }}
                  onClick={onOpenRoleSelect}
                  className="group text-left rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs hover:border-blue-200 hover:shadow-xl hover:shadow-blue-600/8 transition-shadow cursor-pointer"
                >
                  <div className="overflow-hidden rounded-xl bg-slate-50 aspect-[16/10] border border-slate-100">
                    <img
                      src={card.image}
                      alt={card.alt}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="px-1.5 pt-3.5 pb-1">
                    <h3 className="font-display text-base font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                      {card.title}
                    </h3>
                    <p className="mt-1 text-xs sm:text-sm leading-relaxed text-slate-600">
                      {card.subtitle}
                    </p>
                  </div>
                </motion.button>
              ))}
            </div>
          </section>

          {/* Two-Role Showcase (Consumers & Workers) */}
          <section className="mx-auto max-w-6xl xl:max-w-7xl px-4 sm:px-6 lg:px-8 pt-6 pb-8">
            <div className="grid gap-6 md:grid-cols-2">
              {/* Consumer Card */}
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.55, ease: HERO_EASE }}
                whileHover={{ y: -4 }}
                className="flex flex-col sm:flex-row items-center gap-5 rounded-3xl border border-slate-200/80 bg-gradient-to-br from-white to-blue-50/40 p-6 shadow-xs hover:border-blue-200 hover:shadow-lg transition-all"
              >
                <img
                  src={householdHelpImg}
                  alt="Everyday household tasks illustration"
                  loading="lazy"
                  className="h-32 w-32 sm:h-36 sm:w-36 shrink-0 rounded-2xl border border-slate-100 bg-white object-cover shadow-2xs"
                />
                <div className="text-center sm:text-left">
                  <span className="inline-block rounded-full bg-blue-100/80 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                    For Consumers
                  </span>
                  <h3 className="mt-2 font-display text-xl font-bold text-slate-900">
                    Need Help at Home?
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                    Discover real registered workers in your city and book
                    services directly on your preferred schedule.
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register', 'consumer')}
                    className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                  >
                    <span>Join as Consumer</span>
                    <span aria-hidden="true">→</span>
                  </button>
                </div>
              </motion.div>

              {/* Worker Card */}
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.55, ease: HERO_EASE }}
                whileHover={{ y: -4 }}
                className="flex flex-col sm:flex-row items-center gap-5 rounded-3xl border border-slate-200/80 bg-gradient-to-br from-white to-slate-50 p-6 shadow-xs hover:border-blue-200 hover:shadow-lg transition-all"
              >
                <img
                  src={homeRepairToolsImg}
                  alt="Service worker tools illustration"
                  loading="lazy"
                  className="h-32 w-32 sm:h-36 sm:w-36 shrink-0 rounded-2xl border border-slate-100 bg-white object-cover shadow-2xs"
                />
                <div className="text-center sm:text-left">
                  <span className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                    For Workers
                  </span>
                  <h3 className="mt-2 font-display text-xl font-bold text-slate-900">
                    Offer Your Services
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                    Set up your worker profile, manage your city availability,
                    and accept bookings on your own schedule.
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register', 'worker')}
                    className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                  >
                    <span>Join as Worker</span>
                    <span aria-hidden="true">→</span>
                  </button>
                </div>
              </motion.div>
            </div>
          </section>

          {/* Neighborhood Watercolor Skyline Strip */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.65, ease: HERO_EASE }}
            className="mx-auto max-w-6xl xl:max-w-7xl px-4 sm:px-6 lg:px-8 pt-4"
          >
            <div className="overflow-hidden rounded-t-3xl border-x border-t border-slate-200/60 bg-white">
              <img
                src={neighborhoodHousesImg}
                alt="Watercolor illustration of a welcoming neighborhood street"
                loading="lazy"
                className="w-full max-h-48 sm:max-h-56 object-cover object-bottom"
              />
            </div>
          </motion.div>
        </main>

        {/* Clean Footer */}
        <footer className="relative z-10 border-t border-slate-200/80 bg-slate-50/70">
          <div className="mx-auto max-w-6xl xl:max-w-7xl px-3.5 xs:px-4 sm:px-6 lg:px-8 py-7 sm:py-10">
            <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-slate-600">
                {SITE_CONFIG.contactEmail ? (
                  <>
                    <span className="font-semibold text-slate-900">
                      Contact Us:
                    </span>
                    <a
                      href={`mailto:${SITE_CONFIG.contactEmail}`}
                      className="inline-flex items-center gap-1.5 hover:text-blue-600 transition-colors"
                    >
                      <span>{SITE_CONFIG.contactEmail}</span>
                    </a>
                  </>
                ) : null}
                {SITE_CONFIG.contactPhone ? (
                  <a
                    href={`tel:${SITE_CONFIG.contactPhone.replace(/\s+/g, '')}`}
                    className="inline-flex items-center gap-1.5 hover:text-blue-600 transition-colors"
                  >
                    <span>{SITE_CONFIG.contactPhone}</span>
                  </a>
                ) : null}
              </div>

              <nav
                aria-label="Footer Navigation"
                className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-slate-600"
              >
                <button
                  type="button"
                  onClick={() => onOpenInfoDialog('about')}
                  className="py-0.5 hover:text-blue-600 transition-colors cursor-pointer"
                >
                  About Us
                </button>
                <button
                  type="button"
                  onClick={() => onOpenInfoDialog('privacy')}
                  className="py-0.5 hover:text-blue-600 transition-colors cursor-pointer"
                >
                  Privacy Policy
                </button>
                <button
                  type="button"
                  onClick={() => onOpenInfoDialog('terms')}
                  className="py-0.5 hover:text-blue-600 transition-colors cursor-pointer"
                >
                  Terms &amp; Conditions
                </button>
                <button
                  type="button"
                  onClick={() => onOpenInfoDialog('faq')}
                  className="py-0.5 hover:text-blue-600 transition-colors cursor-pointer"
                >
                  Help &amp; Support
                </button>
              </nav>
            </div>

            <div className="mt-6 sm:mt-8 border-t border-slate-200/70 pt-5 sm:pt-6 text-center sm:text-left text-xs text-slate-500">
              © {SITE_CONFIG.copyrightYear} {SITE_CONFIG.brandName}. All rights
              reserved.
            </div>
          </div>
        </footer>

        {/* Animated Role Selection Modal (Consumer / Worker) */}
        <AnimatePresence>
          {isRoleSelectOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs px-4 py-6 overflow-y-auto"
              role="dialog"
              aria-modal="true"
              aria-labelledby="role-select-title"
              onClick={onCloseRoleSelect}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: 14 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 8 }}
                transition={{ type: 'spring', damping: 26, stiffness: 320 }}
                className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2
                      id="role-select-title"
                      className="font-display text-xl font-bold text-slate-900"
                    >
                      Choose how you want to join
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                      Select your role to continue to registration.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onCloseRoleSelect}
                    aria-label="Close"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <div className="mt-5 grid gap-3">
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={() => onOpenAuth('register', 'consumer')}
                    className="group w-full rounded-xl border border-slate-200 bg-white p-4 text-left transition-all cursor-pointer flex items-center justify-between gap-3.5 hover:border-blue-600 hover:bg-blue-50/50 hover:ring-2 hover:ring-blue-600/15"
                  >
                    <div className="flex items-start gap-3.5">
                      <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
                        <svg
                          className="h-5 w-5"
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
                      <div>
                        <div className="font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                          Join as a Consumer
                        </div>
                        <p className="mt-0.5 text-sm text-slate-600">
                          Find and book available local workers in your city for
                          everyday needs.
                        </p>
                      </div>
                    </div>
                    <span
                      aria-hidden="true"
                      className="text-slate-400 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all"
                    >
                      →
                    </span>
                  </motion.button>

                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={() => onOpenAuth('register', 'worker')}
                    className="group w-full rounded-xl border border-slate-200 bg-white p-4 text-left transition-all cursor-pointer flex items-center justify-between gap-3.5 hover:border-blue-600 hover:bg-blue-50/50 hover:ring-2 hover:ring-blue-600/15"
                  >
                    <div className="flex items-start gap-3.5">
                      <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
                        <svg
                          className="h-5 w-5"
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
                      <div>
                        <div className="font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                          Join as a Worker
                        </div>
                        <p className="mt-0.5 text-sm text-slate-600">
                          Offer your everyday services in your city and manage
                          your availability.
                        </p>
                      </div>
                    </div>
                    <span
                      aria-hidden="true"
                      className="text-slate-400 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all"
                    >
                      →
                    </span>
                  </motion.button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
