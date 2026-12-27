import { Router } from 'express';
import type { Request, RequestHandler, Response } from 'express';
import type { CollectionReference, Firestore, Query } from 'firebase-admin/firestore';
import type { z } from 'zod';
import { HttpError } from '../errors.js';
import { documentId } from '../schemas.js';
import type { AuthRequest } from '../types/index.js';

interface ResourceOptions {
  /** Narrows or sorts what the list returns. */
  list?: (col: CollectionReference) => Query;
  /** Lets the app choose the id when creating (used by the default categories). */
  acceptsId?: boolean;
  /** Set to false for items that cannot be edited. */
  editable?: boolean;
}

const handle =
  (fn: (req: Request, res: Response) => Promise<void>): RequestHandler =>
  (req, res, next) => {
    fn(req, res).catch(next);
  };

/** Routes for one of the user's collections: users/{uid}/{name}. */
export function resourceRouter(db: Firestore, name: string, schema: z.ZodObject, options: ResourceOptions = {}) {
  const { list = (col) => col, acceptsId = false, editable = true } = options;
  const router = Router();
  const col = (req: Request) => db.collection('users').doc((req as AuthRequest).uid).collection(name);
  const item = (req: Request) => col(req).doc(documentId.parse(req.params.id));

  router.get(
    '/',
    handle(async (req, res) => {
      const snap = await list(col(req)).get();
      // The real id goes last: older documents may hold an `id` field of their own.
      res.json(snap.docs.map((d) => ({ ...d.data(), id: d.id })));
    }),
  );

  router.post(
    '/',
    handle(async (req, res) => {
      const data = schema.parse(req.body);
      const requestedId: unknown = acceptsId ? req.body.id : undefined;
      if (requestedId) {
        const id = documentId.parse(requestedId);
        await col(req).doc(id).set(data);
        res.status(201).json({ ...data, id });
        return;
      }
      const ref = await col(req).add(data);
      res.status(201).json({ ...data, id: ref.id });
    }),
  );

  if (editable) {
    router.put(
      '/:id',
      handle(async (req, res) => {
        const ref = item(req);
        const data = schema.partial().parse(req.body);
        if (Object.keys(data).length === 0) throw new HttpError(400, 'Nenhum campo para atualizar.');
        // update() fails when the item does not exist, instead of creating half of one.
        await ref.update(data);
        res.json({ ...data, id: ref.id });
      }),
    );
  }

  router.delete(
    '/:id',
    handle(async (req, res) => {
      await item(req).delete();
      res.status(204).send();
    }),
  );

  return router;
}
