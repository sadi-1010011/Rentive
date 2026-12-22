import { Router } from 'express';
import {
  getAssets,
  getAssetById,
  getAssetDeletionCheck,
  createAsset,
  updateAsset,
  deleteAsset,
} from '../controllers/asset.controller';

const router = Router();

router.get('/', getAssets);
router.get('/:id/deletion-check', getAssetDeletionCheck);
router.get('/:id', getAssetById);
router.post('/', createAsset);
router.put('/:id', updateAsset);
router.delete('/:id', deleteAsset);

export default router;
