import type { Request } from 'express';

export interface AuthRequest extends Request {
  uid: string;
}

export interface Transaction {
  id?: string;
  date: string;
  description: string;
  categoryId: string;
  amount: number;
  accountId: string;
}

export interface Account {
  id?: string;
  name: string;
}

export interface Category {
  id?: string;
  name: string;
  color: string;
  type: 'in' | 'out';
}

export interface Goal {
  id?: string;
  name: string;
  target: number;
  current: number;
  deadline: string;
  icon: string;
}

export interface Budget {
  id?: string;
  categoryId: string;
  limit: number;
}

export interface Investment {
  id?: string;
  ticker: string;
  name: string;
  qty: number;
  price: number;
  alloc: number;
  ytd: number;
  type: 'Renda Fixa' | 'ETF' | 'FII' | 'Cripto' | 'Ações';
}
