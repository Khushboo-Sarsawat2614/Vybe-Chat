import { useEffect, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'framer-motion';
import { useAuthStore } from '../../store/authStore';

export function CustomCursor() {
  const cursorStyle = useAuthStore((s) => s.cursorStyle);
  const reducedMotion = useAuthStore((s) => s.reducedMotion);
  const [enabled, setEnabled] = useState(false);
  const [isPointer, setIsPointer] = useState(false);

  const mouseX = useMotionValue(-100);
  const mouseY = useMotionValue(-100);

  const smoothX = useSpring(mouseX, { damping: 28, stiffness: 420, mass: 0.35 });
  const smoothY = useSpring(mouseY, { damping: 28, stiffness: 420, mass: 0.35 });

  const trailX = useSpring(mouseX, { damping: 24, stiffness: 180, mass: 0.6 });
  const trailY = useSpring(mouseY, { damping: 24, stiffness: 180, mass: 0.6 });

  useEffect(() => {
    const isTouch = window.matchMedia('(pointer: coarse)').matches;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (isTouch || prefersReduced || reducedMotion || cursorStyle === 'system') {
      setEnabled(false);
      return;
    }

    setEnabled(true);

    const handleMove = (e: MouseEvent) => {
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);
      const target = e.target as HTMLElement | null;
      const interactive = target?.closest('a, button, input, textarea, select, [role="button"]');
      setIsPointer(Boolean(interactive));
    };

    window.addEventListener('mousemove', handleMove, { passive: true });
    return () => window.removeEventListener('mousemove', handleMove);
  }, [cursorStyle, mouseX, mouseY, reducedMotion]);

  if (!enabled) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-[9999] hidden md:block" aria-hidden="true">
      {/* Comet Trail Secondary Halo */}
      {cursorStyle === 'comet-trail' && (
        <motion.div
          style={{
            x: trailX,
            y: trailY,
            translateX: '-50%',
            translateY: '-50%',
          }}
          className="h-12 w-12 rounded-full bg-[var(--vybe-primary)]/20 blur-md"
        />
      )}

      {/* Outer Aura Ring */}
      <motion.div
        style={{
          x: smoothX,
          y: smoothY,
          translateX: '-50%',
          translateY: '-50%',
        }}
        animate={{
          scale: isPointer ? 1.55 : 1,
          opacity: cursorStyle === 'minimal-ring' ? 0.85 : 0.65,
        }}
        transition={{ duration: 0.18 }}
        className="h-8 w-8 rounded-full border border-[var(--vybe-accent)] shadow-[0_0_20px_var(--vybe-glow)]"
      />

      {/* Inner Core */}
      {cursorStyle !== 'minimal-ring' && (
        <motion.div
          style={{
            x: mouseX,
            y: mouseY,
            translateX: '-50%',
            translateY: '-50%',
          }}
          animate={{ scale: isPointer ? 0.6 : 1 }}
          className="h-2.5 w-2.5 rounded-full bg-[var(--vybe-primary)] shadow-[0_0_12px_var(--vybe-accent)]"
        />
      )}
    </div>
  );
}
