interface VybeLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

export function VybeLogo({ size = 'md', showTagline = false }: VybeLogoProps) {
  const boxSize = size === 'lg' ? 'h-11 w-11' : size === 'sm' ? 'h-8 w-8' : 'h-9 w-9';
  const textSize = size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-base' : 'text-lg';
  const markSize = size === 'lg' ? 'h-6 w-6' : size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${boxSize} relative flex shrink-0 items-center justify-center rounded-xl border border-white/20 shadow-vybe-glow`}
        style={{
          background:
            'linear-gradient(135deg, var(--vybe-primary) 0%, color-mix(in srgb, var(--vybe-primary) 40%, var(--vybe-accent) 60%) 100%)',
        }}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={`${markSize} text-white`}
        >
          <path
            d="M4.5 7.5L9.2 17.5L12 11.2L14.8 17.5L19.5 7.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="5.2" r="1.35" fill="currentColor" />
        </svg>
        <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[var(--vybe-bg)]" />
      </div>

      <div className="leading-none">
        <div
          className={`font-editorial font-extrabold tracking-[0.14em] ${textSize} text-[var(--vybe-text)]`}
        >
          VYBE
        </div>
        {showTagline && (
          <p className="mt-1 text-[11px] font-medium tracking-wide text-[var(--vybe-muted)]">
            Your Conversations. Your Mood. Your Universe.
          </p>
        )}
      </div>
    </div>
  );
}
