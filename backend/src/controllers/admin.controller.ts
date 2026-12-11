import { NextFunction, Request, Response } from 'express';
import * as adminService from '../services/admin.service';

export async function getOverview(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await adminService.getAdminOverview();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function listUsers(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const users = await adminService.listUsersForAdmin(search);
    res.json({ success: true, data: { users } });
  } catch (err) {
    next(err);
  }
}

export async function updateUserStatus(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const user = await adminService.updateUserAccountStatus(
      req.user!.id,
      String(req.params.userId),
      req.body.status,
      req.body.reason,
    );
    res.json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
}

export async function listReports(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const reports = await adminService.listReportsForAdmin();
    res.json({ success: true, data: { reports } });
  } catch (err) {
    next(err);
  }
}

export async function resolveReport(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const report = await adminService.resolveReport(
      req.user!.id,
      String(req.params.reportId),
      req.body.status,
    );
    res.json({ success: true, data: { report } });
  } catch (err) {
    next(err);
  }
}

export async function listRooms(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const rooms = await adminService.listRoomsForAdmin();
    res.json({ success: true, data: { rooms } });
  } catch (err) {
    next(err);
  }
}

export async function listAuditLogs(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const logs = await adminService.listAuditLogs();
    res.json({ success: true, data: { logs } });
  } catch (err) {
    next(err);
  }
}
