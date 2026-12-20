import { Router } from 'express';
import { readDb } from '../data/store.js';
import { runDecisionEngine } from '../services/stylist.service.js';
import { getWeatherAdvice } from '../services/weather.service.js';

const router = Router();

router.post('/', async (req, res, next) => {
  try {
    const { prompt, budgetMax, location } = req.body;
    if (!prompt?.trim()) {
      return res.status(400).json({ error: 'Please describe what you need.' });
    }
    const db = readDb();
    const weather = await getWeatherAdvice(location);
    const result = await runDecisionEngine({
      prompt,
      wardrobe: db.wardrobe,
      catalog: db.catalog,
      profile: db.profile,
      budgetMax,
      weather
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
