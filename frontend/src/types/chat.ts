import type { MoodType, PresenceStatus } from './vybe';

export interface FriendItem {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  customStatus: string | null;
  presenceStatus: PresenceStatus;
  mood: MoodType;
  moodEmoji: string;
  lastSeenAt: string | null;
  isOnline: boolean;
}

export interface IncomingFriendRequest {
  id: string;
  message: string | null;
  createdAt: string;
  sender: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
    customStatus: string | null;
  };
}

export interface OutgoingFriendRequest {
  id: string;
  message: string | null;
  createdAt: string;
  receiver: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
}

export interface BlockedUserItem {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  blockedAt: string;
}

export type UserSearchRelationship =
  | 'NONE'
  | 'FRIEND'
  | 'OUTGOING_PENDING'
  | 'INCOMING_PENDING'
  | 'BLOCKED_BY_ME';

export interface UserSearchItem {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  customStatus: string | null;
  moodEmoji: string;
  relationship: UserSearchRelationship;
  requestId: string | null;
}

export interface ConversationParticipant {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  customStatus: string | null;
  role: 'OWNER' | 'ADMIN' | 'MODERATOR' | 'MEMBER';
  mood: MoodType;
  moodEmoji: string;
  isOnline: boolean;
  lastSeenAt: string | null;
}

export interface ConversationSummary {
  id: string;
  type: 'DIRECT' | 'GROUP' | 'ROOM';
  name: string;
  description: string | null;
  universeTheme: string;
  isPrivate: boolean;
  inviteCode: string | null;
  myRole: 'OWNER' | 'ADMIN' | 'MODERATOR' | 'MEMBER';
  unreadCount: number;
  isPinned: boolean;
  isMuted: boolean;
  isArchived: boolean;
  lastMessageAt: string | null;
  lastMessage: {
    id: string;
    content: string | null;
    type: string;
    senderId: string;
    createdAt: string;
    isEdited: boolean;
  } | null;
  participants: ConversationParticipant[];
}

export interface DiscoverableRoom {
  id: string;
  name: string;
  description: string | null;
  universeTheme: string;
  memberCount: number;
  lastMessageAt: string | null;
}

export interface ChatMessage {
  id: string;
  clientNonce: string | null;
  conversationId: string;
  senderId: string;
  type: 'TEXT' | 'SYSTEM' | 'STICKER' | 'GIF';
  content: string | null;
  isPinned: boolean;
  isEdited: boolean;
  editedAt: string | null;
  deletedAt: string | null;
  effectTag: string | null;
  createdAt: string;
  sender: {
    id: string;
    username: string;
    profile: {
      displayName: string;
      avatarUrl: string | null;
      primaryColor: string;
    } | null;
    mood: {
      currentMood: MoodType;
      customEmoji: string | null;
    } | null;
  };
  replyTo?: {
    id: string;
    content: string | null;
    deletedAt: string | null;
    sender: {
      id: string;
      username: string;
      profile: { displayName: string } | null;
    };
  } | null;
  reactions: Array<{
    id: string;
    emoji: string;
    userId: string;
  }>;
  readReceipts: Array<{
    userId: string;
    readAt: string;
  }>;
  // Client-only optimistic state
  optimisticStatus?: 'sending' | 'failed';
}
