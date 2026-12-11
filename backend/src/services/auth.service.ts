import crypto from 'crypto';
import { prisma } from '../config/database';
import { env } from '../config/env';
import {
  generateRandomToken,
  hashPassword,
  sanitizePlainText,
  sha256,
  signAccessToken,
  signRefreshToken,
  verifyPassword,
  verifyRefreshToken,
} from '../utils/crypto';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from '../utils/errors';
import { sendPasswordResetEmail, sendVerificationEmail } from '../utils/mailer';

export interface RequestContext {
  ipAddress?: string;
  userAgent?: string;
}

export interface AuthTokensResult {
  accessToken: string;
  refreshToken: string;
  rememberMe: boolean;
  expiresAt: Date;
  user: PublicUserPayload;
}

export interface PublicUserPayload {
  id: string;
  email: string;
  username: string;
  role: string;
  emailVerified: boolean;
  profile: {
    displayName: string;
    bio: string | null;
    avatarUrl: string | null;
    coverUrl: string | null;
    customStatus: string | null;
    presenceStatus: string;
    primaryColor: string;
    accentColor: string;
    profileFrame: string;
    badges: string[];
    xp: number;
    level: number;
    universePreset: string;
  } | null;
  theme: {
    preset: string;
    primaryColor: string;
    accentColor: string;
    bubbleStyle: string;
    backgroundStyle: string;
    cursorStyle: string;
    messageAnimation: string;
    soundEnabled: boolean;
    effectsEnabled: boolean;
    reducedMotion: boolean;
    unlockedThemes: string[];
  } | null;
  mood: {
    currentMood: string;
    customEmoji: string | null;
    customNote: string | null;
    autoAdjustTheme: boolean;
  } | null;
}

const USER_PUBLIC_INCLUDE = {
  profile: true,
  theme: true,
  mood: true,
} as const;

function toPublicUser(user: {
  id: string;
  email: string;
  username: string;
  role: string;
  emailVerified: boolean;
  profile: PublicUserPayload['profile'];
  theme: PublicUserPayload['theme'];
  mood: PublicUserPayload['mood'];
}): PublicUserPayload {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    role: user.role,
    emailVerified: user.emailVerified,
    profile: user.profile,
    theme: user.theme,
    mood: user.mood,
  };
}

function parseDeviceMeta(userAgent = ''): { deviceName: string; browser: string; os: string } {
  let browser = 'Web Browser';
  if (userAgent.includes('Edg/')) browser = 'Microsoft Edge';
  else if (userAgent.includes('Chrome/')) browser = 'Chrome';
  else if (userAgent.includes('Firefox/')) browser = 'Firefox';
  else if (userAgent.includes('Safari/') && !userAgent.includes('Chrome/')) browser = 'Safari';

  let os = 'Unknown OS';
  if (userAgent.includes('Windows')) os = 'Windows';
  else if (userAgent.includes('Mac OS')) os = 'macOS';
  else if (userAgent.includes('Android')) os = 'Android';
  else if (userAgent.includes('iPhone') || userAgent.includes('iPad')) os = 'iOS';
  else if (userAgent.includes('Linux')) os = 'Linux';

  return {
    deviceName: `${browser} on ${os}`,
    browser,
    os,
  };
}

