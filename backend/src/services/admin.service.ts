import { AccountStatus, ReportStatus } from '@prisma/client';
import { checkDatabaseHealth, prisma } from '../config/database';
import {
  cacheGetJson,
  cacheSetJson,
  getOnlineUserIds,
  getRateLimitStats,
  isRedisConnected,
} from '../config/redis';
import { sanitizePlainText } from '../utils/crypto';
import { BadRequestError, ForbiddenError, NotFoundError } from '../utils/errors';

export async function createReport(
  reporterId: string,
  input: { reportedUserId: string; reason: string; details?: string },
) {
  if (reporterId === input.reportedUserId) {
    throw new BadRequestError('You cannot report yourself');
  }

  const target = await prisma.user.findUnique({
    where: { id: input.reportedUserId },
    select: { id: true },
  });
  if (!target) {
    throw new NotFoundError('Reported user not found');
  }

  return prisma.userReport.create({
    data: {
      reporterId,
      reportedUserId: input.reportedUserId,
      reason: sanitizePlainText(input.reason),
      details: input.details ? sanitizePlainText(input.details) : null,
    },
  });
}

export async function getAdminOverview() {
  const cached = await cacheGetJson<Record<string, unknown>>('vybe:admin:overview');
  if (cached) return cached;

  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [
    totalUsers,
    suspendedUsers,
    totalMessages,
    messages24h,
    totalRooms,
    openReports,
    onlineIds,
    dbHealthy,
    rateLimitHits,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { status: 'SUSPENDED' } }),
    prisma.message.count(),
    prisma.message.count({ where: { createdAt: { gte: since24h } } }),
    prisma.conversation.count({ where: { type: { in: ['GROUP', 'ROOM'] } } }),
    prisma.userReport.count({ where: { status: { in: ['OPEN', 'UNDER_REVIEW'] } } }),
    getOnlineUserIds(),
    checkDatabaseHealth(),
    getRateLimitStats(),
  ]);

  const overview = {
    metrics: {
      totalUsers,
      suspendedUsers,
      onlineUsers: onlineIds.length,
      totalMessages,
      messages24h,
      totalRooms,
      openReports,
    },
    health: {
      postgres: dbHealthy ? 'healthy' : 'down',
      redis: isRedisConnected() ? 'healthy' : 'degraded',
      uptimeSec: Math.round(process.uptime()),
      memoryMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
    },
    rateLimitHits,
  };

  await cacheSetJson('vybe:admin:overview', overview, 15);
  return overview;
}

export async function listUsersForAdmin(search?: string) {
  const q = search ? sanitizePlainText(search) : '';
  const users = await prisma.user.findMany({
    where: q
      ? {
          OR: [
            { username: { contains: q, mode: 'insensitive' } },
            { email: { contains: q, mode: 'insensitive' } },
          ],
        }
      : undefined,
    select: {
      id: true,
      email: true,
      username: true,
      role: true,
      status: true,
      emailVerified: true,
      lastLoginAt: true,
      createdAt: true,
      profile: {
        select: { displayName: true, xp: true, level: true },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  return users;
}

export async function updateUserAccountStatus(
  actorId: string,
  targetUserId: string,
  status: AccountStatus,
  reason?: string,
) {
  if (actorId === targetUserId) {
    throw new BadRequestError('Administrators cannot suspend or deactivate their own account');
  }

  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, role: true, username: true },
  });
  if (!target) throw new NotFoundError('User not found');
  if (target.role === 'ADMIN') {
    throw new ForbiddenError('Cannot change account status of another administrator');
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id: targetUserId },
      data: {
        status,
        ...(status !== 'ACTIVE' ? { tokenVersion: { increment: 1 } } : {}),
      },
      select: { id: true, username: true, status: true, role: true },
    });

    if (status !== 'ACTIVE') {
      await tx.session.updateMany({
        where: { userId: targetUserId, revokedAt: null },
        data: { revokedAt: new Date(), revokedReason: `ADMIN_${status}` },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId,
        action: `ADMIN_USER_${status}`,
        target: targetUserId,
        metadata: { reason: reason ? sanitizePlainText(reason) : null },
      },
    });

    return updated;
  });
}

export async function listReportsForAdmin() {
  return prisma.userReport.findMany({
    include: {
      reporter: { select: { id: true, username: true } },
      reportedUser: { select: { id: true, username: true, status: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
}

export async function resolveReport(
  actorId: string,
  reportId: string,
  status: ReportStatus,
) {
  const existing = await prisma.userReport.findUnique({ where: { id: reportId } });
  if (!existing) throw new NotFoundError('Report not found');

  const [updated] = await prisma.$transaction([
    prisma.userReport.update({
      where: { id: reportId },
      data: { status, resolvedBy: actorId },
    }),
    prisma.auditLog.create({
      data: {
        actorId,
        action: `ADMIN_REPORT_${status}`,
        target: reportId,
      },
    }),
  ]);

  return updated;
}

export async function listRoomsForAdmin() {
  return prisma.conversation.findMany({
    where: { type: { in: ['GROUP', 'ROOM'] } },
    include: {
      _count: { select: { members: true, messages: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
}

export async function listAuditLogs() {
  return prisma.auditLog.findMany({
    include: {
      actor: { select: { id: true, username: true, role: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 60,
  });
}
