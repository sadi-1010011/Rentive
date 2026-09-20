import { Router } from 'express';
import { getAnalytics } from '../controllers/analytics.controller';
import { requireAuth } from '../middlewares/auth.middleware';

const router = Router();

router.use(requireAuth);

// GET /api/analytics
router.get('/', getAnalytics);

export default router;
