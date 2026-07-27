import type { Asset } from '@/types';
import type { IAssetRepository } from '@/repositories/interfaces';
import { LocalStorageBase } from './BaseRepository';
import { STORAGE_KEYS } from '@/constants';

export class AssetRepository
  extends LocalStorageBase<Asset>
  implements IAssetRepository
{
  constructor() {
    super(STORAGE_KEYS.ASSETS);
  }
}
