import { Router } from 'express';
import healthRoutes from './health.routes.js';
import profileRoutes from './profile.routes.js';
import wardrobeRoutes from './wardrobe.routes.js';
import analyzeRoutes from './analyze.routes.js';
import tryonRoutes from './tryon.routes.js';
import outfitsRoutes from './outfits.routes.js';
import calendarRoutes from './calendar.routes.js';

const router = Router();

router.use('/', healthRoutes);
router.use('/profile', profileRoutes);
router.use('/wardrobe', wardrobeRoutes);
router.use('/analyze', analyzeRoutes);
router.use('/tryon', tryonRoutes);
router.use('/outfits', outfitsRoutes);
router.use('/calendar', calendarRoutes);

export default router;
