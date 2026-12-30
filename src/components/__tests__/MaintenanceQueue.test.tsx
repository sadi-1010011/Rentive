import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import Maintenance from '@/components/Maintenance';
import { assetsApi, maintenanceApi } from '@/api';

vi.mock('@/api', () => ({
  assetsApi: {
    list: vi.fn(),
  },
  maintenanceApi: {
    listAllPaginated: vi.fn(),
    summary: vi.fn(),
    create: vi.fn(),
    updateStatus: vi.fn(),
  },
}));

function renderMaintenance() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <Maintenance />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Maintenance queue page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(assetsApi.list).mockResolvedValue([]);
  });

  it('shows loading skeleton while fetching and never flashes empty state', () => {
    vi.mocked(maintenanceApi.summary).mockReturnValue(new Promise(() => {}));
    vi.mocked(maintenanceApi.listAllPaginated).mockReturnValue(new Promise(() => {}));

    renderMaintenance();
    expect(screen.getByTestId('maintenance-loading')).toBeInTheDocument();
    expect(screen.queryByText(/No pending maintenance tickets/i)).not.toBeInTheDocument();
  });

  it('shows error state on failure and Retry refetches queue and summary', async () => {
    vi.mocked(maintenanceApi.summary)
      .mockRejectedValueOnce(new Error('500'))
      .mockResolvedValueOnce({
        pendingCount: 1,
        overdueCount: 0,
        completedCount: 0,
        totalSpend: 0,
        totalCount: 1,
      });

    vi.mocked(maintenanceApi.listAllPaginated)
      .mockRejectedValueOnce(new Error('500'))
      .mockResolvedValueOnce({
        data: [
          {
            id: 'm1',
            asset_id: 'a1',
            description: 'Repair — COND30 scratch',
            date: '2026-12-30',
            status: 'Pending',
            cost: 0,
            technician: undefined,
            assets: {
              id: 'a1',
              name: 'COND30 Camera',
              sku: 'COND30-001',
              image_url: null,
              status: 'Maintenance',
            },
          },
        ],
        meta: { page: 1, limit: 20, total: 1, totalPages: 1, hasMore: false },
      });

    renderMaintenance();

    await waitFor(() => {
      expect(screen.getByText(/Could not load maintenance logs/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));

    await waitFor(() => {
      expect(screen.getByText(/Repair — COND30 scratch/i)).toBeInTheDocument();
    });
    expect(screen.getByText('COND30 Camera')).toBeInTheDocument();
    expect(maintenanceApi.listAllPaginated).toHaveBeenCalledTimes(2);
    expect(maintenanceApi.summary).toHaveBeenCalledTimes(2);
  });

  it('filters tickets by Completed and marks Pending ticket completed', async () => {
    vi.mocked(maintenanceApi.summary).mockResolvedValue({
      pendingCount: 1,
      overdueCount: 0,
      completedCount: 1,
      totalSpend: 500,
      totalCount: 2,
    });
    vi.mocked(maintenanceApi.updateStatus).mockResolvedValue({} as never);
    vi.mocked(maintenanceApi.listAllPaginated).mockImplementation(async ({ status }) => {
      if (status === 'Completed') {
        return {
          data: [
            {
              id: 'm-done',
              asset_id: 'a1',
              description: 'Damage quarantine from return (#9BE651AA): COND30 scratch',
              date: '2026-12-30',
              status: 'Completed',
              cost: 500,
              technician: undefined,
              assets: {
                id: 'a1',
                name: 'COND30 Camera',
                sku: 'COND30-001',
                image_url: null,
                status: 'Available',
              },
            },
          ],
          meta: { page: 1, limit: 20, total: 1, totalPages: 1, hasMore: false },
        };
      }
      return {
        data: [
          {
            id: 'm-pending',
            asset_id: 'a1',
            description: 'Repair — COND30 scratch',
            date: '2026-12-30',
            status: 'Pending',
            cost: 0,
            technician: undefined,
            assets: {
              id: 'a1',
              name: 'COND30 Camera',
              sku: 'COND30-001',
              image_url: null,
              status: 'Maintenance',
            },
          },
        ],
        meta: { page: 1, limit: 20, total: 1, totalPages: 1, hasMore: false },
      };
    });

    renderMaintenance();

    await waitFor(() => {
      expect(screen.getByText(/Repair — COND30 scratch/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Mark Completed/i }));
    await waitFor(() => {
      expect(maintenanceApi.updateStatus).toHaveBeenCalledWith('m-pending', 'Completed');
    });

    fireEvent.click(screen.getByRole('tab', { name: /^Completed$/i }));
    await waitFor(() => {
      expect(
        screen.getByText(/Damage quarantine from return \(#9BE651AA\): COND30 scratch/i),
      ).toBeInTheDocument();
    });
  });
});
