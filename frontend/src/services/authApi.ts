import type { ActiveSessionItem, LoginAttemptItem, PublicUser } from '../types/vybe';
import { api } from './api';

interface AuthResponse {
  success: boolean;
  data: {
    accessToken: string;
    user: PublicUser;
  };
}

export const authApi = {
  async getProviders(): Promise<{ google: boolean }> {
    const res = await api.get<{ success: boolean; data: { google: boolean } }>('/auth/providers');
    return res.data.data;
  },

  async signup(payload: {
    email: string;
    username: string;
    displayName: string;
    password: string;
    rememberMe: boolean;
  }) {
    const res = await api.post<AuthResponse>('/auth/signup', payload);
    return res.data.data;
  },

  async login(payload: { identifier: string; password: string; rememberMe: boolean }) {
    const res = await api.post<AuthResponse>('/auth/login', payload);
    return res.data.data;
  },

  async refresh() {
    const res = await api.post<AuthResponse>('/auth/refresh');
    return res.data.data;
  },

  async logout() {
    await api.post('/auth/logout');
  },

  async me(): Promise<PublicUser> {
    const res = await api.get<{ success: boolean; data: { user: PublicUser } }>('/auth/me');
    return res.data.data.user;
  },

  async forgotPassword(email: string): Promise<string> {
    const res = await api.post<{ success: boolean; message: string }>('/auth/forgot-password', {
      email,
    });
    return res.data.message;
  },

  async resetPassword(token: string, password: string): Promise<string> {
    const res = await api.post<{ success: boolean; message: string }>('/auth/reset-password', {
      token,
      password,
    });
    return res.data.message;
  },

  async verifyEmail(token: string): Promise<string> {
    const res = await api.post<{ success: boolean; message: string }>('/auth/verify-email', {
      token,
    });
    return res.data.message;
  },

  async resendVerification(): Promise<string> {
    const res = await api.post<{ success: boolean; message: string }>('/auth/resend-verification');
    return res.data.message;
  },

  async getSessions(): Promise<{
    sessions: ActiveSessionItem[];
    loginAttempts: LoginAttemptItem[];
  }> {
    const res = await api.get<{
      success: boolean;
      data: { sessions: ActiveSessionItem[]; loginAttempts: LoginAttemptItem[] };
    }>('/auth/sessions');
    return res.data.data;
  },

  async revokeSession(sessionId: string): Promise<void> {
    await api.delete(`/auth/sessions/${sessionId}`);
  },
};
