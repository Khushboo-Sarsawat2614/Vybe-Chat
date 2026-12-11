import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  ArrowUpRight,
  Award,
  Check,
  Compass,
  Flame,
  Gift,
  Laptop,
  LogOut,
  Menu,
  MessageSquare,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Shield,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { NotificationBell } from '../components/living-ui/NotificationBell';
import { UniverseStage } from '../components/living-ui/UniverseStage';
import { VybeLogo } from '../components/living-ui/VybeLogo';
import { StoriesBar } from '../components/social/StoriesBar';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import { Panel } from '../components/ui/Panel';
import { MOOD_DEFINITIONS, THEME_DEFINITIONS } from '../config/themes';
import { PROFILE_FRAMES, UNIVERSE_ENVIRONMENTS, type ProfileFrameConfig } from '../config/universes';
import { authApi } from '../services/authApi';
import { dashboardApi } from '../services/dashboardApi';
import { featuresApi } from '../services/featuresApi';
import { socialApi } from '../services/socialApi';
import { getSocket } from '../services/socket';
import { useAuthStore } from '../store/authStore';
import type { MoodType, PresenceStatus, ThemePreset, UserTheme } from '../types/vybe';
import { playVybeChime, type VybeSoundPreset } from '../utils/sound';

type DashboardTab = 'overview' | 'customize' | 'profile' | 'gamification' | 'security';

