import { AnimatePresence, motion } from 'framer-motion';
import { getUniverseConfig } from '../../config/universes';
import { useAuthStore } from '../../store/authStore';

interface UniverseStageProps {
  preset?: string | null;
  compact?: boolean;
}

export function UniverseStage({ preset, compact = false }: UniverseStageProps) {
  const reducedMotion = useAuthStore((s) => s.reducedMotion);
  const effectsEnabled = useAuthStore((s) => s.user?.theme?.effectsEnabled ?? true);
  const env = getUniverseConfig(preset);

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={env.id}
        initial={reducedMotion ? false : { opacity: 0, scale: 1.015 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={reducedMotion ? undefined : { opacity: 0 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
        className="pointer-events-none absolute inset-0 overflow-hidden"
        aria-hidden="true"
      >
        {/* Top Ambient Wash */}
        <div
          className={`absolute inset-x-0 top-0 ${
            compact ? 'h-full' : 'h-64'
          } bg-gradient-to-b ${env.gradientClass} opacity-80`}
        />

        {/* Pattern-specific 2D atmospheric elements */}
        {effectsEnabled && (env.pattern === 'cyber-grid' || env.pattern === 'synthwave') && (
          <div
            className="absolute inset-x-0 bottom-0 h-44 opacity-20 [mask-image:linear-gradient(to_top,black,transparent)]"
            style={{
              backgroundImage: `linear-gradient(to right, ${env.particleColor}44 1px, transparent 1px), linear-gradient(to bottom, ${env.accentHex}44 1px, transparent 1px)`,
              backgroundSize: '32px 32px',
              transform: 'perspective(360px) rotateX(48deg)',
              transformOrigin: 'bottom',
            }}
          />
        )}

        {effectsEnabled && !reducedMotion && (env.pattern === 'spores' || env.pattern === 'aurora') && (
          <>
            {[0, 1, 2, 3, 4].map((idx) => (
              <motion.span
                key={idx}
                animate={{
                  y: [-10, 14, -10],
                  opacity: [0.22, 0.7, 0.22],
                }}
                transition={{
                  duration: 4.5 + idx * 0.9,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
                className="absolute h-2 w-2 rounded-full blur-[1px]"
                style={{
                  backgroundColor: env.particleColor,
                  left: `${14 + idx * 18}%`,
                  top: `${18 + (idx % 3) * 20}%`,
                }}
              />
            ))}
          </>
        )}

        {effectsEnabled && env.pattern === 'clouds' && (
          <div
            className="absolute -right-12 top-8 h-40 w-72 rounded-full opacity-20 blur-3xl animate-float"
            style={{ backgroundColor: env.particleColor }}
          />
        )}
      </motion.div>
    </AnimatePresence>
  );
}
