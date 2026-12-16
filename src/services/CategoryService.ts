/**
 * CategoryService — business logic for category management.
 */

import type { Category, CreateCategoryInput } from '@/types';
import type { ICategoryRepository, IAssetRepository } from '@/repositories/interfaces';

export class CategoryService {
  constructor(
    private readonly categoryRepo: ICategoryRepository,
    private readonly assetRepo: IAssetRepository,
  ) {}

  getAll(): Category[] {
    return this.categoryRepo.getAll();
  }

  getById(id: string): Category | null {
    return this.categoryRepo.getById(id);
  }

  create(input: CreateCategoryInput): Category {
    const id = input.title
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9-]/g, '');
    const category: Category = {
      id,
      title: input.title,
      description: input.description,
      itemCount: 0,
      image: input.image || '',
    };
    return this.categoryRepo.create(category);
  }

  update(id: string, data: Partial<Category>): Category | null {
    return this.categoryRepo.update(id, data);
  }

  /**
   * Delete a category. Prevents deletion if assets are using it.
   */
  delete(id: string): { success: boolean; error?: string } {
    const category = this.categoryRepo.getById(id);
    if (!category) return { success: false, error: 'Category not found' };

    const assetsInCategory = this.assetRepo.getAll().filter((a) => a.category === category.title);

    if (assetsInCategory.length > 0) {
      return {
        success: false,
        error: `Cannot delete category with ${assetsInCategory.length} asset(s). Reassign them first.`,
      };
    }

    return { success: this.categoryRepo.delete(id) };
  }

  /**
   * Recompute item counts from actual assets for all categories.
   */
  refreshItemCounts(): void {
    const assets = this.assetRepo.getAll();
    const categories = this.categoryRepo.getAll();

    categories.forEach((cat) => {
      const count = assets.filter((a) => a.category === cat.title).length;
      if (count !== cat.itemCount) {
        this.categoryRepo.update(cat.id, { itemCount: count });
      }
    });
  }

  /**
   * Get all category titles for use in dropdowns.
   */
  getCategoryNames(): string[] {
    return this.getAll().map((c) => c.title);
  }
}
