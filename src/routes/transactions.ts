import { Router } from 'express';
import type { NextFunction, Response } from 'express';
import { db } from '../config/firebase.js';
import { requireAuth } from '../middleware/auth.js';
import type { AuthRequest } from '../types/index.js';

const router = Router();
const col = (uid: string) => db.collection('users').doc(uid).collection('transactions');

router.get('/', requireAuth, async (req, res: Response, next: NextFunction) => {
  try {
    const { uid } = req as AuthRequest;
    const snap = await col(uid).orderBy('date', 'desc').limit(5000).get();
    res.json(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  } catch (err) { next(err); }
});

router.post('/', requireAuth, async (req, res: Response, next: NextFunction) => {
  try {
    const { uid } = req as AuthRequest;
    const { amount, date } = req.body;
    if (typeof amount !== 'number' || !Number.isFinite(amount)) {
      res.status(400).json({ error: 'amount deve ser um número.' }); return;
    }
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      res.status(400).json({ error: 'date deve estar no formato YYYY-MM-DD.' }); return;
    }
    const ref = await col(uid).add(req.body);
    res.status(201).json({ id: ref.id, ...req.body });
  } catch (err) { next(err); }
});

router.put('/:id', requireAuth, async (req, res: Response, next: NextFunction) => {
  try {
    const { uid } = req as AuthRequest;
    await col(uid).doc(req.params.id).set(req.body, { merge: true });
    res.json({ id: req.params.id, ...req.body });
  } catch (err) { next(err); }
});

router.delete('/:id', requireAuth, async (req, res: Response, next: NextFunction) => {
  try {
    const { uid } = req as AuthRequest;
    await col(uid).doc(req.params.id).delete();
    res.status(204).send();
  } catch (err) { next(err); }
});

export default router;
