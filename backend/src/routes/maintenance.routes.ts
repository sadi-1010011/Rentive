import { Router } from 'express';
import { getMaintenanceLogs, createMaintenanceLog } from '../controllers/maintenance.controller';

const router = Router();

router.get('/', getMaintenanceLogs);
router.post('/', createMaintenanceLog);

export default router;
