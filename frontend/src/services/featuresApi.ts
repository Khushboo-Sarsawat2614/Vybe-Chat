import type { MoodType } from '../types/vybe';
import { api } from './api';

export interface StoryItem {
  id: string;
  userId: string;
  caption: string | null;
  moodTag: MoodType | null;
  bgGradient: string;
  expiresAt: string;
  createdAt: string;
  user: {
    id: string;
    username: string;
    profile: { displayName: string; avatarUrl: string | null } | null;
  };
}

export interface PollItem {
  id: string;
  conversationId: string;
  creatorId: string;
  question: string;
  allowMultiple: boolean;
  createdAt: string;
  creator: {
    id: string;
    username: string;
    profile: { displayName: string } | null;
  };
  options: Array<{
    id: string;
    label: string;
    order: number;
    votes: Array<{ userId: string }>;
  }>;
}

export interface GamificationOverview {
  xp: number;
  level: number;
  nextLevelXp: number;
  canClaimDailyReward: boolean;
  unlockedThemes: string[];
  unlockedAchievements: Array<{
    code: string;
    name: string;
    description: string;
    icon: string;
    xpReward: number;
    unlockedAt: string;
  }>;
  catalog: Array<{
    code: string;
    name: string;
    description: string;
    icon: string;
    xpReward: number;
    rarity: string;
    unlocked: boolean;
  }>;
  streaks: Array<{
    id: string;
    peerId: string;
    peerName: string;
    peerUsername: string;
    currentStreak: number;
    longestStreak: number;
  }>;
}

export const featuresApi = {
  // AI Assistant
  async getAiConsent(): Promise<{ consentGranted: boolean; externalProviderConfigured: boolean }> {
    const res = await api.get('/ai/consent');
    return res.data.data;
  },

  async setAiConsent(granted: boolean): Promise<{ consentGranted: boolean }> {
    const res = await api.post('/ai/consent', { granted });
    return res.data.data;
  },

  async whatDidIMiss(conversationId: string): Promise<{
    summary: string;
    messageCount: number;
    participants: string[];
    provider: string;
  }> {
    const res = await api.post(`/ai/conversations/${conversationId}/missed`);
    return res.data.data;
  },

  async aiAssist(payload: {
    mode: 'grammar' | 'rewrite' | 'translate' | 'smart_replies' | 'starters';
    text?: string;
    tone?: 'casual' | 'friendly' | 'professional' | 'poetic';
    targetLanguage?: string;
    conversationId?: string;
  }): Promise<{ result: string; suggestions: string[]; provider: string }> {
    const res = await api.post('/ai/assist', payload);
    return res.data.data;
  },

  // Stories
  async listStories(): Promise<StoryItem[]> {
    const res = await api.get('/features/stories');
    return res.data.data.stories;
  },

  async createStory(payload: {
    caption: string;
    moodTag?: MoodType;
    bgGradient?: string;
  }): Promise<StoryItem> {
    const res = await api.post('/features/stories', payload);
    return res.data.data.story;
  },

  async deleteStory(storyId: string): Promise<void> {
    await api.delete(`/features/stories/${storyId}`);
  },

  // Polls
  async listPolls(conversationId: string): Promise<PollItem[]> {
    const res = await api.get(`/features/conversations/${conversationId}/polls`);
    return res.data.data.polls;
  },

  async createPoll(
    conversationId: string,
    payload: { question: string; options: string[]; allowMultiple?: boolean },
  ): Promise<PollItem> {
    const res = await api.post(`/features/conversations/${conversationId}/polls`, payload);
    return res.data.data.poll;
  },

  async votePoll(pollId: string, optionId: string): Promise<PollItem> {
    const res = await api.post(`/features/polls/${pollId}/vote`, { optionId });
    return res.data.data.poll;
  },

  // Gamification
  async getGamification(): Promise<GamificationOverview> {
    const res = await api.get('/features/gamification');
    return res.data.data;
  },

  async claimDailyReward(): Promise<{
    rewardXp: number;
    xp: number;
    level: number;
    newlyUnlockedTheme: string | null;
  }> {
    const res = await api.post('/features/gamification/daily-claim');
    return res.data.data;
  },
};
