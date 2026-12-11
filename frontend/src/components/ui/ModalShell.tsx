import { useEffect, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '../../lib/cn';

interface ModalShellProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: string;
  icon?: ReactNode;
  maxWidthClass?: string;
  variant?: 'dialog' | 'drawer-right';
  children: ReactNode;
}

export function ModalShell({
  open,
  onClose,
  title,
  subtitle,
  icon,
  maxWidthClass = 'max-w-lg',
  variant = 'dialog',
  children,
}: ModalShellProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className={cn(
            'fixed inset-0 z-50 flex',
            variant === 'drawer-right' ? 'justify-end' : 'items-center justify-center p-4',
          )}
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
          />

          {variant === 'drawer-right' ? (
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
              className={cn(
                'vybe-panel-solid relative z-10 flex h-full w-full flex-col border-l border-[var(--vybe-border)] p-5 sm:p-6',
                maxWidthClass,
              )}
            >
              <div className="flex items-start justify-between gap-3 border-b border-[var(--vybe-border)] pb-4">
                <div className="flex items-center gap-2.5">
                  {icon && (
                    <div className="vybe-inset flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--vybe-accent)]">
                      {icon}
                    </div>
                  )}
                  <div>
                    <h2 className="font-display text-base font-bold sm:text-lg">{title}</h2>
                    {subtitle && (
                      <p className="text-xs text-[var(--vybe-muted)]">{subtitle}</p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close panel"
                  className="rounded-xl p-1.5 text-[var(--vybe-muted)] transition hover:bg-[var(--vybe-hover)] hover:text-[var(--vybe-text)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-4 flex-1 overflow-y-auto pr-1">{children}</div>
            </motion.aside>
          ) : (
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ type: 'spring', damping: 28, stiffness: 340 }}
              className={cn(
                'vybe-panel-solid relative z-10 w-full rounded-3xl p-5 sm:p-6',
                maxWidthClass,
              )}
            >
              <div className="flex items-start justify-between gap-3 border-b border-[var(--vybe-border)] pb-4">
                <div className="flex items-center gap-2.5">
                  {icon && (
                    <div className="vybe-inset flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--vybe-accent)]">
                      {icon}
                    </div>
                  )}
                  <div>
                    <h2 className="font-display text-base font-bold sm:text-lg">{title}</h2>
                    {subtitle && (
                      <p className="text-xs text-[var(--vybe-muted)]">{subtitle}</p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close modal"
                  className="rounded-xl p-1.5 text-[var(--vybe-muted)] transition hover:bg-[var(--vybe-hover)] hover:text-[var(--vybe-text)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-4">{children}</div>
            </motion.div>
          )}
        </div>
      )}
    </AnimatePresence>
  );
}
