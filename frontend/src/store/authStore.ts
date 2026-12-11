import { create } from 'zustand';
import { applyThemeVariables } from '../config/themes';
import { registerAuthFailureHandler, setAccessTokenMemory } from '../services/api';
import { authApi } from '../services/authApi';
import { dashboardApi } from '../services/dashboardApi';
import { disconnectSocket } from '../services/socket';
import type {
  MoodType,
  PresenceStatus,
  PublicUser,
  ThemePreset,
  UserMood,
  UserTheme,
} from '../types/vybe';

export interface ProfileUpdatePayload {
  displayName?: string;
  bio?: string;
  customStatus?: string;
  presenceStatus?: PresenceStatus;
  primaryColor?: string;
  accentColor?: string;
  profileFrame?: string;
  universePreset?: string;
}

interface AuthState {
  user: PublicUser | null;
  isAuthenticated: boolean;
  isBootstrapping: boolean;
  previewPreset: ThemePreset;
  previewMood: MoodType;
  cursorStyle: UserTheme['cursorStyle'];
  reducedMotion: boolean;
  bootstrapSession: () => Promise<void>;
  setAuthSuccess: (accessToken: string, user: PublicUser) => void;
  logout: () => Promise<void>;
  setPreviewTheme: (preset: ThemePreset) => void;
  setPreviewMood: (mood: MoodType) => void;
  saveTheme: (patch: Partial<UserTheme>) => Promise<void>;
  saveMood: (patch: {
    currentMood: MoodType;
    customEmoji?: string;
    customNote?: string;
    autoAdjustTheme?: boolean;
  }) => Promise<void>;
  saveProfile: (patch: ProfileUpdatePayload) => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => {
  registerAuthFailureHandler(() => {
    setAccessTokenMemory(null);
    set({ user: null, isAuthenticated: false });
  });

  return {
    user: null,
    isAuthenticated: false,
    isBootstrapping: true,
    previewPreset: 'CYBERPUNK',
    previewMood: 'CHILL',
    cursorStyle: 'neon-orb',
    reducedMotion: false,

    bootstrapSession: async () => {
      try {
        const data = await authApi.refresh();
        setAccessTokenMemory(data.accessToken);
        applyThemeVariables(data.user.theme, data.user.mood);
        set({
          user: data.user,
          isAuthenticated: true,
          isBootstrapping: false,
          previewPreset: data.user.theme?.preset ?? 'CYBERPUNK',
          previewMood: data.user.mood?.currentMood ?? 'CHILL',
          cursorStyle: data.user.theme?.cursorStyle ?? 'neon-orb',
          reducedMotion: data.user.theme?.reducedMotion ?? false,
        });
      } catch {
        setAccessTokenMemory(null);
        applyThemeVariables({ preset: get().previewPreset }, { currentMood: get().previewMood, autoAdjustTheme: false });
        set({ user: null, isAuthenticated: false, isBootstrapping: false });
      }
    },

    setAuthSuccess: (accessToken, user) => {
      setAccessTokenMemory(accessToken);
      applyThemeVariables(user.theme, user.mood);
      set({
        user,
        isAuthenticated: true,
        isBootstrapping: false,
        previewPreset: user.theme?.preset ?? 'CYBERPUNK',
        previewMood: user.mood?.currentMood ?? 'CHILL',
        cursorStyle: user.theme?.cursorStyle ?? 'neon-orb',
        reducedMotion: user.theme?.reducedMotion ?? false,
      });
    },

    logout: async () => {
      try {
        await authApi.logout();
      } finally {
        disconnectSocket();
        setAccessTokenMemory(null);
        set({ user: null, isAuthenticated: false });
      }
    },

    setPreviewTheme: (preset) => {
      applyThemeVariables({ preset }, { currentMood: get().previewMood, autoAdjustTheme: false });
      set({ previewPreset: preset });
    },

    setPreviewMood: (mood) => {
      applyThemeVariables({ preset: get().previewPreset }, { currentMood: mood, autoAdjustTheme: true });
      set({ previewMood: mood });
    },

    saveTheme: async (patch) => {
      const currentUser = get().user;
      const updated = await dashboardApi.updateTheme(patch);
      if (currentUser) {
        const nextUser: PublicUser = { ...currentUser, theme: updated };
        applyThemeVariables(updated, currentUser.mood);
        set({
          user: nextUser,
          previewPreset: updated.preset,
          cursorStyle: updated.cursorStyle,
          reducedMotion: updated.reducedMotion,
        });
      }
    },

    saveMood: async (patch) => {
      const currentUser = get().user;
      const updated: UserMood = await dashboardApi.updateMood(patch);
      if (currentUser) {
        const nextUser: PublicUser = { ...currentUser, mood: updated };
        applyThemeVariables(currentUser.theme, updated);
        set({ user: nextUser, previewMood: updated.currentMood });
      }
    },

    saveProfile: async (patch) => {
      const currentUser = get().user;
      const updated = await dashboardApi.updateProfile(patch);
      if (currentUser) {
        set({ user: { ...currentUser, profile: updated } });
      }
    },
  };
});
