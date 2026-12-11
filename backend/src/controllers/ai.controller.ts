import { NextFunction, Request, Response } from 'express';
import * as aiService from '../services/ai.service';

export async function getConsent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await aiService.getAiConsentStatus(req.user!.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function setConsent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await aiService.setAiConsent(req.user!.id, req.body.granted);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function whatDidIMiss(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await aiService.summarizeMissedMessages(req.user!.id, String(req.params.id));
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function assist(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await aiService.runAiAssist(req.user!.id, req.body);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
