import { PROFILE_FRAMES } from '../../config/universes';
import { cn } from '../../lib/cn';

interface AvatarProps {
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  online?: boolean;
  frame?: string;
  emoji?: string | null;
  className?: string;
}

const SIZE_MAP = {
  xs: 'h-7 w-7 text-[10px]',
  sm: 'h-8 w-8 text-[11px]',
  md: 'h-10 w-10 text-xs',
  lg: 'h-12 w-12 text-sm',
  xl: 'h-16 w-16 text-lg',
};

export function Avatar({
  name,
  size = 'md',
  online,
  frame,
  emoji,
  className,
}: AvatarProps) {
  const initials = (name || 'V').slice(0, 2).toUpperCase();
  const frameClass =
    frame && frame in PROFILE_FRAMES
      ? PROFILE_FRAMES[frame as keyof typeof PROFILE_FRAMES].ringClass
      : '';

  return (
    <div
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center rounded-2xl font-display font-bold text-white select-none',
        SIZE_MAP[size],
        frameClass,
        className,
      )}
      style={{
        background:
          'linear-gradient(135deg, var(--vybe-primary) 0%, color-mix(in srgb, var(--vybe-primary) 45%, var(--vybe-accent) 55%) 100%)',
      }}
    >
      <span>{initials}</span>
      {typeof online === 'boolean' && (
        <span
          className={cn(
            'absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--vybe-bg)]',
            online ? 'bg-emerald-400' : 'bg-slate-500',
          )}
        />
      )}
      {emoji && (
        <span
          className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full border border-[var(--vybe-border)] bg-[var(--vybe-surface-solid)] text-[10px] shadow-sm"
          aria-hidden="true"
        >
          {emoji}
        </span>
      )}
    </div>
  );
}