function getRefreshExpiryDate(rememberMe: boolean): Date {
  const days = rememberMe ? Math.max(env.JWT_REFRESH_EXPIRES_DAYS, 30) : env.JWT_REFRESH_EXPIRES_DAYS;
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

async function createDeviceAndSession(
  userId: string,
  role: string,
  tokenVersion: number,
  rememberMe: boolean,
  ctx: RequestContext,
) {
  const ua = ctx.userAgent || 'Unknown';
  const fingerprint = sha256(`${ua}:${ctx.ipAddress || 'local'}`).slice(0, 32);
  const meta = parseDeviceMeta(ua);
  const expiresAt = getRefreshExpiryDate(rememberMe);
  const familyId = crypto.randomUUID();
  const jti = generateRandomToken(16);

  const device = await prisma.device.upsert({
    where: {
      userId_deviceFingerprint: {
        userId,
        deviceFingerprint: fingerprint,
      },
    },
    update: {
      ipAddress: ctx.ipAddress,
      lastActiveAt: new Date(),
      deviceName: meta.deviceName,
      browser: meta.browser,
      os: meta.os,
    },
    create: {
      userId,
      deviceFingerprint: fingerprint,
      deviceName: meta.deviceName,
      deviceType: meta.os === 'Android' || meta.os === 'iOS' ? 'mobile' : 'web',
      browser: meta.browser,
      os: meta.os,
      ipAddress: ctx.ipAddress,
    },
  });

  // Pre-generate session ID so refresh token payload and DB record match
  const sessionId = crypto.randomUUID();
  const refreshToken = signRefreshToken(
    { sub: userId, sessionId, familyId, jti },
    rememberMe,
  );

  await prisma.session.create({
    data: {
      id: sessionId,
      userId,
      deviceId: device.id,
      refreshTokenHash: sha256(refreshToken),
      familyId,
      ipAddress: ctx.ipAddress,
      userAgent: ua.slice(0, 250),
      rememberMe,
      expiresAt,
    },
  });

  const accessToken = signAccessToken({
    sub: userId,
    role,
    tokenVersion,
    sessionId,
  });

  return { accessToken, refreshToken, expiresAt };
}

export async function signup(
  input: {
    email: string;
    username: string;
    displayName: string;
    password: string;
    rememberMe: boolean;
  },
  ctx: RequestContext,
): Promise<AuthTokensResult> {
  const email = input.email.toLowerCase();
  const username = input.username.toLowerCase();
  const displayName = sanitizePlainText(input.displayName);

  const existing = await prisma.user.findFirst({
    where: { OR: [{ email }, { username }] },
    select: { email: true, username: true },
  });

  if (existing) {
    if (existing.email === email) {
      throw new ConflictError('An account with this email already exists');
    }
    throw new ConflictError('This username is already taken');
  }

  const passwordHash = await hashPassword(input.password);
  const rawVerifyToken = generateRandomToken(32);

  const createdUser = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email,
        username,
        passwordHash,
        lastLoginAt: new Date(),
        lastSeenAt: new Date(),
        profile: {
          create: {
            displayName,
            bio: 'Exploring the VYBE universe.',
            customStatus: 'Just arrived in VYBE ✨',
            badges: ['early-explorer'],
            xp: 50,
            level: 1,
          },
        },
        theme: {
          create: {
            preset: 'CYBERPUNK',
            primaryColor: '#7C3AED',
            accentColor: '#06B6D4',
          },
        },
        mood: {
          create: {
            currentMood: 'CHILL',
            customEmoji: '✨',
            customNote: 'Exploring new frequencies',
          },
        },
        verificationTokens: {
          create: {
            purpose: 'EMAIL_VERIFICATION',
            tokenHash: sha256(rawVerifyToken),
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          },
        },
        notifications: {
          create: {
            type: 'SYSTEM',
            title: 'Welcome to VYBE',
            body: 'Your digital universe is ready. Customize your mood, theme, and space!',
            link: '/dashboard?tab=customize',
          },
        },
      },
      include: USER_PUBLIC_INCLUDE,
    });

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: 'USER_SIGNUP',
        ipAddress: ctx.ipAddress,
        metadata: { username },
      },
    });

    return user;
  });

  await sendVerificationEmail(email, rawVerifyToken).catch(() => undefined);

  const tokens = await createDeviceAndSession(
    createdUser.id,
    createdUser.role,
    createdUser.tokenVersion,
    input.rememberMe,
    ctx,
  );

  return {
    ...tokens,
    rememberMe: input.rememberMe,
    user: toPublicUser(createdUser),
  };
}

