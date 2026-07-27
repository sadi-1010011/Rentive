/**
 * Tests for BookingService — pricing, conflict detection, status lifecycle.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { BookingService } from '@/services/BookingService';
import { AssetRepository } from '@/repositories/localStorage/AssetRepository';
import { BookingRepository } from '@/repositories/localStorage/BookingRepository';
import type { Asset, Customer } from '@/types';

const mockAsset: Asset = {
  id: 'CAM-001',
  name: 'Test Camera',
  category: 'Cinema Cameras',
  sku: 'CAM-001',
  image: 'https://example.com/cam.jpg',
  rate: 100,
  replacementValue: 2000,
  healthScore: 98,
  status: 'Available',
  utilization: 80,
};

const mockCustomer: Customer = {
  id: 'C-01',
  name: 'Test Customer',
  email: 'test@example.com',
  phone: '+1 (555) 000-0000',
  tier: 'Standard',
};

describe('BookingService', () => {
  let service: BookingService;
  let assetRepo: AssetRepository;
  let bookingRepo: BookingRepository;

  beforeEach(() => {
    localStorage.clear();
    assetRepo = new AssetRepository();
    bookingRepo = new BookingRepository();
    service = new BookingService(bookingRepo, assetRepo);

    // Seed an asset
    assetRepo.create(mockAsset);
  });

  describe('calculateTotal', () => {
    it('calculates base cost for pickup with no insurance', () => {
      // 7 days * $100/day = $700
      const total = service.calculateTotal(100, '2024-10-15', '2024-10-22', 'Pickup', 'None');
      expect(total).toBe(700);
    });

    it('adds delivery fee for delivery type', () => {
      // 7 days * $100/day = $700 + $50 delivery = $750
      const total = service.calculateTotal(100, '2024-10-15', '2024-10-22', 'Delivery', 'None');
      expect(total).toBe(750);
    });

    it('adds insurance cost per day', () => {
      // 7 days * $100/day = $700 + 7 days * $25/day premium = $875
      const total = service.calculateTotal(100, '2024-10-15', '2024-10-22', 'Pickup', 'Premium');
      expect(total).toBe(875);
    });

    it('adds both delivery and insurance', () => {
      // 7 days * $100/day = $700 + $50 delivery + 7 * $10 basic = $820
      const total = service.calculateTotal(100, '2024-10-15', '2024-10-22', 'Delivery', 'Basic');
      expect(total).toBe(820);
    });
  });

  describe('create', () => {
    it('creates a booking and marks asset as Rented', () => {
      const booking = service.create(
        mockCustomer,
        mockAsset,
        '2024-10-15',
        '2024-10-22',
        'Pickup',
        'None',
      );

      expect(booking.customerName).toBe('Test Customer');
      expect(booking.assetName).toBe('Test Camera');
      expect(booking.status).toBe('Ready for Pickup');
      expect(booking.total).toBe(700);

      // Asset should be marked as Rented
      const asset = assetRepo.getById('CAM-001');
      expect(asset!.status).toBe('Rented');
    });
  });

  describe('updateStatus', () => {
    it('transitions from Ready for Pickup to Active', () => {
      const booking = service.create(
        mockCustomer,
        mockAsset,
        '2024-10-15',
        '2024-10-22',
        'Pickup',
        'None',
      );

      const updated = service.updateStatus(booking.id, 'Active');
      expect(updated).not.toBeNull();
      expect(updated!.status).toBe('Active');
    });

    it('transitions from Active to Completed and releases asset', () => {
      const booking = service.create(
        mockCustomer,
        mockAsset,
        '2024-10-15',
        '2024-10-22',
        'Pickup',
        'None',
      );

      service.updateStatus(booking.id, 'Active');
      const completed = service.updateStatus(booking.id, 'Completed');
      expect(completed).not.toBeNull();
      expect(completed!.status).toBe('Completed');

      // Asset should be released
      const asset = assetRepo.getById('CAM-001');
      expect(asset!.status).toBe('Available');
    });

    it('rejects invalid transition (Completed → Active)', () => {
      const booking = service.create(
        mockCustomer,
        mockAsset,
        '2024-10-15',
        '2024-10-22',
        'Pickup',
        'None',
      );

      service.updateStatus(booking.id, 'Active');
      service.updateStatus(booking.id, 'Completed');

      const result = service.updateStatus(booking.id, 'Active');
      expect(result).toBeNull();
    });

    it('returns null for non-existent booking', () => {
      expect(service.updateStatus('FAKE', 'Active')).toBeNull();
    });
  });

  describe('hasConflict', () => {
    it('detects overlapping bookings for same asset', () => {
      service.create(
        mockCustomer,
        mockAsset,
        '2024-10-15',
        '2024-10-22',
        'Pickup',
        'None',
      );

      // Overlapping range
      expect(service.hasConflict('CAM-001', '2024-10-20', '2024-10-25')).toBe(true);
    });

    it('allows non-overlapping booking', () => {
      service.create(
        mockCustomer,
        mockAsset,
        '2024-10-15',
        '2024-10-22',
        'Pickup',
        'None',
      );

      // After existing booking
      expect(service.hasConflict('CAM-001', '2024-10-25', '2024-10-30')).toBe(false);
    });

    it('excludes specified booking from conflict check', () => {
      const booking = service.create(
        mockCustomer,
        mockAsset,
        '2024-10-15',
        '2024-10-22',
        'Pickup',
        'None',
      );

      // Same range but excluding self — no conflict
      expect(service.hasConflict('CAM-001', '2024-10-15', '2024-10-22', booking.id)).toBe(false);
    });
  });

  describe('getTotalRevenue', () => {
    it('sums up non-cancelled booking totals', () => {
      service.create(mockCustomer, mockAsset, '2024-10-15', '2024-10-22', 'Pickup', 'None');

      // Create a second asset so we can create another booking
      const asset2: Asset = { ...mockAsset, id: 'CAM-002', name: 'Camera 2' };
      assetRepo.create(asset2);
      service.create(mockCustomer, asset2, '2024-11-01', '2024-11-05', 'Pickup', 'None');

      const revenue = service.getTotalRevenue();
      expect(revenue).toBeGreaterThan(0);
    });
  });

  describe('search', () => {
    it('finds bookings by customer name', () => {
      service.create(mockCustomer, mockAsset, '2024-10-15', '2024-10-22', 'Pickup', 'None');

      const results = service.search('Test Customer');
      expect(results).toHaveLength(1);
    });

    it('finds bookings by asset name', () => {
      service.create(mockCustomer, mockAsset, '2024-10-15', '2024-10-22', 'Pickup', 'None');

      const results = service.search('Camera');
      expect(results).toHaveLength(1);
    });

    it('returns empty for no matches', () => {
      expect(service.search('nonexistent')).toHaveLength(0);
    });
  });
});
