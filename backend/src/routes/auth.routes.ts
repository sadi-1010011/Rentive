import { Router } from 'express';
import { getMe, getProfile, updateProfile } from '../controllers/auth.controller';
import { requireAuth } from '../middlewares/auth.middleware';

const router = Router();

router.use(requireAuth);

router.get('/me', getMe);
router.get('/profile', getProfile);
router.put('/profile', updateProfile);

export default router;