export async function login(
  input: { identifier: string; password: string; rememberMe: boolean },
  ctx: RequestContext,
): Promise<AuthTokensResult> {
  const normalized = input.identifier.trim().toLowerCase();

  const user = await prisma.user.findFirst({
    where: {
      OR: [{ email: normalized }, { username: normalized }],
    },
    include: USER_PUBLIC_INCLUDE,
  });

  if (!user || !user.passwordHash) {
    await prisma.loginAttempt.create({
      data: {
        email: normalized,
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent?.slice(0, 250),
        success: false,
        reason: 'INVALID_CREDENTIALS',
      },
    });
    throw new UnauthorizedError('Invalid email/username or password');
  }

  if (user.status !== 'ACTIVE') {
    throw new ForbiddenError('This account has been suspended or deactivated');
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    const minutesLeft = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
    throw new ForbiddenError(
      `Account temporarily locked due to failed attempts. Try again in ${minutesLeft} minute(s).`,
    );
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    const nextAttempts = user.failedLoginAttempts + 1;
    const shouldLock = nextAttempts >= 5;
    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: shouldLock ? 0 : nextAttempts,
          lockedUntil: shouldLock ? new Date(Date.now() + 15 * 60 * 1000) : null,
        },
      }),
      prisma.loginAttempt.create({
        data: {
          userId: user.id,
          email: user.email,
          ipAddress: ctx.ipAddress,
          userAgent: ctx.userAgent?.slice(0, 250),
          success: false,
          reason: shouldLock ? 'LOCKED_OUT' : 'WRONG_PASSWORD',
        },
      }),
    ]);
    throw new UnauthorizedError('Invalid email/username or password');
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
        lastSeenAt: new Date(),
      },
    }),
    prisma.loginAttempt.create({
      data: {
        userId: user.id,
        email: user.email,
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent?.slice(0, 250),
        success: true,
      },
    }),
  ]);

  const tokens = await createDeviceAndSession(
    user.id,
    user.role,
    user.tokenVersion,
    input.rememberMe,
    ctx,
  );

  return {
    ...tokens,
    rememberMe: input.rememberMe,
    user: toPublicUser(user),
  };
}

export async function refreshSession(
  rawRefreshToken: string,
  ctx: RequestContext,
): Promise<AuthTokensResult> {
  if (!rawRefreshToken) {
    throw new UnauthorizedError('Missing refresh token');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(rawRefreshToken);
  } catch {
    throw new UnauthorizedError('Invalid or expired refresh token');
  }

  const tokenHash = sha256(rawRefreshToken);
  const existingSession = await prisma.session.findUnique({
    where: { id: decoded.sessionId },
    include: { user: { include: USER_PUBLIC_INCLUDE } },
  });

  if (!existingSession || existingSession.user.status !== 'ACTIVE') {
    throw new UnauthorizedError('Session not found');
  }

  // Reuse detection: if a previously rotated/revoked token is replayed, revoke entire token family
  if (existingSession.revokedAt || existingSession.refreshTokenHash !== tokenHash) {
    await prisma.session.updateMany({
      where: { familyId: existingSession.familyId, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: 'TOKEN_REUSE_DETECTED' },
    });
    throw new UnauthorizedError('Session security alert: refresh token reuse detected');
  }

  if (existingSession.expiresAt <= new Date()) {
    throw new UnauthorizedError('Refresh token expired');
  }

  const nextExpiresAt = getRefreshExpiryDate(existingSession.rememberMe);
  const nextSessionId = crypto.randomUUID();
  const nextRefreshToken = signRefreshToken(
    {
      sub: existingSession.userId,
      sessionId: nextSessionId,
      familyId: existingSession.familyId,
      jti: generateRandomToken(16),
    },
    existingSession.rememberMe,
  );

  await prisma.$transaction([
    prisma.session.update({
      where: { id: existingSession.id },
      data: { revokedAt: new Date(), revokedReason: 'ROTATED', lastUsedAt: new Date() },
    }),
    prisma.session.create({
      data: {
        id: nextSessionId,
        userId: existingSession.userId,
        deviceId: existingSession.deviceId,
        refreshTokenHash: sha256(nextRefreshToken),
        familyId: existingSession.familyId,
        ipAddress: ctx.ipAddress,
        userAgent: (ctx.userAgent || existingSession.userAgent || '').slice(0, 250),
        rememberMe: existingSession.rememberMe,
        expiresAt: nextExpiresAt,
      },
    }),
  ]);

  const accessToken = signAccessToken({
    sub: existingSession.userId,
    role: existingSession.user.role,
    tokenVersion: existingSession.user.tokenVersion,
    sessionId: nextSessionId,
  });

  return {
    accessToken,
    refreshToken: nextRefreshToken,
    rememberMe: existingSession.rememberMe,
    expiresAt: nextExpiresAt,
    user: toPublicUser(existingSession.user),
  };
}

