import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Lock, Radio, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { VybeLogo } from '../living-ui/VybeLogo';
import { Badge } from '../ui/Badge';
import { Panel } from '../ui/Panel';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  eyebrow?: string;
  children: ReactNode;
}

export function AuthLayout({
  title,
  subtitle,
  eyebrow = 'VYBE IDENTITY GATEWAY',
  children,
}: AuthLayoutProps) {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-6xl items-center px-4 py-10 sm:px-6 lg:px-8">
      <div className="grid w-full items-stretch gap-8 lg:grid-cols-12">
        {/* Left Brand & Telemetry Canvas (Desktop) */}
        <div className="hidden flex-col justify-between rounded-3xl border border-[var(--vybe-border)] bg-[var(--vybe-surface)] p-8 lg:col-span-5 lg:flex">
          <div>
            <Link to="/" aria-label="VYBE Home">
              <VybeLogo size="lg" showTagline />
            </Link>

            <div className="mt-10 space-y-4">
              <Badge tone="accent" mono>
                <Radio className="h-3 w-3" /> MOOD-REACTIVE MESSAGING
              </Badge>
              <h2 className="font-editorial text-3xl font-extrabold leading-tight tracking-tight">
                Step into a living conversation space.
              </h2>
              <p className="text-sm leading-relaxed text-[var(--vybe-muted)]">
                Your theme preset, mood aura, custom cursor, and room universes synchronize
                instantly across every signed-in device.
              </p>
            </div>
          </div>

          <div className="space-y-3 border-t border-[var(--vybe-border)] pt-6">
            <div className="flex items-start gap-3 text-xs">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <div>
                <p className="font-semibold text-[var(--vybe-text)]">
                  Rotating HTTP-Only Refresh Sessions
                </p>
                <p className="text-[var(--vybe-muted)]">
                  Automatic reuse detection with instant per-device revocation.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 text-xs">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vybe-accent)]" />
              <div>
                <p className="font-semibold text-[var(--vybe-text)]">
                  Consent-First Privacy Architecture
                </p>
                <p className="text-[var(--vybe-muted)]">
                  Real-time Socket.io rooms with WebCrypto E2EE utilities built in.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="flex flex-col justify-center lg:col-span-7">
          <div className="mb-7 flex justify-center lg:hidden">
            <Link to="/">
              <VybeLogo size="lg" showTagline />
            </Link>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="mx-auto w-full max-w-md"
          >
            <Panel variant="solid" className="rounded-3xl p-7 sm:p-9">
              <div className="mb-6">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[var(--vybe-accent)]">
                  {eyebrow}
                </span>
                <h1 className="mt-1.5 font-editorial text-2xl font-bold tracking-tight sm:text-[1.7rem]">
                  {title}
                </h1>
                <p className="mt-1.5 text-sm text-[var(--vybe-muted)]">{subtitle}</p>
              </div>
              {children}
            </Panel>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
