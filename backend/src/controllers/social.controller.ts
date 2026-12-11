import { NextFunction, Request, Response } from 'express';
import * as adminService from '../services/admin.service';
import * as authService from '../services/auth.service';
import * as socialService from '../services/social.service';

export async function listFriends(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await socialService.listFriendsAndRequests(req.user!.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function searchUsers(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const q = String(req.query.q || '');
    const users = await socialService.searchUsers(req.user!.id, q);
    res.json({ success: true, data: { users } });
  } catch (err) {
    next(err);
  }
}

export async function sendRequest(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const requestRecord = await socialService.sendFriendRequest(
      req.user!.id,
      req.body.targetUsername,
      req.body.message,
    );
    res.status(201).json({ success: true, data: { request: requestRecord } });
  } catch (err) {
    next(err);
  }
}

export async function respondRequest(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const updated = await socialService.respondToFriendRequest(
      req.user!.id,
      String(req.params.requestId),
      req.body.action,
    );
    res.json({ success: true, data: { request: updated } });
  } catch (err) {
    next(err);
  }
}

export async function cancelRequest(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await socialService.cancelFriendRequest(req.user!.id, String(req.params.requestId));
    res.json({ success: true, message: 'Friend request cancelled' });
  } catch (err) {
    next(err);
  }
}

export async function removeFriend(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await socialService.removeFriend(req.user!.id, String(req.params.friendId));
    res.json({ success: true, message: 'Friend removed' });
  } catch (err) {
    next(err);
  }
}

export async function blockUser(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await socialService.blockUser(req.user!.id, req.body.targetUserId, req.body.reason);
    res.json({ success: true, message: 'User blocked' });
  } catch (err) {
    next(err);
  }
}

export async function unblockUser(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await socialService.unblockUser(req.user!.id, String(req.params.userId));
    res.json({ success: true, message: 'User unblocked' });
  } catch (err) {
    next(err);
  }
}

export async function reportUser(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const report = await adminService.createReport(req.user!.id, req.body);
    res.status(201).json({ success: true, data: { report } });
  } catch (err) {
    next(err);
  }
}

export async function getUserPublicKeys(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const keys = await authService.getUserDevicePublicKeys(String(req.params.userId));
    res.json({ success: true, data: { keys } });
  } catch (err) {
    next(err);
  }
}
