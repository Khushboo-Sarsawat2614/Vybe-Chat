import { z } from 'zod';

export const sendFriendRequestSchema = z.object({
  targetUsername: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'Username must be at least 3 characters')
    .max(24),
  message: z.string().trim().max(180).optional(),
});

export const respondFriendRequestSchema = z.object({
  action: z.enum(['ACCEPT', 'DECLINE']),
});

export const blockUserSchema = z.object({
  targetUserId: z.string().min(1),
  reason: z.string().trim().max(200).optional(),
});

export const createDirectConversationSchema = z.object({
  targetUserId: z.string().min(1, 'Target user is required'),
});

export const createRoomSchema = z.object({
  name: z.string().trim().min(2, 'Room name must be at least 2 characters').max(80),
  description: z.string().trim().max(300).optional(),
  type: z.enum(['GROUP', 'ROOM']).default('ROOM'),
  isPrivate: z.boolean().default(true),
  universeTheme: z
    .enum(['aurora-nebula', 'cyber-tokyo', 'bioluminescent-forest', 'zen-cloud', 'synthwave-grid'])
    .default('aurora-nebula'),
  memberIds: z.array(z.string().min(1)).max(50).optional().default([]),
});

export const joinRoomByCodeSchema = z.object({
  inviteCode: z.string().trim().min(4, 'Invalid invite code').max(32),
});

export const inviteToRoomSchema = z.object({
  userIds: z.array(z.string().min(1)).min(1).max(25),
});

export const updateConversationPrefsSchema = z.object({
  isPinned: z.boolean().optional(),
  isMuted: z.boolean().optional(),
  isArchived: z.boolean().optional(),
  universeTheme: z
    .enum(['aurora-nebula', 'cyber-tokyo', 'bioluminescent-forest', 'zen-cloud', 'synthwave-grid'])
    .optional(),
});

export const sendMessageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty')
    .max(4000, 'Message exceeds 4000 characters'),
  type: z.enum(['TEXT', 'SYSTEM', 'STICKER', 'GIF']).default('TEXT'),
  clientNonce: z.string().trim().min(6).max(64).optional(),
  replyToId: z.string().min(1).optional(),
  forwardedFromId: z.string().min(1).optional(),
  effectTag: z.enum(['hearts', 'confetti', 'sparkle']).optional(),
});

export const editMessageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty')
    .max(4000, 'Message exceeds 4000 characters'),
});

export const toggleReactionSchema = z.object({
  emoji: z.string().trim().min(1, 'Emoji is required').max(16, 'Invalid emoji'),
});
