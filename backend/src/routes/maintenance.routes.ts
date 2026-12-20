import { Router } from 'express';
import {
  getMaintenanceLogs,
  getMaintenanceSummary,
  createMaintenanceLog,
  updateMaintenanceLog,
  deleteMaintenanceLog,
} from '../controllers/maintenance.controller';

const router = Router();

router.get('/', getMaintenanceLogs);
router.get('/summary', getMaintenanceSummary);
router.post('/', createMaintenanceLog);
router.put('/:id', updateMaintenanceLog);
router.delete('/:id', deleteMaintenanceLog);

export default router;
