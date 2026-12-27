import type { RequestHandler } from 'express';
import { errorBody } from '../errors.js';
import type { AuthRequest } from '../types/index.js';

/** Checks a Firebase ID token and returns the id of its user. */
export type VerifyToken = (token: string) => Promise<string>;

export function requireAuth(verifyToken: VerifyToken, onRejected: RequestHandler): RequestHandler {
  return async (req, res, next) => {
    const reject = (message: string) =>
      onRejected(req, res, (err?: unknown) => {
        if (err) next(err);
        else res.status(401).json(errorBody(message));
      });

    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      reject('Token não fornecido.');
      return;
    }
    try {
      (req as AuthRequest).uid = await verifyToken(header.slice(7));
    } catch {
      reject('Token inválido ou expirado.');
      return;
    }
    next();
  };
}
