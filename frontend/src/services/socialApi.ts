import type {
  BlockedUserItem,
  FriendItem,
  IncomingFriendRequest,
  OutgoingFriendRequest,
  UserSearchItem,
} from '../types/chat';
import { api } from './api';

export const socialApi = {
  async listFriends(): Promise<{
    friends: FriendItem[];
    incomingRequests: IncomingFriendRequest[];
    outgoingRequests: OutgoingFriendRequest[];
    blockedUserIds: string[];
    blockedUsers: BlockedUserItem[];
  }> {
    const res = await api.get('/social/friends');
    return res.data.data;
  },

  async searchUsers(q: string): Promise<UserSearchItem[]> {
    const res = await api.get('/social/search', { params: { q } });
    return res.data.data.users;
  },

  async sendFriendRequest(targetUsername: string, message?: string): Promise<void> {
    await api.post('/social/friends/request', { targetUsername, message });
  },

  async respondFriendRequest(requestId: string, action: 'ACCEPT' | 'DECLINE'): Promise<void> {
    await api.post(`/social/friends/requests/${requestId}/respond`, { action });
  },

  async cancelFriendRequest(requestId: string): Promise<void> {
    await api.delete(`/social/friends/requests/${requestId}`);
  },

  async removeFriend(friendId: string): Promise<void> {
    await api.delete(`/social/friends/${friendId}`);
  },

  async blockUser(targetUserId: string, reason?: string): Promise<void> {
    await api.post('/social/block', { targetUserId, reason });
  },

  async unblockUser(userId: string): Promise<void> {
    await api.delete(`/social/block/${userId}`);
  },

  async reportUser(reportedUserId: string, reason: string, details?: string): Promise<void> {
    await api.post('/social/reports', { reportedUserId, reason, details });
  },
};
