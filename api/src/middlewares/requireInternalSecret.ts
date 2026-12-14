import { timingSafeEqual } from 'node:crypto';
import { RequestHandler } from 'express';
import env from '../config/env';
import { ERROR_CODES } from '../constants/errorCodes';
import { AppError } from '../utils/AppError';

/**
 * Server-to-server guard for calls made by the Next.js server (which owns the Stripe
 * integration). Uses the same shared secret as operator provisioning.
 */
export const requireInternalSecret: RequestHandler = (req, _res, next) => {
  const expected = Buffer.from(env.AUTH_INTERNAL_SECRET);
  const provided = Buffer.from(req.header('x-internal-secret') ?? '');

  if (expected.length === 0 || provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    next(new AppError(401, 'Authentication required', ERROR_CODES.AUTH_UNAUTHORIZED));
    return;
  }

  next();
};
