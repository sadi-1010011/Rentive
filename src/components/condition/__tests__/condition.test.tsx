import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { CategoryForm } from '@/components/categories/CategoryForm';
import { AssetOverviewTab } from '@/components/inventory/AssetDetails/AssetOverviewTab';
import { AssetHistoryTab } from '@/components/inventory/AssetDetails/AssetHistoryTab';
import { HandoverConfirmDialog } from '@/components/shared/HandoverConfirmDialog';
import { ReturnBookingModal } from '@/components/shared/ReturnBookingModal';
import { bookingsApi, assetsApi } from '@/api';
import {
  computeTargetDimensions,
  HEIC_UNSUPPORTED_MESSAGE,
  validateConditionImageFile,
} from '@/lib/imageCompression';
import {
  getDefaultChecklistForCategory,
  resolveChecklistTemplate,
  slugifyChecklistItemId,
} from '@/lib/domain/conditionChecklists';
import type { Asset, Booking } from '@/types';

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

const makeBooking = (overrides: Partial<Booking> = {}): Booking => ({
  id: 'booking-12345678',
  customerName: 'Vikram Menon',
  customerEmail: 'vikram@example.com',
  customerTier: 'Standard',
  assetName: 'Sony A7 IV',
  assetId: 'asset-1',
  startDate: 'Dec 20, 2026',
  endDate: 'Dec 21, 2026',
  rawStartDate: '2026-12-20T04:30:00.000Z',
  rawEndDate: '2026-12-21T04:30:00.000Z',
  pickupAt: '2026-12-20T04:30:00.000Z',
  returnAt: '2026-12-21T04:30:00.000Z',
  bookingTimezone: 'Asia/Kolkata',
  status: 'Active',
  details: '',
  total: 2400,
  subtotal: 2400,
  deliveryType: 'Pickup',
  insuranceType: 'None',
  rentedAssets: [{ id: 'asset-1', name: 'Sony A7 IV', rate: 2400, status: 'Rented' }],
  ...overrides,
});

describe('imageCompression validation & resizing', () => {
  it('rejects HEIC/HEIF and non-image files with friendly messages', () => {
    expect(validateConditionImageFile({ type: 'image/heic', name: 'IMG_1.HEIC', size: 1000 })).toEqual({
      valid: false,
      error: HEIC_UNSUPPORTED_MESSAGE,
    });
    expect(validateConditionImageFile({ type: 'application/pdf', name: 'doc.pdf', size: 1000 }).valid).toBe(false);
    expect(validateConditionImageFile({ type: 'image/webp', name: 'ok.webp', size: 2048 }).valid).toBe(true);
    expect(validateConditionImageFile({ type: 'image/jpeg', name: 'ok.jpg', size: 2048 }).valid).toBe(true);
  });

  it('scales dimensions down to max 1600px preserving aspect ratio', () => {
    expect(computeTargetDimensions(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(computeTargetDimensions(800, 600, 1600)).toEqual({ width: 800, height: 600 });
  });
});

describe('conditionChecklists helpers', () => {
  it('provides camera defaults and prefers custom template', () => {
    expect(getDefaultChecklistForCategory('Cameras').map((i) => i.id)).toEqual([
      'body',
      'lens',
      'battery',
      'charger',
      'card',
      'bag',
    ]);
    expect(
      resolveChecklistTemplate([{ id: 'custom-1', label: 'ND Filter' }], 'Cameras'),
    ).toEqual([{ id: 'custom-1', label: 'ND Filter' }]);
    expect(slugifyChecklistItemId('Extra Battery', new Set(['extra-battery']))).toBe(
      'extra-battery-2',
    );
  });
});

describe('CategoryForm checklist editor', () => {
  it('lets shop add an item and submits custom checklistTemplate', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(
      <MemoryRouter>
        <CategoryForm
          isEditing={false}
          isSubmitting={false}
          onCancel={vi.fn()}
          onSubmitValues={onSubmit}
        />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/Category Title/i), 'Cameras');
    await user.type(screen.getByLabelText(/New checklist item/i), 'ND Filter');
    await user.click(screen.getByRole('button', { name: /^Add$/i }));
    await user.click(screen.getByRole('button', { name: /Create Category/i }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Cameras',
        checklistTemplate: expect.arrayContaining([
          expect.objectContaining({ id: 'nd-filter', label: 'ND Filter' }),
        ]),
      }),
    );
  });
});

