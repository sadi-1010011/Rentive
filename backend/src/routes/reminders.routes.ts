import { Router } from 'express';
import { runDailyReminders } from '../controllers/reminders.controller';

const router = Router();

router.post('/run', runDailyReminders);

export default router;
