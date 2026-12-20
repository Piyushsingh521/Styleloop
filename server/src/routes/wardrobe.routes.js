import { Router } from 'express';
import { upload } from '../config/upload.js';
import { readDb, writeDb } from '../data/store.js';
import { analyzeGarmentMetadata } from '../services/stylist.service.js';

const router = Router();

router.get('/', (_req, res) => {
  res.json(readDb().wardrobe);
});

router.post('/', upload.single('image'), async (req, res, next) => {
  try {
    const db = readDb();
    const { name, category, garmentType, color, pattern, style, occasions, imageUrl, estimatedValue } = req.body;
    const auto = await analyzeGarmentMetadata({
      filename: req.file?.originalname || '',
      nameHint: name || ''
    });

    const resolvedImageUrl = req.file
      ? `/uploads/${req.file.filename}`
      : imageUrl || 'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?auto=format&fit=crop&w=600&q=80';

    const parsedOccasions = Array.isArray(occasions)
      ? occasions
      : typeof occasions === 'string' && occasions.trim()
      ? occasions.split(',').map((s) => s.trim())
      : auto.occasions;

    const newItem = {
      id: `w-${Date.now()}`,
      name: name?.trim() || auto.name,
      category: category || auto.category,
      garmentType: garmentType || auto.garmentType,
      color: color || auto.color,
      pattern: pattern || auto.pattern,
      style: style || auto.style,
      occasions: parsedOccasions,
      season: auto.season,
      imageUrl: resolvedImageUrl,
      favorite: false,
      wearCount: 0,
      estimatedValue: Number(estimatedValue) || 65,
      createdAt: new Date().toISOString()
    };

    db.wardrobe.unshift(newItem);
    writeDb(db);
    res.status(201).json(newItem);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', (req, res) => {
  const db = readDb();
  const idx = db.wardrobe.findIndex((w) => w.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Wardrobe item not found' });
  db.wardrobe[idx] = { ...db.wardrobe[idx], ...req.body };
  writeDb(db);
  res.json(db.wardrobe[idx]);
});

router.delete('/:id', (req, res) => {
  const db = readDb();
  db.wardrobe = db.wardrobe.filter((w) => w.id !== req.params.id);
  writeDb(db);
  res.json({ ok: true });
});

export default router;
