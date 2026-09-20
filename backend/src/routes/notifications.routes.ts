import { Router } from 'express';
import { getNotifications, markAsRead } from '../controllers/notifications.controller';
import { requireAuth } from '../middlewares/auth.middleware';

const router = Router();

router.use(requireAuth);

router.get('/', getNotifications);
router.put('/:id/read', markAsRead);

export default router;
