import type { Request } from 'express';
import { rateLimit } from 'express-rate-limit';
import { errorBody } from '../errors.js';
import type { AuthRequest } from '../types/index.js';

const WINDOW_MS = 15 * 60 * 1000;

const base = {
  windowMs: WINDOW_MS,
  standardHeaders: true,
  legacyHeaders: false,
  message: errorBody('Muitas requisições. Tente novamente em alguns minutos.'),
} as const;

const byUser = (req: Request) => (req as AuthRequest).uid;

/** Counts only requests without a valid login, so they can never lock out signed-in users. */
export const anonymousLimit = () => rateLimit({ ...base, limit: 200 });

// Each user has their own allowance. Writes get more room because importing a
// CSV sends one request per row; a read can return thousands of documents.
export const readLimit = () =>
  rateLimit({ ...base, limit: 600, keyGenerator: byUser, skip: (req) => req.method !== 'GET' });
export const writeLimit = () =>
  rateLimit({ ...base, limit: 2000, keyGenerator: byUser, skip: (req) => req.method === 'GET' });
