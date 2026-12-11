import { NextFunction, Request, Response } from 'express';
import * as featuresService from '../services/features.service';

export async function createStory(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const story = await featuresService.createStory(req.user!.id, req.body);
    res.status(201).json({ success: true, data: { story } });
  } catch (err) {
    next(err);
  }
}

export async function listStories(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const stories = await featuresService.listVisibleStories(req.user!.id);
    res.json({ success: true, data: { stories } });
  } catch (err) {
    next(err);
  }
}

export async function deleteStory(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await featuresService.deleteStory(req.user!.id, String(req.params.storyId));
    res.json({ success: true, message: 'Story deleted' });
  } catch (err) {
    next(err);
  }
}

export async function createPoll(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const poll = await featuresService.createPoll(
      req.user!.id,
      String(req.params.id),
      req.body,
    );
    res.status(201).json({ success: true, data: { poll } });
  } catch (err) {
    next(err);
  }
}

export async function listPolls(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const polls = await featuresService.listConversationPolls(req.user!.id, String(req.params.id));
    res.json({ success: true, data: { polls } });
  } catch (err) {
    next(err);
  }
}

export async function votePoll(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const poll = await featuresService.votePoll(
      req.user!.id,
      String(req.params.pollId),
      req.body.optionId,
    );
    res.json({ success: true, data: { poll } });
  } catch (err) {
    next(err);
  }
}

export async function getGamification(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await featuresService.getGamificationOverview(req.user!.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function claimDaily(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await featuresService.claimDailyReward(req.user!.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}
