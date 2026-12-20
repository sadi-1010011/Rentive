import { Router } from 'express';
import {
  getNotifications,
  getUnreadNotificationCount,
  markAsRead,
} from '../controllers/notifications.controller';

const router = Router();

router.get('/unread-count', getUnreadNotificationCount);
router.get('/', getNotifications);
router.put('/:id/read', markAsRead);

export default router;