export async function logoutSession(sessionId: string, userId: string): Promise<void> {
  await prisma.session.updateMany({
    where: { id: sessionId, userId, revokedAt: null },
    data: { revokedAt: new Date(), revokedReason: 'USER_LOGOUT' },
  });
}

export async function getCurrentUser(userId: string): Promise<PublicUserPayload> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: USER_PUBLIC_INCLUDE,
  });
  if (!user) throw new NotFoundError('User not found');
  return toPublicUser(user);
}

export async function verifyEmail(rawToken: string): Promise<void> {
  const tokenHash = sha256(rawToken);
  const record = await prisma.verificationToken.findUnique({
    where: { tokenHash },
  });

  if (!record || record.purpose !== 'EMAIL_VERIFICATION' || record.usedAt || record.expiresAt <= new Date()) {
    throw new BadRequestError('Verification link is invalid or has expired');
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: { emailVerified: true, emailVerifiedAt: new Date() },
    }),
    prisma.verificationToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
  ]);
}

export async function resendVerification(userId: string): Promise<void> {
  if (!env.smtpEnabled) {
    throw new BadRequestError('Email delivery is not configured on the server');
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, emailVerified: true },
  });
  if (!user) throw new NotFoundError('User not found');
  if (user.emailVerified) {
    throw new BadRequestError('Email is already verified');
  }

  const rawToken = generateRandomToken(32);
  await prisma.verificationToken.create({
    data: {
      userId: user.id,
      purpose: 'EMAIL_VERIFICATION',
      tokenHash: sha256(rawToken),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  });

  await sendVerificationEmail(user.email, rawToken);
}

export async function requestPasswordReset(email: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    select: { id: true, email: true, status: true },
  });

  // Always succeed silently to prevent account enumeration
  if (!user || user.status !== 'ACTIVE') {
    return;
  }

  const rawToken = generateRandomToken(32);
  await prisma.verificationToken.create({
    data: {
      userId: user.id,
      purpose: 'PASSWORD_RESET',
      tokenHash: sha256(rawToken),
      expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    },
  });

  await sendPasswordResetEmail(user.email, rawToken);
}

export async function resetPassword(rawToken: string, newPassword: string): Promise<void> {
  const tokenHash = sha256(rawToken);
  const record = await prisma.verificationToken.findUnique({
    where: { tokenHash },
  });

  if (!record || record.purpose !== 'PASSWORD_RESET' || record.usedAt || record.expiresAt <= new Date()) {
    throw new BadRequestError('Password reset link is invalid or has expired');
  }

  const passwordHash = await hashPassword(newPassword);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: {
        passwordHash,
        tokenVersion: { increment: 1 },
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    }),
    prisma.verificationToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    prisma.session.updateMany({
      where: { userId: record.userId, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: 'PASSWORD_RESET' },
    }),
  ]);
}

