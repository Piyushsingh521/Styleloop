import { Router } from 'express';
import { env } from '../config/env.js';
import { readDb, resetDb } from '../data/store.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({ ok: true, clothsyConfigured: Boolean(env.clothsyApiKey) });
});

router.get('/state', (_req, res) => {
  const db = readDb();
  res.json({ ...db, clothsyConfigured: Boolean(env.clothsyApiKey) });
});

router.post('/reset', (_req, res) => {
  const fresh = resetDb();
  res.json({ ...fresh, clothsyConfigured: Boolean(env.clothsyApiKey) });
});

export default router;
