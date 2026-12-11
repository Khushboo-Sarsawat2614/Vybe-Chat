import { z } from 'zod';

export const createUserReportSchema = z.object({
  reportedUserId: z.string().min(1, 'Target user is required'),
  reason: z.string().trim().min(3, 'Reason is required').max(120),
  details: z.string().trim().max(1000).optional(),
});

export const updateUserStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED', 'DEACTIVATED']),
  reason: z.string().trim().max(240).optional(),
});

export const resolveReportSchema = z.object({
  status: z.enum(['UNDER_REVIEW', 'RESOLVED', 'DISMISSED']),
});

export const registerDeviceKeySchema = z.object({
  publicKey: z.string().trim().min(32, 'Invalid ECDH public key').max(1024),
});
