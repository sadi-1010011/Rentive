import type { MaintenanceLog } from '@/types';

export const INITIAL_LOGS: MaintenanceLog[] = [
  {
    id: 'ML-001',
    title: 'Routine Servicing',
    date: 'Oct 1, 2024',
    technician: 'Alex T.',
    status: 'Completed',
    cost: 1500,
    description: 'Standard checkup and cleaning.',
  },
  {
    id: 'ML-002',
    title: 'Firmware Update',
    date: 'Sep 15, 2024',
    technician: 'System',
    status: 'Completed',
    cost: 0,
    description: 'Updated system firmware to latest stable version.',
  },
];
