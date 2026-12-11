import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Bot,
  Check,
  Flame,
  Heart,
  Lock,
  Palette,
  Radio,
  ShieldCheck,
  Sparkles,
  Wand2,
  Zap,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { VybeLogo } from '../components/living-ui/VybeLogo';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import { Panel } from '../components/ui/Panel';
import { MOOD_DEFINITIONS, THEME_DEFINITIONS } from '../config/themes';
import { useAuthStore } from '../store/authStore';
import type { MoodType, ThemePreset } from '../types/vybe';

const ALL_THEME_KEYS = Object.keys(THEME_DEFINITIONS) as ThemePreset[];

const ARCHITECTURE_ITEMS = [
  {
    index: '01',
    icon: Wand2,
    title: 'Living Chat Soundstage',
    desc: 'Reactions emit floating pulses, milestones trigger restrained confetti, and motion respects system reduced-motion settings.',
  },
  {
    index: '02',
    icon: Zap,
    title: 'Transactional Socket & Redis',
    desc: 'Idempotent message delivery backed by PostgreSQL transactions, Redis presence tracking, and horizontal Socket.io scaling.',
  },
  {
    index: '03',
    icon: Bot,
    title: 'Consent-First AI Co-Pilot',
    desc: 'Opt-in smart replies, tone rewrites, and catch-up digests — private chats never leave your control without explicit consent.',
  },
  {
    index: '04',
    icon: Flame,
    title: 'Mindful Progression',
    desc: 'Friendship streaks, daily sparks, XP levels, and unlockable atmospheres built without manipulative dark patterns.',
  },
  {
    index: '05',
    icon: Sparkles,
    title: 'Personal Chat Universes',
    desc: 'Per-room 2D atmospheric stages, custom profile frames, bubble geometries, and interactive cursor physics.',
  },
  {
    index: '06',
    icon: ShieldCheck,
    title: 'Zero-Trust Session Architecture',
    desc: 'Rotating HTTP-only refresh tokens with reuse detection, Zod schema validation, rate limiting, and full device revocation.',
  },
];

