import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, Check, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { dashboardApi } from '../../services/dashboardApi';
import { getSocket } from '../../services/socket';
import { useAuthStore } from '../../store/authStore';
import { playVybeChime } from '../../utils/sound';

interface LiveNotification {
  id?: string;
  type: string;
  title: string;
  body: string;
  link?: string | null;
  isRead?: boolean;
  createdAt: string;
}

export function NotificationBell() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const soundEnabled = user?.theme?.soundEnabled ?? true;

  const [open, setOpen] = useState(false);
  const [liveToast, setLiveToast] = useState<LiveNotification | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const { data: bootstrap } = useQuery({
    queryKey: ['dashboard-bootstrap'],
    queryFn: dashboardApi.getBootstrap,
    staleTime: 20_000,
  });

  useEffect(() => {
    const sock = getSocket();
    if (!sock) return;

    const handleNewNotification = (payload: LiveNotification) => {
      playVybeChime(soundEnabled, 740);
      setLiveToast(payload);
      setTimeout(() => {
        setLiveToast((curr) => (curr?.createdAt === payload.createdAt ? null : curr));
      }, 3600);
      void queryClient.invalidateQueries({ queryKey: ['dashboard-bootstrap'] });
    };

    sock.on('notification:new', handleNewNotification);
    return () => {
      sock.off('notification:new', handleNewNotification);
    };
  }, [queryClient, soundEnabled]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const handleMarkAllRead = async () => {
    await dashboardApi.markNotificationsRead();
    await queryClient.invalidateQueries({ queryKey: ['dashboard-bootstrap'] });
  };

  const unreadCount = bootstrap?.stats.unreadNotifications ?? 0;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Notifications"
        aria-expanded={open}
        className="vybe-inset relative inline-flex h-9 w-9 items-center justify-center rounded-xl text-[var(--vybe-text)] transition hover:border-[var(--vybe-accent)] hover:bg-[var(--vybe-hover)]"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 font-mono text-[10px] font-bold text-white shadow-sm">
            {unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="vybe-panel-solid absolute right-0 top-11 z-50 w-80 rounded-2xl p-4"
          >
            <div className="mb-3 flex items-center justify-between border-b border-[var(--vybe-border)] pb-2.5">
              <span className="font-display text-sm font-semibold">Signal Feed</span>
              <button
                type="button"
                onClick={() => void handleMarkAllRead()}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--vybe-accent)] hover:underline"
              >
                <Check className="h-3 w-3" /> Mark all read
              </button>
            </div>
            <div className="max-h-72 space-y-2 overflow-y-auto pr-0.5">
              {bootstrap?.notifications.length ? (
                bootstrap.notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      if (n.link) navigate(n.link);
                    }}
                    className={`w-full rounded-xl border border-[var(--vybe-border)] p-3 text-left text-xs transition hover:border-[var(--vybe-accent)] ${
                      n.isRead ? 'opacity-60' : 'bg-[var(--vybe-surface-alt)]'
                    }`}
                  >
                    <p className="font-semibold text-[var(--vybe-text)]">{n.title}</p>
                    <p className="mt-1 text-[var(--vybe-muted)]">{n.body}</p>
                  </button>
                ))
              ) : (
                <p className="py-6 text-center text-xs text-[var(--vybe-muted)]">
                  All caught up — no unread signals.
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Live Incoming Notification Toast */}
      <AnimatePresence>
        {liveToast && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12 }}
            onClick={() => {
              setLiveToast(null);
              if (liveToast.link) navigate(liveToast.link);
            }}
            className="vybe-panel-solid fixed bottom-5 left-5 z-50 flex max-w-xs items-start gap-2.5 rounded-2xl p-3.5 text-left text-xs shadow-vybe-glow"
          >
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vybe-accent)]" />
            <div>
              <p className="font-display font-semibold">{liveToast.title}</p>
              <p className="mt-0.5 text-[var(--vybe-muted)]">{liveToast.body}</p>
            </div>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
