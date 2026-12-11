import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
type ButtonSize = 'xs' | 'sm' | 'md' | 'lg' | 'icon';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'vybe-btn-primary',
  secondary:
    'vybe-inset text-[var(--vybe-text)] hover:border-[color-mix(in_srgb,var(--vybe-accent)_45%,var(--vybe-border))] hover:bg-[var(--vybe-hover)]',
  outline:
    'border border-[var(--vybe-border)] bg-transparent text-[var(--vybe-text)] hover:border-[var(--vybe-accent)] hover:bg-[var(--vybe-hover)]',
  ghost:
    'bg-transparent text-[var(--vybe-muted)] hover:bg-[var(--vybe-hover)] hover:text-[var(--vybe-text)]',
  danger:
    'vybe-alert-danger hover:brightness-110',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: 'h-7 px-2.5 text-[11px] rounded-lg gap-1',
  sm: 'h-9 px-3.5 text-xs rounded-xl gap-1.5',
  md: 'h-10 px-4 text-sm rounded-xl gap-2',
  lg: 'h-12 px-6 text-sm sm:text-base rounded-2xl gap-2',
  icon: 'h-9 w-9 p-0 rounded-xl justify-center',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  className,
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vybe-accent)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--vybe-bg)] disabled:pointer-events-none disabled:opacity-50',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
