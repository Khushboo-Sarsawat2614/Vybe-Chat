import type {
  DashboardBootstrap,
  MoodType,
  PresenceStatus,
  ThemePreset,
  UserMood,
  UserProfile,
  UserTheme,
} from '../types/vybe';
import { api } from './api';

export const dashboardApi = {
  async getBootstrap(): Promise<DashboardBootstrap> {
    const res = await api.get<{ success: boolean; data: DashboardBootstrap }>(
      '/dashboard/bootstrap',
    );
    return res.data.data;
  },

  async updateTheme(payload: Partial<UserTheme> & { preset?: ThemePreset }): Promise<UserTheme> {
    const res = await api.patch<{ success: boolean; data: { theme: UserTheme } }>(
      '/dashboard/theme',
      payload,
    );
    return res.data.data.theme;
  },

  async updateMood(payload: {
    currentMood: MoodType;
    customEmoji?: string;
    customNote?: string;
    autoAdjustTheme?: boolean;
  }): Promise<UserMood> {
    const res = await api.patch<{ success: boolean; data: { mood: UserMood } }>(
      '/dashboard/mood',
      payload,
    );
    return res.data.data.mood;
  },

  async updateProfile(payload: {
    displayName?: string;
    bio?: string;
    customStatus?: string;
    presenceStatus?: PresenceStatus;
    primaryColor?: string;
    accentColor?: string;
    profileFrame?: string;
    universePreset?: string;
  }): Promise<UserProfile> {
    const res = await api.patch<{ success: boolean; data: { profile: UserProfile } }>(
      '/dashboard/profile',
      payload,
    );
    return res.data.data.profile;
  },

  async markNotificationsRead(notificationId?: string): Promise<void> {
    await api.post('/dashboard/notifications/read', { notificationId });
  },

  async search(query: string): Promise<{
    users: Array<{
      id: string;
      username: string;
      profile: { displayName: string; avatarUrl: string | null; customStatus: string | null } | null;
      mood: { currentMood: MoodType; customEmoji: string | null } | null;
    }>;
    conversations: Array<{
      id: string;
      name: string | null;
      type: string;
      universeTheme: string;
    }>;
  }> {
    const res = await api.get('/dashboard/search', { params: { q: query } });
    return res.data.data;
  },
};
