/**
 * Tests for AssetRepository localStorage CRUD operations.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { AssetRepository } from '@/repositories/localStorage/AssetRepository';
import type { Asset } from '@/types';
import { STORAGE_KEYS } from '@/constants';

const mockAsset: Asset = {
  id: 'TEST-001',
  name: 'Test Camera',
  category: 'Cinema Cameras',
  sku: 'TEST-001',
  image: 'https://example.com/test.jpg',
  rate: 150,
  replacementValue: 3000,
  healthScore: 98,
  status: 'Available',
  utilization: 80,
};

const mockAsset2: Asset = {
  id: 'TEST-002',
  name: 'Lighting Kit',
  category: 'Lighting Kits',
  sku: 'LK-002',
  image: 'https://example.com/light.jpg',
  rate: 85,
  replacementValue: 1800,
  healthScore: 100,
  status: 'Available',
  utilization: 92,
};

describe('AssetRepository', () => {
  let repo: AssetRepository;

  beforeEach(() => {
    localStorage.clear();
    repo = new AssetRepository();
  });

  describe('create', () => {
    it('creates an asset and returns it', () => {
      const result = repo.create(mockAsset);
      expect(result).toEqual(mockAsset);
    });

    it('persists asset to localStorage', () => {
      repo.create(mockAsset);
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEYS.ASSETS) || '[]');
      expect(stored).toHaveLength(1);
      expect(stored[0].id).toBe('TEST-001');
    });

    it('prepends new asset (most recent first)', () => {
      repo.create(mockAsset);
      repo.create(mockAsset2);
      const all = repo.getAll();
      expect(all[0].id).toBe('TEST-002');
      expect(all[1].id).toBe('TEST-001');
    });
  });

  describe('getAll', () => {
    it('returns empty array when no assets', () => {
      expect(repo.getAll()).toEqual([]);
    });

    it('returns all created assets', () => {
      repo.create(mockAsset);
      repo.create(mockAsset2);
      expect(repo.getAll()).toHaveLength(2);
    });
  });

  describe('getById', () => {
    it('returns asset by ID', () => {
      repo.create(mockAsset);
      const result = repo.getById('TEST-001');
      expect(result).not.toBeNull();
      expect(result!.name).toBe('Test Camera');
    });

    it('returns null for non-existent ID', () => {
      expect(repo.getById('FAKE')).toBeNull();
    });
  });

  describe('update', () => {
    it('updates asset fields', () => {
      repo.create(mockAsset);
      const result = repo.update('TEST-001', { status: 'Rented', utilization: 90 });
      expect(result).not.toBeNull();
      expect(result!.status).toBe('Rented');
      expect(result!.utilization).toBe(90);
      expect(result!.name).toBe('Test Camera'); // unchanged
    });

    it('returns null for non-existent ID', () => {
      expect(repo.update('FAKE', { status: 'Rented' })).toBeNull();
    });

    it('persists updated data', () => {
      repo.create(mockAsset);
      repo.update('TEST-001', { rate: 200 });
      const fetched = repo.getById('TEST-001');
      expect(fetched!.rate).toBe(200);
    });
  });

  describe('delete', () => {
    it('deletes existing asset and returns true', () => {
      repo.create(mockAsset);
      const result = repo.delete('TEST-001');
      expect(result).toBe(true);
      expect(repo.getAll()).toHaveLength(0);
    });

    it('returns false for non-existent ID', () => {
      expect(repo.delete('FAKE')).toBe(false);
    });
  });

  describe('seedIfEmpty', () => {
    it('seeds data when storage is empty', () => {
      repo.seedIfEmpty([mockAsset, mockAsset2]);
      expect(repo.getAll()).toHaveLength(2);
    });

    it('does not overwrite existing data', () => {
      repo.create(mockAsset);
      repo.seedIfEmpty([mockAsset2]);
      const all = repo.getAll();
      expect(all).toHaveLength(1);
      expect(all[0].id).toBe('TEST-001');
    });
  });
});
