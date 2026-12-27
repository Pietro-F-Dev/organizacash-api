import { z } from 'zod';

// Unknown fields are dropped, so a request can only store what is listed here.

const text = (max: number) => z.string().max(max);
const money = z.number().min(-1e12).max(1e12);
const positive = z.number().min(0).max(1e12);

const isoDate = z.string().refine((value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}, 'deve ser uma data válida no formato YYYY-MM-DD');

/** Firestore ids: no slashes, and none of the names it reserves. */
export const documentId = z
  .string()
  .min(1)
  .max(128)
  .refine((id) => !id.includes('/') && id !== '.' && id !== '..' && !/^__.*__$/.test(id), 'não é um id válido');

// categoryId and accountId may be empty: the app allows entries without them.
export const transactionSchema = z.object({
  date: isoDate,
  description: text(500),
  categoryId: text(128),
  amount: money,
  accountId: text(128),
});

export const accountSchema = z.object({
  name: text(200).min(1),
});

export const categorySchema = z.object({
  name: text(200).min(1),
  color: text(40),
  type: z.enum(['in', 'out']),
});

export const goalSchema = z.object({
  name: text(200).min(1),
  target: positive,
  current: positive,
  deadline: text(100),
  icon: text(40),
});

export const budgetSchema = z.object({
  categoryId: text(128).min(1),
  limit: positive,
  spent: positive.optional(),
});

export const investmentSchema = z.object({
  ticker: text(40),
  name: text(200).min(1),
  qty: positive,
  price: positive,
  alloc: z.number(),
  ytd: z.number(),
  dividends: positive.optional(),
  transactionId: text(128).optional(),
  type: z.enum(['Renda Fixa', 'ETF', 'FII', 'Cripto', 'Ações']),
});