export function DashboardPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const saveTheme = useAuthStore((s) => s.saveTheme);
  const saveMood = useAuthStore((s) => s.saveMood);
  const saveProfile = useAuthStore((s) => s.saveProfile);

  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);

  // Profile edit form state
  const [displayName, setDisplayName] = useState(user?.profile?.displayName || '');
  const [bio, setBio] = useState(user?.profile?.bio || '');
  const [customStatus, setCustomStatus] = useState(user?.profile?.customStatus || '');
  const [presenceStatus, setPresenceStatus] = useState<PresenceStatus>(
    user?.profile?.presenceStatus || 'ONLINE',
  );
  const [universePreset, setUniversePreset] = useState(
    user?.profile?.universePreset || 'aurora-nebula',
  );
  const [profileFrame, setProfileFrame] = useState<ProfileFrameConfig['id']>(
    (user?.profile?.profileFrame as ProfileFrameConfig['id']) || 'neon-pulse',
  );
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(searchQuery.trim()), 280);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const showToast = (msg: string) => {
    setFeedbackToast(msg);
    setTimeout(() => setFeedbackToast(null), 2600);
  };

  const { data: bootstrap, isLoading } = useQuery({
    queryKey: ['dashboard-bootstrap'],
    queryFn: dashboardApi.getBootstrap,
    refetchInterval: 30_000,
  });

  const { data: searchResults } = useQuery({
    queryKey: ['dashboard-search', debouncedQuery],
    queryFn: () => dashboardApi.search(debouncedQuery),
    enabled: debouncedQuery.length >= 1,
  });

  const { data: securityData, refetch: refetchSessions } = useQuery({
    queryKey: ['auth-sessions'],
    queryFn: authApi.getSessions,
    enabled: activeTab === 'security',
  });

  const { data: gamification, refetch: refetchGamification } = useQuery({
    queryKey: ['gamification-overview'],
    queryFn: featuresApi.getGamification,
  });

  const currentMood = user?.mood?.currentMood ?? 'CHILL';
  const moodDef = MOOD_DEFINITIONS[currentMood];
  const currentTheme = user?.theme?.preset ?? 'CYBERPUNK';
  const soundEnabled = user?.theme?.soundEnabled ?? true;

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  }, []);

  const handleMoodSelect = async (mood: MoodType) => {
    const def = MOOD_DEFINITIONS[mood];
    await saveMood({
      currentMood: mood,
      customEmoji: def.emoji,
      customNote: def.description,
      autoAdjustTheme: true,
    });
    playVybeChime(soundEnabled, 659.25);
    showToast(`Mood shifted to ${def.emoji} ${def.label}`);
  };

  const handleThemeSelect = async (preset: ThemePreset) => {
    const def = THEME_DEFINITIONS[preset];
    await saveTheme({
      preset,
      primaryColor: def.primary,
      accentColor: def.accent,
    });
    playVybeChime(soundEnabled, 523.25);
    showToast(`Atmosphere switched to ${def.name}`);
  };

  const handleThemeOption = async (patch: Partial<UserTheme>) => {
    await saveTheme(patch);
    showToast('Living UI preference saved');
  };

  useEffect(() => {
    const sock = getSocket();
    if (!sock) return;
    const handlePresence = () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard-bootstrap'] });
    };
    sock.on('presence:update', handlePresence);
    return () => {
      sock.off('presence:update', handlePresence);
    };
  }, [queryClient]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await saveProfile({
        displayName,
        bio,
        customStatus,
        presenceStatus,
        profileFrame,
        universePreset,
      });
      showToast('Digital identity & universe updated');
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    await authApi.revokeSession(sessionId);
    await refetchSessions();
    showToast('Device session revoked');
  };

  const handleClaimDailyReward = async () => {
    try {
      const res = await featuresApi.claimDailyReward();
      await Promise.all([
        refetchGamification(),
        queryClient.invalidateQueries({ queryKey: ['dashboard-bootstrap'] }),
      ]);
      showToast(
        res.newlyUnlockedTheme
          ? `+${res.rewardXp} XP! Unlocked ${res.newlyUnlockedTheme} theme!`
          : `Claimed +${res.rewardXp} XP daily spark!`,
      );
    } catch (err) {
      showToast((err as Error).message);
    }
  };

  const navItems: Array<{ id: DashboardTab; label: string; icon: typeof Compass }> = [
    { id: 'overview', label: 'Universe Hub', icon: Compass },
    { id: 'customize', label: 'Theme & Mood', icon: Palette },
    { id: 'profile', label: 'Digital Identity', icon: Sparkles },
    { id: 'gamification', label: 'Streaks & XP', icon: Award },
    { id: 'security', label: 'Sessions & Security', icon: Shield },
  ];

  const userDisplayName = user?.profile?.displayName || user?.username || 'Voyager';

  const SidebarContent = (
    <div className={`flex h-full flex-col justify-between ${sidebarCollapsed ? 'p-3' : 'p-4'}`}>
      <div>
        <div
          className={`flex pb-5 ${
            sidebarCollapsed
              ? 'flex-col items-center gap-2.5 px-0'
              : 'items-center justify-between px-1'
          }`}
        >
          <Link to="/" title="VYBE Home" className="shrink-0 overflow-hidden">
            {sidebarCollapsed ? (
              <div
                className="flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-vybe-glow"
                style={{
                  background: 'linear-gradient(135deg, var(--vybe-primary), var(--vybe-accent))',
                }}
              >
                <Sparkles className="h-5 w-5" />
              </div>
            ) : (
              <VybeLogo size="sm" />
            )}
          </Link>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label="Toggle sidebar"
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--vybe-muted)] transition hover:bg-[var(--vybe-hover)] hover:text-[var(--vybe-text)] lg:inline-flex"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* User Profile Card */}
        <div
          className={`vybe-inset mb-5 rounded-2xl ${
            sidebarCollapsed ? 'flex justify-center p-2' : 'p-3'
          }`}
        >
          <div className={`flex items-center ${sidebarCollapsed ? 'justify-center' : 'gap-3'}`}>
            <Avatar
              name={userDisplayName}
              size="md"
              online
              frame={user?.profile?.profileFrame}
            />
            {!sidebarCollapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-sm font-bold text-[var(--vybe-text)]">
                  {userDisplayName}
                </p>
                <p className="truncate text-xs text-[var(--vybe-muted)]">
                  @{user?.username} · {moodDef.emoji} {moodDef.label}
                </p>
              </div>
            )}
          </div>
          {!sidebarCollapsed && (
            <div className="mt-3 border-t border-[var(--vybe-border)] pt-2.5 flex items-center justify-between font-mono text-[11px] text-[var(--vybe-muted)]">
              <span>LVL {user?.profile?.level ?? 1}</span>
              <span className="text-[var(--vybe-accent)]">{user?.profile?.xp ?? 50} XP</span>
            </div>
          )}
        </div>

        {/* Primary Action + Navigation */}
        <nav className="space-y-1">
          <Link
            to="/chat"
            title={sidebarCollapsed ? 'Messages & Rooms' : undefined}
            aria-label="Messages & Rooms"
            className={`vybe-btn-primary mb-3 flex w-full items-center rounded-xl py-2.5 text-sm font-semibold ${
              sidebarCollapsed ? 'justify-center px-0' : 'justify-between px-3.5'
            }`}
          >
            <span className="inline-flex items-center gap-2.5">
              <MessageSquare className="h-4 w-4 shrink-0" />
              {!sidebarCollapsed && <span>Messages & Rooms</span>}
            </span>
            {!sidebarCollapsed && <ArrowUpRight className="h-3.5 w-3.5 opacity-80" />}
          </Link>

          {(user?.role === 'ADMIN' || user?.role === 'MODERATOR') && (
            <Link
              to="/admin"
              title={sidebarCollapsed ? 'Admin Console' : undefined}
              aria-label="Admin Console"
              className={`vybe-alert-warn mb-2 flex w-full items-center rounded-xl py-2 text-xs font-semibold transition hover:brightness-110 ${
                sidebarCollapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
              }`}
            >
              <Shield className="h-4 w-4 shrink-0" />
              {!sidebarCollapsed && <span>Admin Console</span>}
            </Link>
          )}

          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={sidebarCollapsed ? item.label : undefined}
                aria-label={item.label}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileNavOpen(false);
                }}
                className={`flex w-full items-center rounded-xl py-2.5 text-sm font-medium transition ${
                  sidebarCollapsed ? 'justify-center px-0' : 'gap-3 px-3'
                } ${
                  active
                    ? 'bg-[color-mix(in_srgb,var(--vybe-primary)_20%,transparent)] text-[var(--vybe-text)] ring-1 ring-[color-mix(in_srgb,var(--vybe-accent)_40%,transparent)]'
                    : 'text-[var(--vybe-muted)] hover:bg-[var(--vybe-hover)] hover:text-[var(--vybe-text)]'
                }`}
              >
                <item.icon className="h-4 w-4 shrink-0 text-[var(--vybe-accent)]" />
                {!sidebarCollapsed && <span>{item.label}</span>}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Controls */}
      <div className="space-y-1.5 border-t border-[var(--vybe-border)] pt-3">
        <button
          type="button"
          title={sidebarCollapsed ? (soundEnabled ? 'Sounds On' : 'Sounds Muted') : undefined}
          aria-label={soundEnabled ? 'Sounds On' : 'Sounds Muted'}
          onClick={() => handleThemeOption({ soundEnabled: !soundEnabled })}
          className={`flex w-full items-center rounded-xl py-2 text-xs font-medium text-[var(--vybe-muted)] transition hover:bg-[var(--vybe-hover)] hover:text-[var(--vybe-text)] ${
            sidebarCollapsed ? 'justify-center px-0' : 'gap-3 px-3'
          }`}
        >
          {soundEnabled ? (
            <Volume2 className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <VolumeX className="h-4 w-4 shrink-0" />
          )}
          {!sidebarCollapsed && <span>{soundEnabled ? 'Audio Chimes On' : 'Audio Muted'}</span>}
        </button>

        <button
          type="button"
          title={sidebarCollapsed ? 'Sign Out' : undefined}
          aria-label="Sign Out"
          onClick={() => void logout()}
          className={`flex w-full items-center rounded-xl py-2 text-xs font-medium text-[var(--vybe-danger-text)] transition hover:bg-[var(--vybe-danger-bg)] ${
            sidebarCollapsed ? 'justify-center px-0' : 'gap-3 px-3'
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!sidebarCollapsed && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen">
      {/* Desktop Rail */}
      <aside
        className={`vybe-panel-solid sticky top-0 hidden h-screen shrink-0 border-r border-[var(--vybe-border)] transition-all duration-300 lg:block ${
          sidebarCollapsed ? 'w-20' : 'w-[272px]'
        }`}
      >
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileNavOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              className="vybe-panel-solid relative z-10 h-full w-72 border-r border-[var(--vybe-border)]"
            >
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation"
                className="absolute right-3 top-4 rounded-lg p-1.5 text-[var(--vybe-muted)]"
              >
                <X className="h-4 w-4" />
              </button>
              {SidebarContent}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Command Header */}
        <header className="sticky top-0 z-30 border-b border-[var(--vybe-border)] bg-[var(--vybe-bg)]/80 px-4 py-3 backdrop-blur-xl sm:px-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation"
                className="vybe-inset rounded-xl p-2 lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>

              {/* Global Search */}
              <div className="relative w-52 sm:w-80">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--vybe-muted)]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search friends, rooms, universes…"
                  className="vybe-input py-2 pl-9 pr-3 text-xs sm:text-sm"
                />
                {debouncedQuery.length >= 1 && searchResults && (
                  <div className="vybe-panel-solid absolute left-0 right-0 top-11 z-40 rounded-2xl p-3">
                    <p className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--vybe-muted)]">
                      Search Results
                    </p>
                    {searchResults.users.length === 0 && searchResults.conversations.length === 0 ? (
                      <p className="text-xs text-[var(--vybe-muted)]">No matches found.</p>
                    ) : (
                      <div className="space-y-1 text-xs">
                        {searchResults.users.map((u) => (
                          <div
                            key={u.id}
                            className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-[var(--vybe-hover)]"
                          >
                            <span className="truncate">
                              {u.profile?.displayName || u.username}{' '}
                              <span className="text-[var(--vybe-muted)]">@{u.username}</span>{' '}
                              <span>{u.mood?.customEmoji || '✨'}</span>
                            </span>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await socialApi.sendFriendRequest(u.username);
                                  showToast(`Friend request sent to @${u.username}`);
                                  setSearchQuery('');
                                } catch (err) {
                                  showToast((err as Error).message);
                                }
                              }}
                              className="vybe-btn-primary shrink-0 rounded-lg px-2 py-1 text-[10px]"
                            >
                              Add
                            </button>
                          </div>
                        ))}
                        {searchResults.conversations.map((c) => (
                          <Link
                            key={c.id}
                            to={`/chat/${c.id}`}
                            className="block rounded-lg px-2 py-1.5 hover:bg-[var(--vybe-hover)]"
                          >
                            Room: {c.name}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setActiveTab('customize')}
                className="vybe-inset hidden items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition hover:border-[var(--vybe-accent)] sm:inline-flex"
              >
                <span>{moodDef.emoji}</span>
                <span>{moodDef.label}</span>
                <span className="text-[var(--vybe-muted)]">· {THEME_DEFINITIONS[currentTheme].name}</span>
              </button>

              <NotificationBell />
            </div>
          </div>
        </header>

        {/* Main View Area */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {/* Welcome Header Band */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 flex flex-col justify-between gap-4 border-b border-[var(--vybe-border)] pb-6 sm:flex-row sm:items-end"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="accent" mono>
                  {moodDef.emoji} {moodDef.label.toUpperCase()}
                </Badge>
                <Badge tone="neutral" mono>
                  {THEME_DEFINITIONS[currentTheme].name.toUpperCase()}
                </Badge>
              </div>
              <h1 className="mt-2.5 font-editorial text-2xl font-bold tracking-tight sm:text-3xl">
                {greeting}, {userDisplayName}
              </h1>
              <p className="mt-1 text-sm text-[var(--vybe-muted)]">
                {user?.profile?.customStatus ||
                  'Your universe is synced and ready for real-time connection.'}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link
                to="/chat"
                className="vybe-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs sm:text-sm"
              >
                <MessageSquare className="h-4 w-4" />
                Open Chat Universe
              </Link>
              <button
                type="button"
                onClick={() => setActiveTab('customize')}
                className="vybe-inset rounded-xl px-4 py-2.5 text-xs font-medium transition hover:border-[var(--vybe-accent)] sm:text-sm"
              >
                Theme Studio
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className="vybe-inset rounded-xl px-4 py-2.5 text-xs font-medium transition hover:border-[var(--vybe-accent)] sm:text-sm"
              >
                Identity
              </button>
            </div>
          </motion.div>

          {/* Email verification notice if unverified and email delivery is configured */}
          {user && !user.emailVerified && bootstrap?.capabilities?.emailVerification && (
            <div className="vybe-alert-warn mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs">
              <span>
                Verify your email ({user.email}) to unlock full social trust & recovery protection.
              </span>
              <button
                type="button"
                onClick={async () => {
                  try {
                    const msg = await authApi.resendVerification();
                    showToast(msg);
                  } catch (err) {
                    showToast((err as Error).message);
                  }
                }}
                className="rounded-lg border border-current/25 px-3 py-1 font-semibold transition hover:opacity-80"
              >
                Resend Verification Link
              </button>
            </div>
          )}

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Unified Telemetry Strip */}
              <Panel className="grid divide-y divide-[var(--vybe-border)] rounded-2xl sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
                {[
                  {
                    label: 'Unread Messages',
                    value: bootstrap?.stats.unreadMessages ?? 0,
                    icon: MessageSquare,
                  },
                  {
                    label: 'Online Friends',
                    value: bootstrap?.stats.onlineFriendsCount ?? 0,
                    icon: Users,
                  },
                  {
                    label: 'Friend Requests',
                    value: bootstrap?.stats.pendingFriendRequests ?? 0,
                    icon: UserCheck,
                  },
                  {
                    label: 'Top Streak',
                    value: `${bootstrap?.stats.topStreak ?? 0}d`,
                    icon: Flame,
                  },
                ].map((stat) => (
                  <div key={stat.label} className="flex items-center justify-between p-4 sm:p-5">
                    <div>
                      <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--vybe-muted)]">
                        {stat.label}
                      </span>
                      <p className="mt-1 font-display text-2xl font-bold">
                        {isLoading ? '…' : stat.value}
                      </p>
                    </div>
                    <div className="vybe-inset flex h-10 w-10 items-center justify-center rounded-xl text-[var(--vybe-accent)]">
                      <stat.icon className="h-4 w-4" />
                    </div>
                  </div>
                ))}
              </Panel>

              {/* 24h Mood Stories */}
              <StoriesBar />

              {/* Quick Mood Frequency Bar */}
              <Panel className="rounded-2xl p-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[var(--vybe-muted)]">
                    Quick Mood Shift
                  </h2>
                  <span className="text-xs text-[var(--vybe-accent)]">Synced to your profile</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(MOOD_DEFINITIONS) as MoodType[]).map((key) => {
                    const m = MOOD_DEFINITIONS[key];
                    const selected = currentMood === key;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => void handleMoodSelect(m.id)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition ${
                          selected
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

              {/* Conversations & Online Friends Split */}
              <div className="grid gap-6 lg:grid-cols-12">
                <Panel className="rounded-2xl p-6 lg:col-span-7">
                  <div className="mb-4 flex items-center justify-between border-b border-[var(--vybe-border)] pb-3">
                    <h2 className="font-display text-lg font-bold">Recent Conversations</h2>
                    <Link
                      to="/chat"
                      className="inline-flex items-center gap-1 rounded-lg bg-[color-mix(in_srgb,var(--vybe-primary)_16%,transparent)] px-3 py-1 text-xs font-semibold text-[var(--vybe-accent)] transition hover:bg-[color-mix(in_srgb,var(--vybe-primary)_26%,transparent)]"
                    >
                      Open Chat <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  {bootstrap?.recentConversations.length ? (
                    <div className="space-y-2.5">
                      {bootstrap.recentConversations.map((conv) => (
                        <Link
                          key={conv.id}
                          to={`/chat/${conv.id}`}
                          className="vybe-inset flex items-center justify-between gap-3 rounded-xl p-3.5 transition hover:border-[var(--vybe-accent)]"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <Avatar name={conv.name} size="sm" />
                            <div className="min-w-0">
                              <p className="truncate font-display text-sm font-semibold">
                                {conv.name}
                              </p>
                              <p className="truncate text-xs text-[var(--vybe-muted)]">
                                {conv.lastMessage?.content || `${conv.universeTheme} space`}
                              </p>
                            </div>
                          </div>
                          {conv.unreadCount > 0 && (
                            <span className="rounded-full bg-[var(--vybe-primary)] px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                              {conv.unreadCount}
                            </span>
                          )}
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-[var(--vybe-border)] p-8 text-center">
                      <MessageSquare className="mx-auto mb-3 h-7 w-7 text-[var(--vybe-accent)] opacity-80" />
                      <p className="font-display text-sm font-semibold">No active rooms yet</p>
                      <p className="mt-1 text-xs text-[var(--vybe-muted)]">
                        Your conversation channels, direct spaces, and custom universes will appear
                        here as you connect with friends.
                      </p>
                    </div>
                  )}
                </Panel>

                <Panel className="rounded-2xl p-6 lg:col-span-5">
                  <h2 className="mb-4 border-b border-[var(--vybe-border)] pb-3 font-display text-lg font-bold">
                    Online Friends & Requests
                  </h2>

                  {bootstrap?.onlineFriends.length ? (
                    <div className="space-y-2.5">
                      {bootstrap.onlineFriends.map((f) => (
                        <div
                          key={f.id}
                          className="vybe-inset flex items-center justify-between rounded-xl px-3.5 py-2.5"
                        >
                          <div className="flex items-center gap-2.5">
                            <Avatar name={f.displayName} size="sm" online />
                            <div>
                              <p className="text-sm font-medium">{f.displayName}</p>
                              <p className="text-[11px] text-[var(--vybe-muted)]">
                                @{f.username} · {f.moodEmoji}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-[var(--vybe-border)] p-6 text-center text-xs text-[var(--vybe-muted)]">
                      Use the search bar above to discover friends across VYBE.
                    </div>
                  )}

                  {bootstrap && bootstrap.friendRequests.length > 0 && (
                    <div className="mt-5">
                      <p className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--vybe-muted)]">
                        Pending Requests ({bootstrap.friendRequests.length})
                      </p>
                      <div className="space-y-2">
                        {bootstrap.friendRequests.map((req) => (
                          <div
                            key={req.id}
                            className="vybe-inset rounded-xl p-3 text-xs"
                          >
                            <p className="font-semibold">{req.sender.displayName}</p>
                            <p className="text-[var(--vybe-muted)]">@{req.sender.username}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </Panel>
              </div>
            </div>
          )}

          {/* TAB 2: THEME & MOOD STUDIO */}
          {activeTab === 'customize' && (
            <div className="space-y-6">
              <Panel className="rounded-2xl p-6">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-bold">9 Signature Themes</h2>
                    <p className="mt-1 text-xs text-[var(--vybe-muted)]">
                      Every preset updates live design tokens and saves directly to PostgreSQL.
                    </p>
                  </div>
                  <Badge tone="accent" mono>
                    ACTIVE: {THEME_DEFINITIONS[currentTheme].name.toUpperCase()}
                  </Badge>
                </div>

                <div className="mt-5 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                  {(Object.keys(THEME_DEFINITIONS) as ThemePreset[]).map((key) => {
                    const t = THEME_DEFINITIONS[key];
                    const active = currentTheme === key;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => void handleThemeSelect(t.id)}
                        className={`rounded-2xl border p-4 text-left transition ${
                          active
                            ? 'border-[var(--vybe-accent)] bg-[var(--vybe-surface-solid)] shadow-vybe-glow'
                            : 'border-[var(--vybe-border)] bg-[var(--vybe-surface-alt)] hover:border-[var(--vybe-accent)]/50'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="h-5 w-5 rounded-full border border-white/20"
                              style={{
                                background: `linear-gradient(135deg, ${t.primary}, ${t.accent})`,
                              }}
                            />
                            <span className="font-display text-sm font-bold">{t.name}</span>
                          </div>
                          {active && <Check className="h-4 w-4 text-[var(--vybe-accent)]" />}
                        </div>
                        <p className="mt-1.5 text-xs text-[var(--vybe-muted)]">{t.tagline}</p>
                      </button>
                    );
                  })}
                </div>
              </Panel>

              <Panel className="rounded-2xl p-6">
                <h2 className="font-display text-lg font-bold">Living Interface Studio</h2>
                <p className="mt-1 text-xs text-[var(--vybe-muted)]">
                  Tune background geometry, cursor physics, bubble silhouette, and motion acoustics.
                </p>

                <div className="mt-5 grid gap-5 md:grid-cols-2">
                  {/* Background Atmosphere */}
                  <div>
                    <label className="mb-2 block font-mono text-[11px] uppercase tracking-wider text-[var(--vybe-muted)]">
                      Background Atmosphere
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          ['cosmic-grid', 'Cosmic Grid'],
                          ['aurora-mesh', 'Aurora Mesh'],
                          ['starfield', 'Deep Starfield'],
                          ['minimal-gradient', 'Minimal'],
                        ] as Array<[UserTheme['backgroundStyle'], string]>
                      ).map(([val, label]) => {
                        const active = (user?.theme?.backgroundStyle || 'cosmic-grid') === val;
                        return (
                          <button
                            key={val}
                            type="button"
                            onClick={() => void handleThemeOption({ backgroundStyle: val })}
                            className={`rounded-xl px-3 py-2 text-xs font-medium transition ${
                              active
                                ? 'bg-[var(--vybe-primary)] text-white'
                                : 'vybe-inset text-[var(--vybe-muted)] hover:text-[var(--vybe-text)]'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Cursor Appearance */}
                  <div>
                    <label className="mb-2 block font-mono text-[11px] uppercase tracking-wider text-[var(--vybe-muted)]">
                      Cursor Appearance
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          ['neon-orb', 'Neon Orb'],
                          ['comet-trail', 'Comet Trail'],
                          ['minimal-ring', 'Minimal Ring'],
                          ['system', 'System Default'],
                        ] as Array<[UserTheme['cursorStyle'], string]>
                      ).map(([val, label]) => {
                        const active = (user?.theme?.cursorStyle || 'neon-orb') === val;
                        return (
                          <button
                            key={val}
                            type="button"
                            onClick={() => void handleThemeOption({ cursorStyle: val })}
                            className={`rounded-xl px-3 py-2 text-xs font-medium transition ${
                              active
                                ? 'bg-[var(--vybe-primary)] text-white'
                                : 'vybe-inset text-[var(--vybe-muted)] hover:text-[var(--vybe-text)]'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Message Bubble Style */}
                  <div>
                    <label className="mb-2 block font-mono text-[11px] uppercase tracking-wider text-[var(--vybe-muted)]">
                      Message Bubble Style
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          ['glass-glow', 'Glass Glow'],
                          ['neon-pill', 'Neon Pill'],
                          ['minimal-flat', 'Minimal Flat'],
                          ['cyber-angled', 'Cyber Angled'],
                        ] as Array<[UserTheme['bubbleStyle'], string]>
                      ).map(([val, label]) => {
                        const active = (user?.theme?.bubbleStyle || 'glass-glow') === val;
                        return (
                          <button
                            key={val}
                            type="button"
                            onClick={() => void handleThemeOption({ bubbleStyle: val })}
                            className={`rounded-xl px-3 py-2 text-xs font-medium transition ${
                              active
                                ? 'bg-[var(--vybe-primary)] text-white'
                                : 'vybe-inset text-[var(--vybe-muted)] hover:text-[var(--vybe-text)]'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Message Entry Animation */}
                  <div>
                    <label className="mb-2 block font-mono text-[11px] uppercase tracking-wider text-[var(--vybe-muted)]">
                      Message Entry Animation
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          ['spring-glide', 'Spring Glide'],
                          ['fade-pop', 'Fade Pop'],
                          ['slide-warp', 'Slide Warp'],
                          ['none', 'Instant'],
                        ] as Array<[UserTheme['messageAnimation'], string]>
                      ).map(([val, label]) => {
                        const active = (user?.theme?.messageAnimation || 'spring-glide') === val;
                        return (
                          <button
                            key={val}
                            type="button"
                            onClick={() => void handleThemeOption({ messageAnimation: val })}
                            className={`rounded-xl px-3 py-2 text-xs font-medium transition ${
                              active
                                ? 'bg-[var(--vybe-primary)] text-white'
                                : 'vybe-inset text-[var(--vybe-muted)] hover:text-[var(--vybe-text)]'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Notification Sound */}
                  <div>
                    <label className="mb-2 block font-mono text-[11px] uppercase tracking-wider text-[var(--vybe-muted)]">
                      Notification Sound
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          ['vybe-chime', 'VYBE Chime'],
                          ['crystal-ping', 'Crystal Ping'],
                          ['synth-pulse', 'Synth Pulse'],
                        ] as Array<[VybeSoundPreset, string]>
                      ).map(([sound, label]) => {
                        const active = (user?.theme?.notificationSound || 'vybe-chime') === sound;
                        return (
                          <button
                            key={sound}
                            type="button"
                            onClick={() => {
                              playVybeChime(true, 620, sound);
                              void handleThemeOption({ notificationSound: sound });
                            }}
                            className={`rounded-xl px-2.5 py-2 text-xs font-medium transition ${
                              active
                                ? 'bg-[var(--vybe-primary)] text-white'
                                : 'vybe-inset text-[var(--vybe-muted)] hover:text-[var(--vybe-text)]'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Custom Accent Colors */}
                  <div>
                    <label className="mb-2 block font-mono text-[11px] uppercase tracking-wider text-[var(--vybe-muted)]">
                      Custom Primary & Accent Colors
                    </label>
                    <div className="vybe-inset flex items-center justify-between rounded-xl px-4 py-2">
                      <label className="flex items-center gap-2 text-xs text-[var(--vybe-muted)]">
                        <span>Primary</span>
                        <input
                          type="color"
                          value={user?.theme?.primaryColor || '#7C3AED'}
                          onChange={(e) =>
                            void handleThemeOption({ primaryColor: e.target.value })
                          }
                          className="h-7 w-8 cursor-pointer rounded bg-transparent"
                        />
                      </label>
                      <label className="flex items-center gap-2 text-xs text-[var(--vybe-muted)]">
                        <span>Accent</span>
                        <input
                          type="color"
                          value={user?.theme?.accentColor || '#06B6D4'}
                          onChange={(e) =>
                            void handleThemeOption({ accentColor: e.target.value })
                          }
                          className="h-7 w-8 cursor-pointer rounded bg-transparent"
                        />
                      </label>
                    </div>
                  </div>
                </div>

                {/* Accessibility & Living Effects Toggles */}
                <div className="mt-6 flex flex-wrap gap-5 border-t border-[var(--vybe-border)] pt-4 text-xs">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={user?.theme?.effectsEnabled ?? true}
                      onChange={(e) =>
                        void handleThemeOption({ effectsEnabled: e.target.checked })
                      }
                      className="h-4 w-4 accent-[var(--vybe-primary)]"
                    />
                    <span>Enable floating hearts, confetti & universe particles</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={user?.theme?.reducedMotion ?? false}
                      onChange={(e) =>
                        void handleThemeOption({ reducedMotion: e.target.checked })
                      }
                      className="h-4 w-4 accent-[var(--vybe-primary)]"
                    />
                    <span>Reduced motion mode</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={user?.mood?.autoAdjustTheme ?? true}
                      onChange={(e) =>
                        void saveMood({
                          currentMood,
                          autoAdjustTheme: e.target.checked,
                        })
                      }
                      className="h-4 w-4 accent-[var(--vybe-primary)]"
                    />
                    <span>Auto-harmonize theme colors with my mood</span>
                  </label>
                </div>
              </Panel>
            </div>
          )}

          {/* TAB 3: DIGITAL IDENTITY / PERSONAL UNIVERSE */}
          {activeTab === 'profile' && (
            <div className="grid gap-6 lg:grid-cols-12">
              <Panel className="rounded-2xl p-6 lg:col-span-7">
                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <h2 className="font-display text-lg font-bold">Digital Identity & Universe</h2>
                  <div>
                    <label className="mb-1.5 block text-xs text-[var(--vybe-muted)]">
                      Display Name
                    </label>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="vybe-input px-4 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs text-[var(--vybe-muted)]">
                      Custom Status
                    </label>
                    <input
                      type="text"
                      value={customStatus}
                      onChange={(e) => setCustomStatus(e.target.value)}
                      placeholder="Building the future in VYBE ✨"
                      className="vybe-input px-4 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs text-[var(--vybe-muted)]">Bio</label>
                    <textarea
                      rows={3}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      className="vybe-input px-4 py-2.5 text-sm"
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <label className="mb-1.5 block text-xs text-[var(--vybe-muted)]">
                        Presence
                      </label>
                      <select
                        value={presenceStatus}
                        onChange={(e) => setPresenceStatus(e.target.value as PresenceStatus)}
                        className="vybe-input px-3 py-2.5 text-xs"
                      >
                        <option value="ONLINE">Online</option>
                        <option value="AWAY">Away</option>
                        <option value="BUSY">Busy</option>
                        <option value="INVISIBLE">Invisible</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs text-[var(--vybe-muted)]">
                        Profile Frame
                      </label>
                      <select
                        value={profileFrame}
                        onChange={(e) =>
                          setProfileFrame(e.target.value as ProfileFrameConfig['id'])
                        }
                        className="vybe-input px-3 py-2.5 text-xs"
                      >
                        {Object.values(PROFILE_FRAMES).map((frame) => (
                          <option key={frame.id} value={frame.id}>
                            {frame.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs text-[var(--vybe-muted)]">
                        Personal Universe
                      </label>
                      <select
                        value={universePreset}
                        onChange={(e) => setUniversePreset(e.target.value)}
                        className="vybe-input px-3 py-2.5 text-xs"
                      >
                        {Object.values(UNIVERSE_ENVIRONMENTS).map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="vybe-btn-primary rounded-xl px-6 py-2.5 text-sm disabled:opacity-60"
                  >
                    {savingProfile ? 'Saving…' : 'Save Identity & Universe'}
                  </button>
                </form>
              </Panel>

              {/* Live Personal Universe Preview Stage */}
              <Panel className="relative overflow-hidden rounded-2xl p-6 lg:col-span-5">
                <UniverseStage preset={universePreset} compact />
                <div className="relative z-10 flex h-full flex-col justify-between">
                  <div>
                    <Badge tone="accent" mono>
                      LIVE UNIVERSE PREVIEW
                    </Badge>
                    <div className="mt-6 flex items-center gap-4">
                      <Avatar
                        name={displayName || user?.username || 'V'}
                        size="xl"
                        frame={profileFrame}
                        className="rounded-full"
                      />
                      <div>
                        <h3 className="font-display text-xl font-bold">
                          {displayName || user?.username}
                        </h3>
                        <p className="text-xs text-[var(--vybe-muted)]">
                          @{user?.username} · {moodDef.emoji} {moodDef.label}
                        </p>
                      </div>
                    </div>
                    <p className="mt-4 text-sm text-[var(--vybe-text)]">
                      {customStatus || 'Exploring the VYBE cosmos'}
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-[var(--vybe-muted)]">
                      {bio || 'Your bio appears here inside your personal space.'}
                    </p>
                  </div>

                  <div className="mt-8 flex flex-wrap gap-2">
                    <Badge tone="neutral">
                      ✨{' '}
                      {UNIVERSE_ENVIRONMENTS[universePreset as keyof typeof UNIVERSE_ENVIRONMENTS]
                        ?.name || universePreset}
                    </Badge>
                    <Badge tone="neutral" mono>
                      Lv. {user?.profile?.level ?? 1} · {user?.profile?.xp ?? 50} XP
                    </Badge>
                  </div>
                </div>
              </Panel>
            </div>
          )}

          {/* TAB 4: GAMIFICATION, STREAKS & BADGES */}
          {activeTab === 'gamification' && (
            <div className="space-y-6">
              <Panel className="flex flex-col justify-between gap-4 rounded-2xl p-6 sm:flex-row sm:items-center">
                <div>
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--vybe-accent)]">
                    Mindful Progression
                  </span>
                  <h2 className="mt-1 font-display text-2xl font-bold">
                    Level {gamification?.level ?? 1} · {gamification?.xp ?? 50} XP
                  </h2>
                  <div className="mt-3 h-2 w-64 overflow-hidden rounded-full bg-[var(--vybe-surface-alt)]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[var(--vybe-primary)] to-[var(--vybe-accent)] transition-all"
                      style={{ width: `${Math.min(100, (gamification?.xp ?? 50) % 100)}%` }}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!gamification?.canClaimDailyReward}
                  onClick={() => void handleClaimDailyReward()}
                  className="vybe-btn-primary inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-sm disabled:opacity-50"
                >
                  <Gift className="h-4 w-4" />
                  {gamification?.canClaimDailyReward
                    ? 'Claim Daily Spark (+25 XP)'
                    : 'Daily Spark Claimed'}
                </button>
              </Panel>

              <div className="grid gap-6 lg:grid-cols-2">
                <Panel className="rounded-2xl p-6">
                  <h3 className="mb-4 font-display text-lg font-bold">Achievement Badges</h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {gamification?.catalog.map((badge) => (
                      <div
                        key={badge.code}
                        className={`rounded-2xl border p-4 text-xs ${
                          badge.unlocked
                            ? 'border-[var(--vybe-accent)] bg-[color-mix(in_srgb,var(--vybe-primary)_14%,transparent)]'
                            : 'vybe-inset opacity-60'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xl">{badge.icon}</span>
                          <span className="font-mono text-[10px] text-[var(--vybe-accent)]">
                            +{badge.xpReward} XP
                          </span>
                        </div>
                        <p className="mt-2 font-display text-sm font-bold">{badge.name}</p>
                        <p className="mt-1 text-[var(--vybe-muted)]">{badge.description}</p>
                      </div>
                    ))}
                  </div>
                </Panel>

                <Panel className="rounded-2xl p-6">
                  <h3 className="mb-4 font-display text-lg font-bold">Friendship Streaks</h3>
                  {gamification?.streaks.length ? (
                    <div className="space-y-3">
                      {gamification.streaks.map((st) => (
                        <div
                          key={st.id}
                          className="vybe-inset flex items-center justify-between rounded-xl p-3.5 text-xs"
                        >
                          <div>
                            <p className="font-semibold">{st.peerName}</p>
                            <p className="text-[var(--vybe-muted)]">@{st.peerUsername}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-display text-sm font-bold text-amber-400">
                              🔥 {st.currentStreak}d
                            </p>
                            <p className="font-mono text-[10px] text-[var(--vybe-muted)]">
                              Best: {st.longestStreak}d
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="rounded-2xl border border-dashed border-[var(--vybe-border)] p-6 text-center text-xs text-[var(--vybe-muted)]">
                      Connect with friends and message daily to build meaningful streaks.
                    </p>
                  )}
                </Panel>
              </div>
            </div>
          )}

          {/* TAB 5: DEVICE & SESSION SECURITY */}
          {activeTab === 'security' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <Panel className="rounded-2xl p-6">
                <div className="mb-4 flex items-center gap-2">
                  <Laptop className="h-5 w-5 text-[var(--vybe-accent)]" />
                  <h2 className="font-display text-lg font-bold">Active Devices & Sessions</h2>
                </div>
                <div className="space-y-3">
                  {securityData?.sessions.map((s) => (
                    <div
                      key={s.id}
                      className="vybe-inset flex items-center justify-between gap-3 rounded-xl p-3.5 text-xs"
                    >
                      <div>
                        <div className="flex items-center gap-2 font-semibold">
                          <span>{s.deviceName}</span>
                          {s.isCurrent && (
                            <Badge tone="success" mono>
                              Current
                            </Badge>
                          )}
                        </div>
                        <p className="mt-0.5 text-[var(--vybe-muted)]">
                          IP: {s.ipAddress} · Last active{' '}
                          {new Date(s.lastUsedAt).toLocaleString()}
                        </p>
                      </div>
                      {!s.isCurrent && (
                        <button
                          type="button"
                          onClick={() => void handleRevokeSession(s.id)}
                          className="vybe-alert-danger inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-medium"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Revoke
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </Panel>

              <Panel className="rounded-2xl p-6">
                <div className="mb-4 flex items-center gap-2">
                  <Activity className="h-5 w-5 text-[var(--vybe-accent)]" />
                  <h2 className="font-display text-lg font-bold">Recent Login Activity</h2>
                </div>
                <div className="divide-y divide-[var(--vybe-border)]">
                  {securityData?.loginAttempts.map((attempt) => (
                    <div
                      key={attempt.id}
                      className="flex items-center justify-between py-3 text-xs"
                    >
                      <div>
                        <p className="font-medium">
                          {attempt.success ? 'Successful sign-in' : `Blocked (${attempt.reason})`}
                        </p>
                        <p className="text-[var(--vybe-muted)]">
                          {attempt.ipAddress || 'Unknown IP'} ·{' '}
                          {new Date(attempt.createdAt).toLocaleString()}
                        </p>
                      </div>
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${
                          attempt.success ? 'bg-emerald-400' : 'bg-rose-400'
                        }`}
                      />
                    </div>
                  ))}
                </div>
              </Panel>
            </div>
          )}
        </main>
      </div>

      {/* Live Feedback Toast */}
      <AnimatePresence>
        {feedbackToast && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="vybe-panel-solid fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-2xl px-4 py-3 text-xs font-medium shadow-vybe-glow"
          >
            <Sparkles className="h-4 w-4 text-[var(--vybe-accent)]" />
            <span>{feedbackToast}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
