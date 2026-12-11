import { NextFunction, Request, Response } from 'express';
import * as dashboardService from '../services/dashboard.service';
import { getSocketServer } from '../socket/emitter';

export async function getBootstrap(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await dashboardService.getDashboardBootstrap(req.user!.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function updateTheme(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const theme = await dashboardService.updateUserTheme(req.user!.id, req.body);
    res.json({ success: true, data: { theme } });
  } catch (err) {
    next(err);
  }
}

export async function updateMood(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const mood = await dashboardService.updateUserMood(req.user!.id, req.body);
    getSocketServer()?.emit('mood:update', {
      userId: req.user!.id,
      currentMood: mood.currentMood,
      customEmoji: mood.customEmoji,
      customNote: mood.customNote,
    });
    res.json({ success: true, data: { mood } });
  } catch (err) {
    next(err);
  }
}

export async function updateProfile(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const profile = await dashboardService.updateUserProfile(req.user!.id, req.body);
    if (req.body.presenceStatus) {
      const publicStatus =
        req.body.presenceStatus === 'INVISIBLE' ? 'OFFLINE' : req.body.presenceStatus;
      getSocketServer()?.emit('presence:update', {
        userId: req.user!.id,
        status: publicStatus,
      });
    }
    res.json({ success: true, data: { profile } });
  } catch (err) {
    next(err);
  }
}

export async function markNotificationsRead(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const notificationId =
      typeof req.body?.notificationId === 'string' ? req.body.notificationId : undefined;
    await dashboardService.markNotificationsRead(req.user!.id, notificationId);
    res.json({ success: true, message: 'Notifications updated' });
  } catch (err) {
    next(err);
  }
}

export async function search(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const data = await dashboardService.searchDirectory(req.user!.id, q);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
