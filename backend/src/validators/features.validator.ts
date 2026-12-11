import { z } from 'zod';
import { moodTypeEnum } from './auth.validator';

export const aiConsentSchema = z.object({
  granted: z.boolean(),
});

export const aiAssistSchema = z.object({
  mode: z.enum(['grammar', 'rewrite', 'translate', 'smart_replies', 'starters']),
  text: z.string().trim().max(2000).optional(),
  tone: z.enum(['casual', 'friendly', 'professional', 'poetic']).optional().default('friendly'),
  targetLanguage: z.string().trim().min(2).max(40).optional().default('Spanish'),
  conversationId: z.string().min(1).optional(),
});

export const createStorySchema = z.object({
  caption: z.string().trim().min(1, 'Story caption is required').max(220),
  moodTag: moodTypeEnum.optional(),
  bgGradient: z
    .enum([
      'from-violet-600 to-cyan-500',
      'from-fuchsia-600 to-amber-500',
      'from-emerald-500 to-teal-600',
      'from-rose-500 to-indigo-600',
      'from-sky-500 to-blue-700',
    ])
    .optional()
    .default('from-violet-600 to-cyan-500'),
});

export const createPollSchema = z.object({
  question: z.string().trim().min(3, 'Poll question must be at least 3 characters').max(240),
  options: z
    .array(z.string().trim().min(1).max(120))
    .min(2, 'Provide at least 2 poll options')
    .max(6, 'At most 6 poll options are allowed'),
  allowMultiple: z.boolean().optional().default(false),
});

export const votePollSchema = z.object({
  optionId: z.string().min(1, 'Option ID is required'),
});
