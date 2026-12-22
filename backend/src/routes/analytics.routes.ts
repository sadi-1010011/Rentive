import { Router } from 'express';
import { getAnalytics, getDashboardMetrics } from '../controllers/analytics.controller';

const router = Router();

router.get('/', getAnalytics);
router.get('/dashboard', getDashboardMetrics);

export default router;
