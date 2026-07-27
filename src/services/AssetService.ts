/**
 * AssetService — business logic for asset management.
 */

import type { Asset, CreateAssetInput } from '@/types';
import type { IAssetRepository } from '@/repositories/interfaces';
import { generateId } from '@/lib/utils';
import { DEFAULT_ASSET_IMAGE } from '@/constants';

export class AssetService {
  constructor(private readonly repo: IAssetRepository) {}

  getAll(): Asset[] {
    return this.repo.getAll();
  }

  getById(id: string): Asset | null {
    return this.repo.getById(id);
  }

  create(input: CreateAssetInput): Asset {
    const asset: Asset = {
      id: generateId('AST'),
      name: input.name,
      category: input.category,
      sku: input.sku,
      image: input.image || DEFAULT_ASSET_IMAGE,
      rate: input.rate,
      replacementValue: input.replacementValue ?? input.rate * 20,
      healthScore: 100,
      status: 'Available',
      utilization: 0,
    };
    return this.repo.create(asset);
  }

  update(id: string, data: Partial<Asset>): Asset | null {
    return this.repo.update(id, data);
  }

  delete(id: string): boolean {
    return this.repo.delete(id);
  }

  search(query: string): Asset[] {
    const q = query.toLowerCase();
    return this.getAll().filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.sku.toLowerCase().includes(q) ||
        a.id.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q),
    );
  }

  getByCategory(category: string): Asset[] {
    if (category === 'All Items') return this.getAll();
    return this.getAll().filter(
      (a) => a.category.toLowerCase().includes(category.toLowerCase()),
    );
  }

  getAvailable(): Asset[] {
    return this.getAll().filter((a) => a.status === 'Available');
  }

  getAverageUtilization(): number {
    const assets = this.getAll();
    if (assets.length === 0) return 0;
    const total = assets.reduce((sum, a) => sum + a.utilization, 0);
    return Math.round(total / assets.length);
  }

  getHealthSummary(): { healthy: number; needsAttention: number; total: number } {
    const assets = this.getAll();
    const healthy = assets.filter((a) => a.healthScore >= 80).length;
    return {
      healthy,
      needsAttention: assets.length - healthy,
      total: assets.length,
    };
  }
}
