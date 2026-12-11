import { MOOD_DEFINITIONS } from '../../config/themes';
import { useAuthStore } from '../../store/authStore';

export function UniverseBackdrop() {
  const user = useAuthStore((s) => s.user);
  const previewMood = useAuthStore((s) => s.previewMood);
  const activeMood = user?.mood?.currentMood ?? previewMood;
  const backgroundStyle = user?.theme?.backgroundStyle ?? 'cosmic-grid';
  const moodDef = MOOD_DEFINITIONS[activeMood];

  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
      {/* Subtle directional horizon glow (restrained so surfaces stay sharp) */}
      <div
        className={`absolute -left-40 -top-44 h-[480px] w-[620px] rounded-full bg-gradient-to-br ${moodDef.auraClass} opacity-75 blur-[130px]`}
      />
      <div
        className="absolute -bottom-48 -right-32 h-[460px] w-[540px] rounded-full opacity-25 blur-[140px]"
        style={{
          background:
            'radial-gradient(circle, var(--vybe-accent) 0%, var(--vybe-primary) 50%, transparent 74%)',
        }}
      />

      {/* Structural background overlay */}
      {backgroundStyle === 'cosmic-grid' && (
        <div className="vybe-grid-overlay absolute inset-0 opacity-65 [mask-image:radial-gradient(ellipse_at_center,black_35%,transparent_88%)]" />
      )}

      {backgroundStyle === 'starfield' && (
        <div
          className="absolute inset-0 opacity-45"
          style={{
            backgroundImage:
              'radial-gradient(1px 1px at 20% 30%, var(--vybe-text), transparent), radial-gradient(1.5px 1.5px at 70% 15%, var(--vybe-accent), transparent), radial-gradient(1px 1px at 45% 75%, var(--vybe-muted), transparent), radial-gradient(1.5px 1.5px at 85% 65%, var(--vybe-primary), transparent)',
            backgroundSize: '260px 260px',
          }}
        />
      )}

      {backgroundStyle === 'aurora-mesh' && (
        <div
          className="absolute inset-0 opacity-25"
          style={{
            background:
              'radial-gradient(ellipse at 20% 18%, var(--vybe-primary), transparent 55%), radial-gradient(ellipse at 82% 78%, var(--vybe-accent), transparent 55%)',
          }}
        />
      )}
    </div>
  );
}
