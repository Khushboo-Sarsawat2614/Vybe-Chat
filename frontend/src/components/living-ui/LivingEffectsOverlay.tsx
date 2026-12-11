import { AnimatePresence, motion } from 'framer-motion';
import { Heart, Sparkles } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

export interface LivingEffectEvent {
  id: string;
  kind: 'hearts' | 'confetti' | 'sparkle';
}

interface LivingEffectsOverlayProps {
  events: LivingEffectEvent[];
}

const CONFETTI_COLORS = ['#7C3AED', '#06B6D4', '#EC4899', '#F59E0B', '#10B981'];

export function LivingEffectsOverlay({ events }: LivingEffectsOverlayProps) {
  const user = useAuthStore((s) => s.user);
  const reducedMotion = useAuthStore((s) => s.reducedMotion);
  const effectsEnabled = user?.theme?.effectsEnabled ?? true;

  if (!effectsEnabled || reducedMotion || events.length === 0) {
    return null;
  }

  return (
    <div
      className="pointer-events-none fixed inset-0 z-40 overflow-hidden"
      aria-hidden="true"
    >
      <AnimatePresence>
        {events.map((evt) => {
          if (evt.kind === 'hearts') {
            return Array.from({ length: 7 }).map((_, idx) => (
              <motion.div
                key={`${evt.id}_h_${idx}`}
                initial={{
                  opacity: 0.95,
                  y: '85vh',
                  x: `${35 + idx * 5}vw`,
                  scale: 0.7,
                }}
                animate={{
                  opacity: 0,
                  y: '18vh',
                  x: `${32 + idx * 6 + (idx % 2 === 0 ? 4 : -4)}vw`,
                  scale: 1.45,
                }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.35 + idx * 0.08, ease: 'easeOut' }}
                className="absolute text-rose-400 drop-shadow-[0_0_10px_rgba(244,63,94,0.6)]"
              >
                <Heart className="h-6 w-6 fill-rose-400" />
              </motion.div>
            ));
          }

          if (evt.kind === 'confetti') {
            return Array.from({ length: 14 }).map((_, idx) => {
              const color = CONFETTI_COLORS[idx % CONFETTI_COLORS.length];
              return (
                <motion.div
                  key={`${evt.id}_c_${idx}`}
                  initial={{
                    opacity: 1,
                    y: '45vh',
                    x: '50vw',
                    rotate: 0,
                    scale: 1,
                  }}
                  animate={{
                    opacity: 0,
                    y: `${15 + (idx % 5) * 14}vh`,
                    x: `${18 + idx * 5}vw`,
                    rotate: idx * 65,
                    scale: 0.5,
                  }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 1.25, ease: 'easeOut' }}
                  className="absolute h-2.5 w-2.5 rounded-sm"
                  style={{ backgroundColor: color }}
                />
              );
            });
          }

          return Array.from({ length: 8 }).map((_, idx) => (
            <motion.div
              key={`${evt.id}_s_${idx}`}
              initial={{
                opacity: 0,
                scale: 0.4,
                y: `${30 + (idx % 4) * 12}vh`,
                x: `${28 + idx * 6}vw`,
              }}
              animate={{
                opacity: [0, 1, 0],
                scale: [0.4, 1.3, 0.7],
                rotate: 90,
              }}
              transition={{ duration: 1.1, delay: idx * 0.05 }}
              className="absolute text-[var(--vybe-accent)]"
            >
              <Sparkles className="h-5 w-5" />
            </motion.div>
          ));
        })}
      </AnimatePresence>
    </div>
  );
}
