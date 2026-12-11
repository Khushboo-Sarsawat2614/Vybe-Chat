import { z } from 'zod';

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/[A-Z]/, 'Password must include at least one uppercase letter')
  .regex(/[a-z]/, 'Password must include at least one lowercase letter')
  .regex(/[0-9]/, 'Password must include at least one number');

export const signupSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address'),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'Username must be at least 3 characters')
    .max(24, 'Username must be at most 24 characters')
    .regex(/^[a-z0-9_]+$/, 'Username can only contain lowercase letters, numbers, and underscores'),
  displayName: z
    .string()
    .trim()
    .min(2, 'Display name must be at least 2 characters')
    .max(40, 'Display name must be at most 40 characters'),
  password: passwordSchema,
  rememberMe: z.boolean().optional().default(true),
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'Email or username is required'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional().default(false),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address'),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(16, 'Invalid reset token'),
  password: passwordSchema,
});

export const verifyEmailSchema = z.object({
  token: z.string().min(16, 'Invalid verification token'),
});

export const themePresetEnum = z.enum([
  'CYBERPUNK',
  'AMOLED_DARK',
  'GLASSMORPHISM',
  'PASTEL_DREAM',
  'MIDNIGHT_BLUE',
  'NEON_PURPLE',
  'MINIMAL_WHITE',
  'NATURE',
  'ANIME_INSPIRED',
]);

export const moodTypeEnum = z.enum([
  'HAPPY',
  'CHILL',
  'BUSY',
  'GAMING',
  'ROMANTIC',
  'FOCUS',
  'CREATIVE',
]);

export const presenceStatusEnum = z.enum(['ONLINE', 'AWAY', 'BUSY', 'INVISIBLE', 'OFFLINE']);

const hexColorSchema = z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid hex color');

export const updateThemeSchema = z.object({
  preset: themePresetEnum.optional(),
  primaryColor: hexColorSchema.optional(),
  accentColor: hexColorSchema.optional(),
  bubbleStyle: z.enum(['glass-glow', 'neon-pill', 'minimal-flat', 'cyber-angled']).optional(),
  backgroundStyle: z.enum(['cosmic-grid', 'aurora-mesh', 'starfield', 'minimal-gradient']).optional(),
  cursorStyle: z.enum(['neon-orb', 'comet-trail', 'minimal-ring', 'system']).optional(),
  messageAnimation: z.enum(['spring-glide', 'fade-pop', 'slide-warp', 'none']).optional(),
  soundEnabled: z.boolean().optional(),
  notificationSound: z.enum(['vybe-chime', 'crystal-ping', 'synth-pulse']).optional(),
  effectsEnabled: z.boolean().optional(),
  reducedMotion: z.boolean().optional(),
});

export const updateMoodSchema = z.object({
  currentMood: moodTypeEnum,
  customEmoji: z.string().trim().max(8).optional(),
  customNote: z.string().trim().max(80).optional(),
  autoAdjustTheme: z.boolean().optional(),
});

export const updateProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(40).optional(),
  bio: z.string().trim().max(300).optional(),
  customStatus: z.string().trim().max(100).optional(),
  presenceStatus: presenceStatusEnum.optional(),
  primaryColor: hexColorSchema.optional(),
  accentColor: hexColorSchema.optional(),
  profileFrame: z
    .enum(['neon-pulse', 'aurora-halo', 'cyber-prism', 'sakura-glow', 'emerald-ring'])
    .optional(),
  universePreset: z
    .enum(['aurora-nebula', 'cyber-tokyo', 'bioluminescent-forest', 'zen-cloud', 'synthwave-grid'])
    .optional(),
});
