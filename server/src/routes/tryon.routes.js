import { Router } from 'express';
import { upload } from '../config/upload.js';
import { readDb, writeDb } from '../data/store.js';
import { runClothsyTryOn } from '../services/clothsy.service.js';

const router = Router();

function recordTryOn(db, result, garmentName, garmentImageUrl, personImageUrl) {
  if (result.cached) return;
  db.tryOnHistory.unshift({
    id: result.taskId,
    garmentName,
    garmentImageUrl,
    personImageUrl,
    resultUrl: result.resultUrl,
    demoMode: result.demoMode,
    latencyMs: result.latencyMs,
    createdAt: new Date().toISOString()
  });
  db.tryOnHistory = db.tryOnHistory.slice(0, 30);
}

router.post('/', upload.single('personImage'), async (req, res) => {
  try {
    const { personImageUrl, garmentImageUrl, garmentName, consentConfirmed } = req.body;
    const consent = consentConfirmed === true || consentConfirmed === 'true';
    const resolvedPersonUrl = req.file ? `/uploads/${req.file.filename}` : personImageUrl;

    const db = readDb();
    const result = await runClothsyTryOn({
      personImageUrl: resolvedPersonUrl,
      personLocalPath: req.file?.path,
      garmentImageUrl,
      garmentName,
      consentConfirmed: consent,
      tryOnHistory: db.tryOnHistory
    });

    recordTryOn(db, result, garmentName, garmentImageUrl, resolvedPersonUrl);
    writeDb(db);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Side-by-side comparison of 2 garments (e.g., Rewear vs. Purchase, or Option A vs. Option B)
router.post('/compare', upload.single('personImage'), async (req, res) => {
  try {
    const {
      personImageUrl,
      leftGarmentImageUrl,
      leftGarmentName,
      rightGarmentImageUrl,
      rightGarmentName,
      consentConfirmed
    } = req.body;
    const consent = consentConfirmed === true || consentConfirmed === 'true';
    const resolvedPersonUrl = req.file ? `/uploads/${req.file.filename}` : personImageUrl;

    if (!leftGarmentImageUrl || !rightGarmentImageUrl) {
      return res.status(400).json({ error: 'Two garment images are required for side-by-side comparison.' });
    }

    const startedAt = Date.now();
    const db = readDb();

    const [left, right] = await Promise.all([
      runClothsyTryOn({
        personImageUrl: resolvedPersonUrl,
        personLocalPath: req.file?.path,
        garmentImageUrl: leftGarmentImageUrl,
        garmentName: leftGarmentName || 'Option A',
        consentConfirmed: consent,
        tryOnHistory: db.tryOnHistory
      }),
      runClothsyTryOn({
        personImageUrl: resolvedPersonUrl,
        personLocalPath: req.file?.path,
        garmentImageUrl: rightGarmentImageUrl,
        garmentName: rightGarmentName || 'Option B',
        consentConfirmed: consent,
        tryOnHistory: db.tryOnHistory
      })
    ]);

    recordTryOn(db, left, left.garmentName, leftGarmentImageUrl, resolvedPersonUrl);
    recordTryOn(db, right, right.garmentName, rightGarmentImageUrl, resolvedPersonUrl);
    writeDb(db);

    res.json({
      left,
      right,
      totalLatencyMs: Date.now() - startedAt
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
