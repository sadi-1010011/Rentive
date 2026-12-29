import { describe, it, expect } from 'vitest';
import {
  mapApiAsset,
  mapApiBooking,
  mapApiCategory,
  mapApiCustomer,
  mapApiMaintenanceLog,
  mapApiNotification,
} from '@/api/mappers';

describe('API DTO mappers', () => {
  it('maps ApiAsset to Asset', () => {
    const mapped = mapApiAsset({
      id: 'a1',
      name: 'FX3',
      category_id: 'c1',
      categories: { name: 'Cinema' },
      sku: 'CAM-FX3',
      image_url: 'https://example.com/fx3.jpg',
      daily_rate: 2500,
      replacement_value: 50000,
      health_score: 98,
      status: 'Available',
    });

    expect(mapped).toEqual({
      id: 'a1',
      name: 'FX3',
      category: 'Cinema',
      categoryId: 'c1',
      sku: 'CAM-FX3',
      image: 'https://example.com/fx3.jpg',
      rate: 2500,
      replacementValue: 50000,
      healthScore: 98,
      status: 'Available',
      utilization: 0,
      quarantinedAt: null,
      quarantineReason: null,
      quarantineBookingId: null,
      quarantineConditionEventId: null,
      quarantineMaintenanceLogId: null,
    });
  });

  it('maps ApiCategory and ApiCustomer with defaults', () => {
    expect(
      mapApiCategory({ id: 'c1', name: 'Audio', image_url: null, assets: [{ count: 4 }] }),
    ).toEqual({
      id: 'c1',
      title: 'Audio',
      description: '',
      image: '',
      itemCount: 4,
      checklistTemplate: null,
    });

    expect(mapApiCustomer({ id: 'cust1', name: 'Sam', email: 'sam@test.com' })).toEqual({
      id: 'cust1',
      name: 'Sam',
      email: 'sam@test.com',
      phone: '',
      avatar: '',
      tier: 'Standard',
      dob: undefined,
      address: '',
      notes: '',
      kycStatus: 'Pending',
    });
  });

  it('maps ApiBooking with multi-asset label and extracted cancellation reason', () => {
    const mapped = mapApiBooking({
      id: 'b1',
      customer_id: 'cust1',
      customers: { name: 'Alex', email: 'alex@test.com', phone: '99999' },
      booking_assets: [
        { asset_id: 'a1', assets: { id: 'a1', name: 'Sony A7', sku: 'CAM-A7', daily_rate: 1000 } },
        { asset_id: 'a2', assets: { id: 'a2', name: '24-70mm', sku: 'LENS-2470', daily_rate: 500 } },
      ],
      start_date: '2026-12-18T12:00:00.000Z',
      end_date: '2026-12-20T12:00:00.000Z',
      status: 'Cancelled',
      notes: 'Fragile\nCancellation Reason: Client rescheduled',
      total_amount: 4500,
      place_of_supply: 'Kerala',
    });

    expect(mapped.assetName).toBe('Sony A7 +1 more');
    expect(mapped.assetId).toBe('a1');
    expect(mapped.details).toBe('Fragile');
    expect(mapped.cancellationReason).toBe('Client rescheduled');
    expect(mapped.placeOfSupply).toBe('Kerala');
    expect(mapped.rentedAssets).toHaveLength(2);
    expect(mapped.rentedAssets?.[0]?.sku).toBe('CAM-A7');
    expect(mapped.rentedAssets?.[1]?.sku).toBe('LENS-2470');
  });

  it('maps orphaned ApiBooking with no booking_assets to Deleted / Missing Asset label and preserves asset status', () => {
    const orphan = mapApiBooking({
      id: 'b-orphan',
      customer_id: 'cust1',
      customers: { name: 'Alex', email: 'alex@test.com' },
      booking_assets: [],
      start_date: '2026-12-22T12:00:00.000Z',
      end_date: '2026-12-23T12:00:00.000Z',
      status: 'Ready for Pickup',
      total_amount: 1000,
    });
    expect(orphan.assetName).toBe('Deleted / Missing Asset');
    expect(orphan.rentedAssets).toEqual([]);

    const archived = mapApiBooking({
      id: 'b-arch',
      customer_id: 'cust1',
      customers: { name: 'Alex', email: 'alex@test.com' },
      booking_assets: [
        { asset_id: 'a1', assets: { id: 'a1', name: 'Sony FX3', daily_rate: 2500, status: 'Archived' } },
      ],
      start_date: '2026-12-22T12:00:00.000Z',
      end_date: '2026-12-23T12:00:00.000Z',
      status: 'Ready for Pickup',
      total_amount: 2500,
    });
    expect(archived.rentedAssets?.[0]?.status).toBe('Archived');
  });

  it('maps ApiMaintenanceLog preserving rawDate for date comparisons', () => {
    const mapped = mapApiMaintenanceLog({
      id: 'm1',
      asset_id: 'a1',
      description: 'Sensor Cleaning',
      date: '2026-12-28',
      status: 'Pending',
      technician: 'Sam',
      cost: 400,
    });

    expect(mapped.rawDate).toBe('2026-12-28');
    expect(mapped.date).toContain('Dec');
    expect(mapped.title).toBe('Sensor Cleaning');
  });

  it('maps ApiNotification', () => {
    const mapped = mapApiNotification({
      id: 'n1',
      title: 'New Booking',
      message: 'Created',
      type: 'success',
      created_at: new Date().toISOString(),
      is_read: false,
      link: '/bookings',
    });

    expect(mapped.isRead).toBe(false);
    expect(mapped.link).toBe('/bookings');
    expect(mapped.time).toBeTruthy();
  });
});