describe('HandoverConfirmDialog one-tap skip', () => {
  it('allows skipping photos & checklist in one tap', () => {
    const onConfirm = vi.fn();
    render(
      <HandoverConfirmDialog
        booking={makeBooking({ status: 'Ready for Pickup' })}
        isEarly={false}
        onClose={vi.fn()}
        onConfirm={onConfirm}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Skip & Hand Over/i }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});

describe('ReturnBookingModal side-by-side, quarantine warnings & damage fee link', () => {
  it('shows handover evidence, auto-quarantine banner on Damaged, optional toggle on Missing', async () => {
    vi.spyOn(bookingsApi, 'getCondition').mockResolvedValue({
      bookingId: 'booking-12345678',
      bookingStatus: 'Active',
      events: [
        {
          id: 'ev-h1',
          tenant_id: 't1',
          booking_id: 'booking-12345678',
          asset_id: 'asset-1',
          event_type: 'handover',
          recorded_at: '2026-12-20T04:30:00.000Z',
          recorded_by: 't1',
          notes: 'Clean at pickup',
          has_damage: false,
          has_missing: false,
          quarantine_requested: false,
          locked_at: null,
          checklist_snapshot: [{ id: 'lens', label: 'Lens & mount', status: 'ok' }],
        },
      ],
      photos: [
        {
          id: 'photo-h1',
          tenant_id: 't1',
          booking_id: 'booking-12345678',
          asset_id: 'asset-1',
          condition_event_id: 'ev-h1',
          event_type: 'handover',
          storage_path: 't1/b/handover/p.webp',
          mime_type: 'image/webp',
          file_size_bytes: 1200,
          status: 'ready',
          caption: 'Handover front',
          uploaded_by: 't1',
          uploaded_at: '2026-12-20T04:30:00.000Z',
          signed_url: 'https://example.com/signed-handover.webp',
          signed_url_expires_in: 300,
        },
      ],
      photoPaymentLinks: [],
      locks: { handoverLockedByAsset: { 'asset-1': false }, returnLocked: false },
    });

    const onConfirm = vi.fn();
    render(
      <ReturnBookingModal
        booking={makeBooking()}
        currencySymbol="₹"
        onClose={vi.fn()}
        onConfirm={onConfirm}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('Clean at pickup')).toBeInTheDocument();
    });

    // Missing warns only, quarantine checkbox default OFF
    const missingBtn = screen.getByRole('button', { name: /^Missing$/i });
    fireEvent.click(missingBtn);
    expect(screen.getByText(/stays bookable unless you quarantine it below/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Quarantine asset until missing item is resolved/i)).not.toBeChecked();

    // Damaged shows auto-quarantine banner
    const damagedBtn = screen.getByRole('button', { name: /^Damaged$/i });
    fireEvent.click(damagedBtn);
    expect(screen.getByText(/automatically quarantined/i)).toBeInTheDocument();
  });
});

describe('AssetOverviewTab quarantine banner & AssetHistoryTab thumbnails', () => {
  it('renders Quarantined (Damage) banner and triggers onClearQuarantine', () => {
    const onClear = vi.fn();
    const asset: Asset = {
      id: 'asset-1',
      name: 'Sony A7 IV',
      category: 'Cameras',
      sku: 'CAM-001',
      image: '',
      rate: 2400,
      replacementValue: 200000,
      healthScore: 95,
      status: 'Maintenance',
      utilization: 40,
      quarantinedAt: '2026-12-30T10:00:00.000Z',
      quarantineReason: 'Damaged: Lens scratch',
      quarantineBookingId: 'booking-12345678',
    };

    render(
      <MemoryRouter>
        <AssetOverviewTab
          asset={asset}
          effectiveStatus="Maintenance"
          currencySymbol="₹"
          isUpdatingStatus={false}
          onUpdateStatus={vi.fn()}
          onClearQuarantine={onClear}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Quarantined \(Damage\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Damaged: Lens scratch/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Clear Quarantine/i }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('renders condition thumbnails and Damage badge in AssetHistoryTab', async () => {
    vi.spyOn(assetsApi, 'getConditionHistory').mockResolvedValue({
      assetId: 'asset-1',
      events: [
        {
          id: 'ev-r1',
          tenant_id: 't1',
          booking_id: 'booking-12345678',
          asset_id: 'asset-1',
          event_type: 'return',
          recorded_at: '2026-12-21T04:30:00.000Z',
          recorded_by: 't1',
          notes: null,
          has_damage: true,
          has_missing: false,
          quarantine_requested: false,
          locked_at: '2026-12-21T04:30:00.000Z',
          checklist_snapshot: [],
        },
      ],
      photos: [
        {
          id: 'photo-r1',
          tenant_id: 't1',
          booking_id: 'booking-12345678',
          asset_id: 'asset-1',
          condition_event_id: 'ev-r1',
          event_type: 'return',
          storage_path: 't1/b/return/p.webp',
          mime_type: 'image/webp',
          file_size_bytes: 1200,
          status: 'ready',
          caption: 'Return lens photo',
          uploaded_by: 't1',
          uploaded_at: '2026-12-21T04:30:00.000Z',
          signed_url: 'https://example.com/signed-return.webp',
          signed_url_expires_in: 300,
        },
      ],
    });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <AssetHistoryTab
            assetId="asset-1"
            bookings={[makeBooking({ status: 'Completed' })]}
            onSelectBooking={vi.fn()}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Damage')).toBeInTheDocument();
      expect(screen.getByAltText('Return lens photo')).toBeInTheDocument();
    });
  });
});
