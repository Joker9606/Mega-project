import { motion, useReducedMotion } from 'framer-motion';

/**
 * Light-theme animated background for the landing page powered by Framer Motion
 * continuous horizontal slide layers and soft ambient light streaks.
 */
export function LandingAnimatedBackground() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-0 overflow-hidden"
    >
      {/* Top ambient gradient wash that slides gently into place and drifts */}
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, x: -32 }}
        animate={
          prefersReducedMotion
            ? { opacity: 1, x: 0 }
            : {
                opacity: 1,
                x: ['-8%', '8%', '-8%'],
              }
        }
        transition={
          prefersReducedMotion
            ? { duration: 0.4 }
            : {
                opacity: { duration: 0.8, ease: 'easeOut' },
                x: { duration: 18, repeat: Infinity, ease: 'easeInOut' },
              }
        }
        className="absolute -top-24 -left-1/4 h-[540px] w-[150%] bg-[radial-gradient(ellipse_55%_60%_at_50%_20%,rgba(37,99,235,0.14),rgba(59,130,246,0.04)_55%,transparent)]"
      />

      {/* Counter-sliding soft sky/indigo accent orb */}
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, x: 40 }}
        animate={
          prefersReducedMotion
            ? { opacity: 1, x: 0 }
            : {
                opacity: 1,
                x: ['12%', '-14%', '12%'],
                y: ['0%', '4%', '0%'],
              }
        }
        transition={
          prefersReducedMotion
            ? { duration: 0.4 }
            : {
                opacity: { duration: 0.9, ease: 'easeOut' },
                x: { duration: 22, repeat: Infinity, ease: 'easeInOut' },
                y: { duration: 14, repeat: Infinity, ease: 'easeInOut' },
              }
        }
        className="absolute top-16 left-1/4 h-[420px] w-[62%] rounded-full bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.12),rgba(99,102,241,0.05)_50%,transparent_72%)] blur-2xl"
      />

      {/* Seamless sliding dot-grid layer */}
      <div className="absolute inset-x-0 top-0 h-[540px] overflow-hidden opacity-45 [mask-image:radial-gradient(ellipse_75%_75%_at_50%_35%,#000_25%,transparent_100%)]">
        <motion.div
          animate={prefersReducedMotion ? undefined : { x: ['0%', '-50%'] }}
          transition={
            prefersReducedMotion
              ? undefined
              : { duration: 28, repeat: Infinity, ease: 'linear' }
          }
          className="h-full w-[200%] [background-image:radial-gradient(#94a3b8_1.15px,transparent_1.15px)] [background-size:24px_24px]"
        />
      </div>

      {/* Subtle sliding light ribbons */}
      {!prefersReducedMotion && (
        <>
          <motion.div
            initial={{ x: '-45%', opacity: 0 }}
            animate={{ x: ['-45%', '135%'], opacity: [0, 0.85, 0.85, 0] }}
            transition={{
              duration: 13,
              repeat: Infinity,
              ease: 'easeInOut',
              repeatDelay: 1.5,
            }}
            className="absolute top-28 left-0 h-24 w-[48%] -rotate-6 rounded-full bg-gradient-to-r from-transparent via-blue-400/14 to-transparent blur-xl"
          />
          <motion.div
            initial={{ x: '135%', opacity: 0 }}
            animate={{ x: ['135%', '-45%'], opacity: [0, 0.75, 0.75, 0] }}
            transition={{
              duration: 16,
              delay: 3,
              repeat: Infinity,
              ease: 'easeInOut',
              repeatDelay: 2,
            }}
            className="absolute top-72 left-0 h-28 w-[42%] rotate-3 rounded-full bg-gradient-to-r from-transparent via-sky-400/14 to-transparent blur-2xl"
          />
        </>
      )}
    </div>
  );
}
