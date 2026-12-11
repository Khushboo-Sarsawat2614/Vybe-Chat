import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

// Load workspace root .env then backend/.env if present
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_NAME: z.string().default('VYBE'),
  PORT: z.coerce.number().int().positive().default(4000),
  FRONTEND_URL: z.string().url().default('http://localhost:5173'),
  CORS_ORIGINS: z.string().default('http://localhost:5173,http://localhost:3000'),
  DATABASE_URL: z
    .string()
    .min(1)
    .default('postgresql://vybe:vybe_dev_password@localhost:5432/vybe_db?schema=public'),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  REDIS_OPTIONAL: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  JWT_ACCESS_SECRET: z
    .string()
    .min(32)
    .default('vybe_dev_access_secret_key_change_in_production_64_chars_min_12345'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(32)
    .default('vybe_dev_refresh_secret_key_change_in_production_64_chars_min_67890'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_DAYS: z.coerce.number().int().min(1).max(90).default(7),
  COOKIE_SECRET: z.string().min(16).default('vybe_dev_cookie_secret_change_me'),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(''),
  GOOGLE_CALLBACK_URL: z
    .string()
    .optional()
    .default('http://localhost:4000/api/v1/auth/google/callback'),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().optional().default(587),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  SMTP_FROM: z.string().optional().default('VYBE <noreply@vybe.app>'),
  OPENAI_API_KEY: z.string().optional().default(''),
  GEMINI_API_KEY: z.string().optional().default(''),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

if (parsed.data.NODE_ENV === 'production') {
  const devMarkers = ['vybe_dev_', 'replace_with_'];
  for (const marker of devMarkers) {
    if (
      parsed.data.JWT_ACCESS_SECRET.includes(marker) ||
      parsed.data.JWT_REFRESH_SECRET.includes(marker)
    ) {
      console.error('❌ Production environment requires secure JWT secrets.');
      process.exit(1);
    }
  }
}

export const env = {
  ...parsed.data,
  corsOrigins: parsed.data.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  isProduction: parsed.data.NODE_ENV === 'production',
  isTest: parsed.data.NODE_ENV === 'test',
  googleOAuthEnabled: Boolean(
    parsed.data.GOOGLE_CLIENT_ID && parsed.data.GOOGLE_CLIENT_SECRET,
  ),
  smtpEnabled: Boolean(
    parsed.data.SMTP_HOST && parsed.data.SMTP_USER && parsed.data.SMTP_PASS,
  ),
};
