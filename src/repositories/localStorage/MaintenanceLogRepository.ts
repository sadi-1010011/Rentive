import type { MaintenanceLog } from '@/types';
import type { IMaintenanceLogRepository } from '@/repositories/interfaces';
import { LocalStorageBase } from './BaseRepository';
import { STORAGE_KEYS } from '@/constants';

export class MaintenanceLogRepository
  extends LocalStorageBase<MaintenanceLog>
  implements IMaintenanceLogRepository
{
  constructor() {
    super(STORAGE_KEYS.MAINTENANCE_LOGS);
  }

  getByAssetId(assetId: string): MaintenanceLog[] {
    return this.readAll().filter((l) => l.assetId === assetId);
  }
}
