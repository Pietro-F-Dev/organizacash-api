import type { NextFunction, Request, Response } from 'express';

export function errorHandler(err: Error, _req: Request, res: Response, _next: NextFunction) {
  const isProd = process.env.NODE_ENV === 'production';
  console.error(err);
  res.status(500).json({ error: isProd ? 'Erro interno do servidor.' : err.message });
}
