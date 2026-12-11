import type {
  ChatMessage,
  ConversationSummary,
  DiscoverableRoom,
} from '../types/chat';
import { api } from './api';

export const chatApi = {
  async listConversations(
    filter: 'all' | 'pinned' | 'archived' = 'all',
  ): Promise<ConversationSummary[]> {
    const res = await api.get<{
      success: boolean;
      data: { conversations: ConversationSummary[] };
    }>('/conversations', { params: { filter } });
    return res.data.data.conversations;
  },

  async discoverRooms(): Promise<DiscoverableRoom[]> {
    const res = await api.get<{
      success: boolean;
      data: { rooms: DiscoverableRoom[] };
    }>('/conversations/discover');
    return res.data.data.rooms;
  },

  async startDirect(targetUserId: string): Promise<string> {
    const res = await api.post<{
      success: boolean;
      data: { conversationId: string };
    }>('/conversations/direct', { targetUserId });
    return res.data.data.conversationId;
  },

  async createRoom(payload: {
    name: string;
    description?: string;
    type: 'GROUP' | 'ROOM';
    isPrivate: boolean;
    universeTheme: string;
    memberIds?: string[];
  }): Promise<{ id: string; name: string; inviteCode: string | null }> {
    const res = await api.post('/conversations/rooms', payload);
    return res.data.data.room;
  },

  async joinPublicRoom(conversationId: string): Promise<string> {
    const res = await api.post(`/conversations/${conversationId}/join`);
    return res.data.data.conversationId;
  },

  async joinByInviteCode(inviteCode: string): Promise<{ id: string; name: string }> {
    const res = await api.post('/conversations/rooms/join-code', { inviteCode });
    return res.data.data.room;
  },

  async inviteMembers(conversationId: string, userIds: string[]): Promise<void> {
    await api.post(`/conversations/${conversationId}/invite`, { userIds });
  },

  async leaveRoom(conversationId: string): Promise<void> {
    await api.post(`/conversations/${conversationId}/leave`);
  },

  async updatePreferences(
    conversationId: string,
    prefs: {
      isPinned?: boolean;
      isMuted?: boolean;
      isArchived?: boolean;
      universeTheme?: string;
    },
  ): Promise<void> {
    await api.patch(`/conversations/${conversationId}/preferences`, prefs);
  },

  async getMessages(
    conversationId: string,
    params?: { cursor?: string; limit?: number; search?: string },
  ): Promise<{ messages: ChatMessage[]; nextCursor: string | null; hasMore: boolean }> {
    const res = await api.get(`/conversations/${conversationId}/messages`, { params });
    return res.data.data;
  },

  async sendMessage(
    conversationId: string,
    payload: {
      content: string;
      type?: 'TEXT' | 'SYSTEM' | 'STICKER' | 'GIF';
      clientNonce?: string;
      replyToId?: string;
      effectTag?: 'hearts' | 'confetti' | 'sparkle';
    },
  ): Promise<{ message: ChatMessage; deduplicated: boolean }> {
    const res = await api.post(`/conversations/${conversationId}/messages`, payload);
    return res.data.data;
  },

  async editMessage(messageId: string, content: string): Promise<ChatMessage> {
    const res = await api.patch(`/conversations/messages/${messageId}`, { content });
    return res.data.data.message;
  },

  async deleteMessage(messageId: string): Promise<ChatMessage> {
    const res = await api.delete(`/conversations/messages/${messageId}`);
    return res.data.data.message;
  },

  async togglePinMessage(messageId: string): Promise<ChatMessage> {
    const res = await api.post(`/conversations/messages/${messageId}/pin`);
    return res.data.data.message;
  },

  async markRead(conversationId: string): Promise<void> {
    await api.post(`/conversations/${conversationId}/read`);
  },

  async toggleReaction(
    messageId: string,
    emoji: string,
  ): Promise<{
    messageId: string;
    conversationId: string;
    reactions: Array<{ id: string; emoji: string; userId: string }>;
    action: 'added' | 'removed';
  }> {
    const res = await api.post(`/conversations/messages/${messageId}/reactions`, { emoji });
    return res.data.data;
  },
};
