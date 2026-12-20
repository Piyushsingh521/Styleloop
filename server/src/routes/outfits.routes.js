import { Router } from 'express';
import { readDb, writeDb } from '../data/store.js';

const router = Router();

router.get('/', (_req, res) => {
  res.json(readDb().savedOutfits);
});

router.post('/save', (req, res) => {
  const db = readDb();
  const { title, decision, occasion, items, stylingTip, avoidedPurchaseAmount } = req.body;

  const saved = {
    id: `saved-${Date.now()}`,
    title,
    decision,
    occasion,
    items,
    stylingTip,
    feedback: null,
    createdAt: new Date().toISOString()
  };

  db.savedOutfits.unshift(saved);

  for (const item of items || []) {
    const w = db.wardrobe.find((x) => x.id === item.id);
    if (w) w.wearCount += 1;
  }

  if (decision === 'REWEAR') {
    db.sustainability.outfitsReworn += 1;
    db.sustainability.purchasesAvoided += 1;
    db.sustainability.estimatedSaved += Number(avoidedPurchaseAmount) || 95;
  } else if (decision === 'RESTYLE') {
    db.sustainability.outfitsRestyled += 1;
    db.sustainability.purchasesAvoided += 1;
    db.sustainability.estimatedSaved += Number(avoidedPurchaseAmount) || 75;
  }

  writeDb(db);
  res.status(201).json({ saved, sustainability: db.sustainability });
});

router.post('/:id/feedback', (req, res) => {
  const db = readDb();
  const outfit = db.savedOutfits.find((o) => o.id === req.params.id);
  if (!outfit) return res.status(404).json({ error: 'Outfit not found' });
  outfit.feedback = req.body.feedback;
  writeDb(db);
  res.json(outfit);
});

export default router;
