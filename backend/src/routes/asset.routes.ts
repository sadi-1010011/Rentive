import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.middleware';
import {
  getAssets,
  getAssetById,
  createAsset,
  updateAsset,
  deleteAsset,
} from '../controllers/asset.controller';

const router = Router();

router.use(requireAuth);

router.get('/', getAssets);
router.get('/:id', getAssetById);
router.post('/', createAsset);
router.put('/:id', updateAsset);
router.delete('/:id', deleteAsset);

export default router;
