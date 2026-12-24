import { Router } from 'express';
import {
  deleteAccount,
  exportWorkspaceData,
  getMe,
  getProfile,
  updateProfile,
} from '../controllers/auth.controller';
import { requireAuth } from '../middlewares/auth.middleware';

const router = Router();

router.use(requireAuth);

router.get('/me', getMe);
router.get('/profile', getProfile);
router.get('/export', exportWorkspaceData);
router.put('/profile', updateProfile);
router.delete('/account', deleteAccount);

export default router;
