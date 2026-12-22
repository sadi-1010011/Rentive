import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AssetDeleteDialog } from '../AssetDeleteDialog';
import { assetsApi } from '@/api';
import type { Asset } from '@/types';

vi.mock('@/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api')>();
  return {
    ...actual,
    assetsApi: {
      ...actual.assetsApi,
      checkDeletion: vi.fn(),
    },
  };
});

const sampleAsset: Asset = {
  id: 'asset-1',
  name: 'Sony A7IV',
  category: 'Cameras',
  sku: 'CAM-001',
  image: '/default-asset.svg',
  rate: 2500,
  replacementValue: 50000,
  healthScore: 100,
  status: 'Available',
  utilization: 0,
};

describe('AssetDeleteDialog', () => {
  it('shows blocking booking details and offers Archive Instead when deletion is blocked', async () => {
    const user = userEvent.setup();
    const onArchive = vi.fn();
    const onConfirmDelete = vi.fn();

    vi.mocked(assetsApi.checkDeletion).mockResolvedValueOnce({
      assetId: 'asset-1',
      assetName: 'Sony A7IV',
      status: 'Available',
      canDelete: false,
      canArchive: true,
      blockingBookings: [
        {
          id: '8af55397-8558-40ac-9208-d222c5c58c76',
          reference: '#8AF55397',
          status: 'Ready for Pickup',
          customerName: 'RETEST Customer',
          startDate: '2026-12-22T12:00:00Z',
          endDate: '2026-12-23T12:00:00Z',
        },
      ],
      blockingMaintenance: [],
      message:
        'Cannot delete "Sony A7IV" because it is referenced by booking #8AF55397 (RETEST Customer, Ready for Pickup). Archive it instead to preserve history.',
    });

    render(
      <MemoryRouter>
        <AssetDeleteDialog
          asset={sampleAsset}
          onClose={vi.fn()}
          onConfirmDelete={onConfirmDelete}
          onArchive={onArchive}
          isDeleting={false}
          isArchiving={false}
        />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Cannot Delete Asset')).toBeInTheDocument();
    });

    expect(screen.getAllByText(/#8AF55397/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('RETEST Customer')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Archive Instead/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Delete Asset/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Archive Instead/i }));
    expect(onArchive).toHaveBeenCalledWith(sampleAsset);
    expect(onConfirmDelete).not.toHaveBeenCalled();
  });

  it('transitions to Archive Instead if delete fails with ASSET_DELETE_BLOCKED race', async () => {
    const user = userEvent.setup();
    vi.mocked(assetsApi.checkDeletion).mockResolvedValueOnce({
      assetId: 'asset-1',
      assetName: 'Sony A7IV',
      status: 'Available',
      canDelete: true,
      canArchive: true,
      blockingBookings: [],
      blockingMaintenance: [],
      message: null,
    });

    const onConfirmDelete = vi.fn((_asset, onBlocked) => {
      onBlocked({
        message: 'Cannot delete "Sony A7IV" because it is referenced by booking #ABC12345.',
        canArchive: true,
        blockingBookings: [
          {
            id: 'abc12345-0000-0000-0000-000000000000',
            reference: '#ABC12345',
            status: 'Ready for Pickup',
            customerName: 'Race Client',
            startDate: '2026-12-22T12:00:00Z',
            endDate: '2026-12-23T12:00:00Z',
          },
        ],
        blockingMaintenance: [],
      });
    });

    render(
      <MemoryRouter>
        <AssetDeleteDialog
          asset={sampleAsset}
          onClose={vi.fn()}
          onConfirmDelete={onConfirmDelete}
          onArchive={vi.fn()}
          isDeleting={false}
          isArchiving={false}
        />
      </MemoryRouter>,
    );

    const deleteBtn = await screen.findByRole('button', { name: /Delete Asset/i });
    await user.click(deleteBtn);

    expect(onConfirmDelete).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Cannot Delete Asset')).toBeInTheDocument();
    expect(screen.getAllByText(/#ABC12345/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: /Archive Instead/i })).toBeInTheDocument();
  });
});
