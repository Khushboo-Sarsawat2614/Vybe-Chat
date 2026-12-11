export type ThemePreset =
  | 'CYBERPUNK'
  | 'AMOLED_DARK'
  | 'GLASSMORPHISM'
  | 'PASTEL_DREAM'
  | 'MIDNIGHT_BLUE'
  | 'NEON_PURPLE'
  | 'MINIMAL_WHITE'
  | 'NATURE'
  | 'ANIME_INSPIRED';

export type MoodType =
  | 'HAPPY'
  | 'CHILL'
  | 'BUSY'
  | 'GAMING'
  | 'ROMANTIC'
  | 'FOCUS'
  | 'CREATIVE';

export type PresenceStatus = 'ONLINE' | 'AWAY' | 'BUSY' | 'INVISIBLE' | 'OFFLINE';

export interface UserProfile {
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  coverUrl: string | null;
  customStatus: string | null;
  presenceStatus: PresenceStatus;
  primaryColor: string;
  accentColor: string;
  profileFrame: string;
  badges: string[];
  xp: number;
  level: number;
  universePreset: string;
}

export interface UserTheme {
  preset: ThemePreset;
  primaryColor: string;
  accentColor: string;
  bubbleStyle: 'glass-glow' | 'neon-pill' | 'minimal-flat' | 'cyber-angled';
  backgroundStyle: 'cosmic-grid' | 'aurora-mesh' | 'starfield' | 'minimal-gradient';
  cursorStyle: 'neon-orb' | 'comet-trail' | 'minimal-ring' | 'system';
  messageAnimation: 'spring-glide' | 'fade-pop' | 'slide-warp' | 'none';
  soundEnabled: boolean;
  notificationSound?: 'vybe-chime' | 'crystal-ping' | 'synth-pulse';
  effectsEnabled: boolean;
  reducedMotion: boolean;
  unlockedThemes: string[];
}

export interface UserMood {
  currentMood: MoodType;
  customEmoji: string | null;
  customNote: string | null;
  autoAdjustTheme: boolean;
}

export interface PublicUser {
  id: string;
  email: string;
  username: string;
  role: string;
  emailVerified: boolean;
  profile: UserProfile | null;
  theme: UserTheme | null;
  mood: UserMood | null;
}

export interface DashboardBootstrap {
  stats: {
    totalFriends: number;
    onlineFriendsCount: number;
    unreadMessages: number;
    unreadNotifications: number;
    pendingFriendRequests: number;
    topStreak: number;
    achievementsCount: number;
    xp: number;
    level: number;
  };
  recentConversations: Array<{
    id: string;
    type: string;
    name: string;
    universeTheme: string;
    unreadCount: number;
    isPinned: boolean;
    isMuted: boolean;
    lastMessage: {
      id: string;
      content: string | null;
      type: string;
      createdAt: string;
      senderId: string;
    } | null;
    participants: Array<{
      id: string;
      username: string;
      displayName: string;
      avatarUrl: string | null;
      isOnline: boolean;
      moodEmoji: string;
    }>;
  }>;
  onlineFriends: Array<{
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
    customStatus: string | null;
    presenceStatus: PresenceStatus;
    mood: MoodType;
    moodEmoji: string;
    isOnline: boolean;
  }>;
  friends: Array<{
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
    customStatus: string | null;
    presenceStatus: PresenceStatus;
    mood: MoodType;
    moodEmoji: string;
    isOnline: boolean;
  }>;
  friendRequests: Array<{
    id: string;
    message: string | null;
    createdAt: string;
    sender: {
      id: string;
      username: string;
      displayName: string;
      avatarUrl: string | null;
    };
  }>;
  notifications: Array<{
    id: string;
    type: string;
    title: string;
    body: string;
    link: string | null;
    isRead: boolean;
    createdAt: string;
  }>;
  capabilities?: {
    emailVerification: boolean;
  };
}

export interface ActiveSessionItem {
  id: string;
  isCurrent: boolean;
  deviceName: string;
  browser: string;
  os: string;
  ipAddress: string;
  lastUsedAt: string;
  createdAt: string;
  expiresAt: string;
}

export interface LoginAttemptItem {
  id: string;
  ipAddress: string | null;
  userAgent: string | null;
  success: boolean;
  reason: string | null;
  createdAt: string;
}