export function LandingPage() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const previewPreset = useAuthStore((s) => s.previewPreset);
  const previewMood = useAuthStore((s) => s.previewMood);
  const setPreviewTheme = useAuthStore((s) => s.setPreviewTheme);
  const setPreviewMood = useAuthStore((s) => s.setPreviewMood);
  const [hearts, setHearts] = useState<number[]>([]);

  const triggerHeartBurst = () => {
    const id = Date.now();
    setHearts((prev) => [...prev.slice(-6), id]);
    setTimeout(() => {
      setHearts((prev) => prev.filter((h) => h !== id));
    }, 1100);
  };

  const activeMoodDef = MOOD_DEFINITIONS[previewMood];
  const activeThemeDef = THEME_DEFINITIONS[previewPreset];

  return (
    <div className="relative min-h-screen pb-24">
      {/* Top Studio Header */}
      <header className="sticky top-0 z-40 border-b border-[var(--vybe-border)] bg-[var(--vybe-bg)]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <Link to="/" aria-label="VYBE Home">
            <VybeLogo />
          </Link>

          <nav className="hidden items-center gap-7 text-xs font-medium uppercase tracking-wider text-[var(--vybe-muted)] md:flex">
            <a href="#living-ui" className="transition hover:text-[var(--vybe-text)]">
              Atmospheres
            </a>
            <a href="#universe" className="transition hover:text-[var(--vybe-text)]">
              Architecture
            </a>
            <a href="#security" className="transition hover:text-[var(--vybe-text)]">
              Security
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="vybe-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm"
              >
                Open Universe <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl px-3.5 py-2 text-xs font-medium text-[var(--vybe-text)] transition hover:bg-[var(--vybe-hover)] sm:text-sm"
                >
                  Sign in
                </Link>
                <Link
                  to="/signup"
                  className="vybe-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs sm:text-sm"
                >
                  Enter VYBE <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8 lg:pt-16">
        {/* Editorial Split Hero */}
        <section className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-7"
          >
            <div className="mb-6 flex flex-wrap items-center gap-2.5">
              <Badge tone="success" mono>
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                LIVE REALTIME ENGINE
              </Badge>
              <Badge tone="neutral" mono>
                {activeThemeDef.name.toUpperCase()} · {activeMoodDef.label.toUpperCase()}
              </Badge>
            </div>

            <h1 className="font-editorial text-4xl font-extrabold leading-[1.03] tracking-tight sm:text-5xl lg:text-[3.65rem]">
              Your Conversations.{' '}
              <span className="vybe-gradient-text block sm:inline">Your Mood.</span>{' '}
              <span className="block">Your Universe.</span>
            </h1>

            <p className="mt-6 max-w-xl text-base leading-relaxed text-[var(--vybe-muted)] sm:text-lg">
              VYBE is a mood-reactive spatial messenger. Shift your emotional frequency to tune
              colors and ambient acoustics, customize per-room universes, and chat with
              zero-compromise session security.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                to={isAuthenticated ? '/dashboard' : '/signup'}
                className="vybe-btn-primary inline-flex items-center gap-2 rounded-2xl px-6 py-3.5 text-sm sm:text-base"
              >
                {isAuthenticated ? 'Launch Universe Hub' : 'Create Your Universe'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#living-ui"
                className="vybe-inset vybe-glass-hover inline-flex items-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-medium sm:text-base"
              >
                <Palette className="h-4 w-4 text-[var(--vybe-accent)]" />
                Explore 9 Atmospheres
              </a>
            </div>

            {/* Interactive Mood Frequency Console */}
            <Panel className="mt-10 rounded-2xl p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--vybe-muted)]">
                  <Radio className="h-3.5 w-3.5 text-[var(--vybe-accent)]" />
                  <span>Live Mood Frequency Tuner</span>
                </div>
                <span className="font-mono text-[11px] text-[var(--vybe-accent)]">
                  {activeMoodDef.emoji} {activeMoodDef.description}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {(Object.keys(MOOD_DEFINITIONS) as MoodType[]).map((moodKey) => {
                  const m = MOOD_DEFINITIONS[moodKey];
                  const active = previewMood === moodKey;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPreviewMood(m.id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-all ${
                        active
                          ? 'bg-[var(--vybe-primary)] text-white shadow-vybe-glow'
                          : 'vybe-inset text-[var(--vybe-muted)] hover:border-[var(--vybe-accent)] hover:text-[var(--vybe-text)]'
                      }`}
                    >
                      <span>{m.emoji}</span>
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </Panel>
          </motion.div>

          {/* Right: Spatial Soundstage Preview */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="relative lg:col-span-5"
          >
            <Panel variant="solid" className="relative overflow-hidden rounded-3xl p-5 sm:p-6">
              {/* Stage Header */}
              <div className="flex items-center justify-between gap-3 border-b border-[var(--vybe-border)] pb-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-lg shadow-vybe-glow"
                    style={{
                      background: 'linear-gradient(135deg, var(--vybe-primary), var(--vybe-accent))',
                    }}
                  >
                    {activeMoodDef.emoji}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-display text-sm font-bold">
                        Orion Soundstage
                      </span>
                      <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    </div>
                    <p className="truncate font-mono text-[11px] text-[var(--vybe-muted)]">
                      4 active · {activeThemeDef.name}
                    </p>
                  </div>
                </div>

                {/* Live Signal Bars */}
                <div className="flex items-end gap-0.5 rounded-lg border border-[var(--vybe-border)] bg-[var(--vybe-surface-alt)] px-2.5 py-1.5">
                  {[45, 85, 60, 95, 50].map((h, i) => (
                    <span
                      key={i}
                      className="w-0.5 rounded-full bg-[var(--vybe-accent)] animate-pulse"
                      style={{ height: `${Math.round(h / 6)}px`, animationDelay: `${i * 120}ms` }}
                    />
                  ))}
                </div>
              </div>

              {/* Conversation Thread */}
              <div className="my-5 space-y-4">
                <div className="flex items-end gap-2.5">
                  <Avatar name="Kairo" size="sm" online emoji="🎨" />
                  <div className="vybe-inset max-w-[82%] rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-sm">
                    <div className="mb-1 flex items-center gap-2">
                      <span className="text-[11px] font-semibold text-[var(--vybe-accent)]">
                        Kairo
                      </span>
                      <span className="font-mono text-[10px] text-[var(--vybe-muted)]">21:42</span>
                    </div>
                    <p className="leading-relaxed">
                      Switched the room to{' '}
                      <span className="font-semibold text-[var(--vybe-text)]">
                        {activeThemeDef.name}
                      </span>{' '}
                      — notice how every surface and border tunes cleanly to the mood.
                    </p>
                  </div>
                </div>

                <div className="flex justify-end">
                  <div
                    className="max-w-[82%] rounded-2xl rounded-br-sm px-3.5 py-2.5 text-sm text-white shadow-vybe-glow"
                    style={{
                      background:
                        'linear-gradient(135deg, var(--vybe-primary), color-mix(in srgb, var(--vybe-primary) 45%, var(--vybe-accent) 55%))',
                    }}
                  >
                    <p className="leading-relaxed">
                      Send a live pulse below to preview the tactile reaction engine ✨
                    </p>
                    <p className="mt-1 text-right font-mono text-[10px] text-white/75">
                      Delivered · Read
                    </p>
                  </div>
                </div>
              </div>

              {/* Interactive Reaction Console */}
              <div className="vybe-inset relative flex items-center justify-between rounded-2xl px-3.5 py-3">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={triggerHeartBurst}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-400 transition hover:scale-105 hover:bg-rose-500/25"
                  >
                    <Heart className="h-3.5 w-3.5 fill-rose-400 text-rose-400" />
                    Send Pulse ({hearts.length + 12})
                  </button>
                  <span className="hidden font-mono text-[11px] text-[var(--vybe-muted)] sm:inline">
                    🔥 14d streak
                  </span>
                </div>

                <div className="flex items-center gap-1.5 font-mono text-[11px] text-[var(--vybe-muted)]">
                  <Lock className="h-3.5 w-3.5 text-emerald-400" />
                  <span>JWT + Redis</span>
                </div>

                {hearts.map((id, idx) => (
                  <motion.div
                    key={id}
                    initial={{ opacity: 1, y: 0, x: (idx % 3) * 14 - 14, scale: 0.8 }}
                    animate={{ opacity: 0, y: -90, scale: 1.4 }}
                    transition={{ duration: 1, ease: 'easeOut' }}
                    className="pointer-events-none absolute bottom-10 left-12 text-rose-400"
                  >
                    <Heart className="h-5 w-5 fill-rose-400" />
                  </motion.div>
                ))}
              </div>
            </Panel>
          </motion.div>
        </section>

        {/* 9 Bespoke Digital Atmospheres */}
        <section id="living-ui" className="mt-24 border-t border-[var(--vybe-border)] pt-14">
          <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <span className="font-mono text-xs font-semibold uppercase tracking-widest text-[var(--vybe-accent)]">
                Adaptive Design Engine
              </span>
              <h2 className="mt-2 font-editorial text-3xl font-bold tracking-tight sm:text-4xl">
                9 Bespoke Digital Atmospheres
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-[var(--vybe-muted)]">
              Click any atmosphere to test contrast, surfaces, and mood tuning live — including true
              daylight presets. Saved directly to your PostgreSQL profile.
            </p>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {ALL_THEME_KEYS.map((key) => {
              const t = THEME_DEFINITIONS[key];
              const isSelected = previewPreset === key;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setPreviewTheme(t.id)}
                  className={`group relative flex flex-col justify-between rounded-2xl border p-4 text-left transition-all ${
                    isSelected
                      ? 'border-[var(--vybe-accent)] bg-[var(--vybe-surface-solid)] shadow-vybe-glow'
                      : 'border-[var(--vybe-border)] bg-[var(--vybe-surface)] hover:border-[color-mix(in_srgb,var(--vybe-accent)_50%,transparent)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-display text-base font-bold text-[var(--vybe-text)]">
                          {t.name}
                        </span>
                        {t.isLight && (
                          <span className="rounded-md border border-[var(--vybe-border)] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[var(--vybe-muted)]">
                            Light
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[var(--vybe-muted)]">{t.tagline}</p>
                    </div>

                    {isSelected ? (
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--vybe-primary)] text-white">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    ) : null}
                  </div>

                  {/* Mini UI Swatch Preview */}
                  <div
                    className="mt-4 flex items-center justify-between rounded-xl border px-3 py-2"
                    style={{
                      backgroundColor: t.bg,
                      borderColor: t.border,
                      color: t.text,
                    }}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded-full" style={{ backgroundColor: t.primary }} />
                      <span className="h-3 w-3 rounded-full" style={{ backgroundColor: t.accent }} />
                      <span className="ml-1 font-mono text-[10px] opacity-75">Aa</span>
                    </div>
                    <span
                      className="rounded-md px-2 py-0.5 text-[10px] font-semibold text-white"
                      style={{ backgroundColor: t.primary }}
                    >
                      Pulse
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Numbered Architectural Index */}
        <section id="universe" className="mt-24 border-t border-[var(--vybe-border)] pt-14">
          <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <span className="font-mono text-xs font-semibold uppercase tracking-widest text-[var(--vybe-accent)]">
                Platform Architecture
              </span>
              <h2 className="mt-2 font-editorial text-3xl font-bold tracking-tight sm:text-4xl">
                Built like an instrument, not a template
              </h2>
            </div>
            <p className="max-w-md text-sm text-[var(--vybe-muted)]">
              Every visual layer sits cleanly on top of transactional storage, Socket.io rooms, and
              strict RBAC & session guarantees.
            </p>
          </div>

          <div className="grid gap-x-10 gap-y-2 md:grid-cols-2">
            {ARCHITECTURE_ITEMS.map((item) => (
              <div
                key={item.index}
                className="flex gap-4 border-b border-[var(--vybe-border)] py-6"
              >
                <div className="flex flex-col items-center gap-2 pt-0.5">
                  <span className="font-mono text-xs font-semibold text-[var(--vybe-accent)]">
                    {item.index}
                  </span>
                  <div className="vybe-inset flex h-9 w-9 items-center justify-center rounded-xl text-[var(--vybe-text)]">
                    <item.icon className="h-4 w-4 text-[var(--vybe-accent)]" />
                  </div>
                </div>
                <div>
                  <h3 className="font-display text-base font-bold sm:text-lg">{item.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--vybe-muted)]">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Security Architecture Banner */}
        <section id="security" className="mt-20">
          <Panel
            variant="solid"
            className="flex flex-col items-start justify-between gap-6 rounded-3xl p-7 sm:p-9 lg:flex-row lg:items-center"
          >
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-widest text-emerald-400">
                <ShieldCheck className="h-4 w-4" /> Production Security Architecture
              </div>
              <h2 className="mt-2.5 font-editorial text-2xl font-bold sm:text-3xl">
                Protected from the very first handshake
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[var(--vybe-muted)]">
                Rotating refresh tokens in HTTP-only cookies, family-based reuse detection, Zod
                payload validation, per-IP and per-user rate limiting, WebCrypto E2EE primitives, and
                real-time device session revocation.
              </p>
            </div>
            <Link
              to={isAuthenticated ? '/dashboard' : '/signup'}
              className="vybe-btn-primary inline-flex shrink-0 items-center gap-2 rounded-2xl px-6 py-3.5 text-sm"
            >
              {isAuthenticated ? 'Go to Dashboard' : 'Claim Your Username'}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Panel>
        </section>
      </main>
    </div>
  );
}
