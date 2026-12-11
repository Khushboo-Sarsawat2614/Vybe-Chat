import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

interface PanelProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'solid' | 'inset';
  interactive?: boolean;
  children: ReactNode;
}

export function Panel({
  variant = 'default',
  interactive = false,
  className,
  children,
  ...props
}: PanelProps) {
  const baseClass =
    variant === 'solid'
      ? 'vybe-panel-solid'
      : variant === 'inset'
        ? 'vybe-inset'
        : 'vybe-panel';

  return (
    <div
      className={cn(
        baseClass,
        'rounded-2xl',
        interactive && 'vybe-glass-hover',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
