import { Router } from 'express';
import { runDeletionDryRun } from '../controllers/deletion.controller';

const router = Router();

// Strictly read-only dry-run report protected via constant-time x-cron-secret header
router.post('/dry-run', runDeletionDryRun);

export default router;
