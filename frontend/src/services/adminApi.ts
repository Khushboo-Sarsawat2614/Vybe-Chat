import { api } from './api';

export interface AdminOverview {
  metrics: {
    totalUsers: number;
    suspendedUsers: number;
    onlineUsers: number;
    totalMessages: number;
    messages24h: number;
    totalRooms: number;
    openReports: number;
  };
  health: {
    postgres: 'healthy' | 'down';
    redis: 'healthy' | 'degraded';
    uptimeSec: number;
    memoryMb: number;
  };
  rateLimitHits: Record<string, number>;
}

export interface AdminUserRow {
  id: string;
  email: string;
  username: string;
  role: 'USER' | 'MODERATOR' | 'ADMIN';
  status: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';
  emailVerified: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  profile: { displayName: string; xp: number; level: number } | null;
}

export interface AdminReportRow {
  id: string;
  reason: string;
  details: string | null;
  status: 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED';
  createdAt: string;
  reporter: { id: string; username: string };
  reportedUser: { id: string; username: string; status: string };
}

export interface AdminRoomRow {
  id: string;
  name: string | null;
  type: string;
  isPrivate: boolean;
  universeTheme: string;
  createdAt: string;
  _count: { members: number; messages: number };
}

export interface AdminAuditRow {
  id: string;
  action: string;
  target: string | null;
  ipAddress: string | null;
  createdAt: string;
  actor: { id: string; username: string; role: string } | null;
}

export const adminApi = {
  async getOverview(): Promise<AdminOverview> {
    const res = await api.get('/admin/overview');
    return res.data.data;
  },

  async listUsers(search?: string): Promise<AdminUserRow[]> {
    const res = await api.get('/admin/users', { params: search ? { search } : undefined });
    return res.data.data.users;
  },

  async updateUserStatus(
    userId: string,
    status: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED',
    reason?: string,
  ): Promise<void> {
    await api.patch(`/admin/users/${userId}/status`, { status, reason });
  },

  async listReports(): Promise<AdminReportRow[]> {
    const res = await api.get('/admin/reports');
    return res.data.data.reports;
  },

  async resolveReport(
    reportId: string,
    status: 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED',
  ): Promise<void> {
    await api.patch(`/admin/reports/${reportId}`, { status });
  },

  async listRooms(): Promise<AdminRoomRow[]> {
    const res = await api.get('/admin/rooms');
    return res.data.data.rooms;
  },

  async listAuditLogs(): Promise<AdminAuditRow[]> {
    const res = await api.get('/admin/audit-logs');
    return res.data.data.logs;
  },
};
