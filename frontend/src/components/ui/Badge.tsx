import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

type BadgeTone = 'neutral' | 'accent' | 'primary' | 'success' | 'warn' | 'danger';

interface BadgeProps {
  tone?: BadgeTone;
  mono?: boolean;
  className?: string;
  children: ReactNode;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral:
    'border border-[var(--vybe-border)] bg-[var(--vybe-surface-alt)] text-[var(--vybe-muted)]',
  accent:
    'border border-[color-mix(in_srgb,var(--vybe-accent)_35%,transparent)] bg-[color-mix(in_srgb,var(--vybe-accent)_14%,transparent)] text-[var(--vybe-accent)]',
  primary:
    'border border-[color-mix(in_srgb,var(--vybe-primary)_40%,transparent)] bg-[color-mix(in_srgb,var(--vybe-primary)_18%,transparent)] text-[var(--vybe-text)]',
  success: 'vybe-alert-success',
  warn: 'vybe-alert-warn',
  danger: 'vybe-alert-danger',
};

export function Badge({ tone = 'neutral', mono = false, className, children }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium leading-tight',
        mono && 'font-mono tracking-tight',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
