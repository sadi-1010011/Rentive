import type { AnalyticsReportDto, AnalyticsRevenuePoint, AnalyticsTopAsset } from '@/types/api';

export function buildAnalyticsCsv(
  data: AnalyticsReportDto | undefined,
  revenueData: AnalyticsRevenuePoint[],
  topYieldingAssetsData: AnalyticsTopAsset[],
): string {
  const rows: string[][] = [
    ['Metric', 'Value'],
    ['Net Profit', data?.summary?.totalProfit || '0'],
    ['Gross Revenue', data?.summary?.grossRevenue || data?.summary?.totalProfit || '0'],
    ['Maintenance Expenses', data?.summary?.totalExpenses || '0'],
    ['Avg Utilization', data?.summary?.avgUtil || '0%'],
    ['Service Tickets', data?.summary?.serviceTickets || '0 Active'],
    ['Avg Rental Term', data?.summary?.avgRentalTerm || '0 Days'],
    ['YTD Revenue', data?.summary?.ytdRevenue || '0'],
    [],
    ['Month', 'Revenue'],
    ...revenueData.map((r) => [r.month, String(r.value)]),
    [],
    ['Top Asset', 'ID', 'Utilization', 'Earnings'],
    ...topYieldingAssetsData.map((a) => [a.name, a.id, a.utilization, a.earnings]),
  ];

  return rows
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');
}

export function triggerCsvDownload(csv: string, filename: string): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