export async function getSessionsAndActivity(userId: string, currentSessionId: string) {
  const [sessions, loginAttempts] = await Promise.all([
    prisma.session.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      include: { device: true },
      orderBy: { lastUsedAt: 'desc' },
    }),
    prisma.loginAttempt.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: {
        id: true,
        ipAddress: true,
        userAgent: true,
        success: true,
        reason: true,
        createdAt: true,
      },
    }),
  ]);

  return {
    sessions: sessions.map((s) => ({
      id: s.id,
      isCurrent: s.id === currentSessionId,
      deviceName: s.device?.deviceName || 'Web Session',
      browser: s.device?.browser || 'Browser',
      os: s.device?.os || 'Unknown',
      ipAddress: s.ipAddress || 'Unknown',
      lastUsedAt: s.lastUsedAt,
      createdAt: s.createdAt,
      expiresAt: s.expiresAt,
    })),
    loginAttempts,
  };
}

export async function revokeUserSession(userId: string, targetSessionId: string): Promise<void> {
  const session = await prisma.session.findFirst({
    where: { id: targetSessionId, userId, revokedAt: null },
  });
  if (!session) {
    throw new NotFoundError('Active session not found');
  }

  await prisma.session.update({
    where: { id: targetSessionId },
    data: { revokedAt: new Date(), revokedReason: 'REVOKED_BY_USER' },
  });
}

export async function registerDevicePublicKey(
  userId: string,
  sessionId: string,
  publicKey: string,
): Promise<void> {
  const session = await prisma.session.findFirst({
    where: { id: sessionId, userId, revokedAt: null },
    select: { deviceId: true },
  });
  if (!session?.deviceId) {
    throw new NotFoundError('Device for current session not found');
  }
  await prisma.device.update({
    where: { id: session.deviceId },
    data: { publicKey },
  });
}

export async function getUserDevicePublicKeys(userId: string) {
  return prisma.device.findMany({
    where: { userId, publicKey: { not: null } },
    select: { id: true, deviceName: true, publicKey: true, lastActiveAt: true },
    orderBy: { lastActiveAt: 'desc' },
    take: 10,
  });
}

export async function handleGoogleOAuthUser(
  googleProfile: {
    sub: string;
    email: string;
    name: string;
    picture?: string;
    email_verified?: boolean;
  },
  ctx: RequestContext,
): Promise<AuthTokensResult> {
  const email = googleProfile.email.toLowerCase();

  let user = await prisma.user.findFirst({
    where: { OR: [{ googleId: googleProfile.sub }, { email }] },
    include: USER_PUBLIC_INCLUDE,
  });

  if (!user) {
    const baseUsername = email
      .split('@')[0]
      .replace(/[^a-z0-9_]/g, '_')
      .slice(0, 18);
    const username = `${baseUsername || 'vybe'}_${generateRandomToken(2)}`;

    user = await prisma.user.create({
      data: {
        email,
        username,
        googleId: googleProfile.sub,
        emailVerified: Boolean(googleProfile.email_verified),
        emailVerifiedAt: googleProfile.email_verified ? new Date() : null,
        lastLoginAt: new Date(),
        lastSeenAt: new Date(),
        profile: {
          create: {
            displayName: sanitizePlainText(googleProfile.name || username).slice(0, 40),
            avatarUrl: googleProfile.picture || null,
            bio: 'Connected via Google into the VYBE universe.',
            badges: ['early-explorer'],
            xp: 50,
          },
        },
        theme: { create: {} },
        mood: { create: {} },
      },
      include: USER_PUBLIC_INCLUDE,
    });
  } else if (!user.googleId) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: {
        googleId: googleProfile.sub,
        emailVerified: user.emailVerified || Boolean(googleProfile.email_verified),
        lastLoginAt: new Date(),
      },
      include: USER_PUBLIC_INCLUDE,
    });
  }

  if (user.status !== 'ACTIVE') {
    throw new ForbiddenError('Account is suspended or deactivated');
  }

  const tokens = await createDeviceAndSession(user.id, user.role, user.tokenVersion, true, ctx);
  return {
    ...tokens,
    rememberMe: true,
    user: toPublicUser(user),
  };
}
