import { Router } from 'express';
import { readDb, writeDb } from '../data/store.js';

const router = Router();

router.get('/', (_req, res) => {
  res.json(readDb().profile);
});

router.put('/', (req, res) => {
  const db = readDb();
  db.profile = { ...db.profile, ...req.body };
  writeDb(db);
  res.json(db.profile);
});

export default router;
