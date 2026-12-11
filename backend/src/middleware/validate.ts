import { NextFunction, Request, Response } from 'express';
import { ZodSchema } from 'zod';
import { BadRequestError } from '../utils/errors';

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const flat = result.error.flatten();
      const firstIssue = result.error.issues[0]?.message;
      next(new BadRequestError(firstIssue || 'Validation failed', flat.fieldErrors));
      return;
    }
    req.body = result.data;
    next();
  };
}
