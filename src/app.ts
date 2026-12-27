import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import type { Firestore } from 'firebase-admin/firestore';

import { errorBody } from './errors.js';
import { requireAuth, type VerifyToken } from './middleware/auth.js';
import { errorHandler } from './middleware/errorHandler.js';
import { anonymousLimit, readLimit, writeLimit } from './middleware/limits.js';
import { resourceRouter } from './routes/resource.js';
import {
  accountSchema,
  budgetSchema,
  categorySchema,
  goalSchema,
  investmentSchema,
  transactionSchema,
} from './schemas.js';

interface Dependencies {
  db: Firestore;
  verifyToken: VerifyToken;
}

export function createApp({ db, verifyToken }: Dependencies) {
  const app = express();

  // In production the API sits behind the host's proxy. Trusting only the
  // nearest one means a visitor cannot make up their own IP address.
  if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

  app.use(helmet());
  app.use(cors({ origin: process.env.CORS_ORIGIN ?? 'http://localhost:5173' }));

  // Outside the limits, so the host's health checks always get an answer.
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Login comes first: bodies are only read for signed-in users.
  app.use(
    '/api',
    requireAuth(verifyToken, anonymousLimit()),
    readLimit(),
    writeLimit(),
    express.json({ limit: '50kb' }),
  );

  app.use(
    '/api/transactions',
    resourceRouter(db, 'transactions', transactionSchema, {
      list: (col) => col.orderBy('date', 'desc').limit(5000),
    }),
  );
  app.use('/api/accounts', resourceRouter(db, 'accounts', accountSchema, { editable: false }));
  app.use('/api/categories', resourceRouter(db, 'categories', categorySchema, { acceptsId: true }));
  app.use('/api/goals', resourceRouter(db, 'goals', goalSchema));
  app.use('/api/budgets', resourceRouter(db, 'budgets', budgetSchema));
  app.use('/api/investments', resourceRouter(db, 'investments', investmentSchema));

  app.use((_req, res) => {
    res.status(404).json(errorBody('Rota não encontrada.'));
  });
  app.use(errorHandler);

  return app;
}
