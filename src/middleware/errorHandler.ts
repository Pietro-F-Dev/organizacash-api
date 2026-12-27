import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { HttpError, errorBody } from '../errors.js';

const FIRESTORE_NOT_FOUND = 5;

function describe(err: unknown): { status: number; message: string } | null {
  if (err instanceof HttpError) return { status: err.status, message: err.message };
  if (err instanceof ZodError) {
    const [issue] = err.issues;
    const field = issue.path.join('.') || 'corpo';
    const detail = issue.code === 'custom' ? issue.message : 'está ausente ou é inválido';
    return { status: 400, message: `Dados inválidos: ${field} ${detail}.` };
  }
  const { type, code } = (err ?? {}) as { type?: unknown; code?: unknown };
  if (type === 'entity.too.large') return { status: 413, message: 'Dados grandes demais.' };
  if (typeof type === 'string' && /^(entity|encoding|charset|request)\./.test(type)) {
    return { status: 400, message: 'Não foi possível ler os dados enviados.' };
  }
  if (err instanceof URIError) return { status: 400, message: 'Endereço inválido.' };
  if (code === FIRESTORE_NOT_FOUND) return { status: 404, message: 'Item não encontrado.' };
  return null;
}

export function errorHandler(err: unknown, _req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) {
    next(err);
    return;
  }
  const known = describe(err);
  if (known) {
    res.status(known.status).json(errorBody(known.message));
    return;
  }
  console.error(err);
  const isProd = process.env.NODE_ENV === 'production';
  res.status(500).json(errorBody(isProd || !(err instanceof Error) ? 'Erro interno do servidor.' : err.message));
}
