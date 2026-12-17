import { Router } from 'express';
import {
  getMaintenanceLogs,
  createMaintenanceLog,
  updateMaintenanceLog,
  deleteMaintenanceLog,
} from '../controllers/maintenance.controller';

const router = Router();

router.get('/', getMaintenanceLogs);
router.post('/', createMaintenanceLog);
router.put('/:id', updateMaintenanceLog);
router.delete('/:id', deleteMaintenanceLog);

export default router;
