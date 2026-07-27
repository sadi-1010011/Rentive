import type { Category } from '@/types';
import type { ICategoryRepository } from '@/repositories/interfaces';
import { LocalStorageBase } from './BaseRepository';
import { STORAGE_KEYS } from '@/constants';

export class CategoryRepository
  extends LocalStorageBase<Category>
  implements ICategoryRepository
{
  constructor() {
    super(STORAGE_KEYS.CATEGORIES);
  }
}
