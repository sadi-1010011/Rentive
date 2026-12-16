/**
 * AnalyticsService — aggregate metrics computation from real data.
 */

import type {
  IAssetRepository,
  IBookingRepository,
  IPaymentRepository,
} from '@/repositories/interfaces';
import { calculateDaysBetween } from '@/lib/utils';

export interface RevenueDataPoint {
  month: string;
  revenue: number;
}

export interface CategoryUtilization {
  category: string;
  utilization: number;
  assetCount: number;
}

export interface TopAsset {
  id: string;
  name: string;
  category: string;
  earnings: number;
  bookingCount: number;
  utilization: number;
}

export interface AnalyticsMetrics {
  totalRevenue: number;
  avgUtilization: number;
  maintenanceCount: number;
  avgRentalDays: number;
  totalAssets: number;
  totalBookings: number;
  activeBookings: number;
}

export class AnalyticsService {
  constructor(
    private readonly assetRepo: IAssetRepository,
    private readonly bookingRepo: IBookingRepository,
    private readonly paymentRepo: IPaymentRepository,
  ) {}

  getMetrics(): AnalyticsMetrics {
    const assets = this.assetRepo.getAll();
    const bookings = this.bookingRepo.getAll();
    const activeBookings = bookings.filter(
      (b) => b.status !== 'Completed' && b.status !== 'Cancelled',
    );

    const totalRevenue = bookings
      .filter((b) => b.status !== 'Cancelled')
      .reduce((sum, b) => sum + b.total, 0);

    const avgUtilization =
      assets.length > 0
        ? Math.round(assets.reduce((sum, a) => sum + a.utilization, 0) / assets.length)
        : 0;

    const maintenanceCount = assets.filter((a) => a.status === 'Maintenance').length;

    const completedBookings = bookings.filter(
      (b) => b.status === 'Completed' || b.status === 'Active',
    );
    const avgRentalDays =
      completedBookings.length > 0
        ? Math.round(
            completedBookings.reduce(
              (sum, b) => sum + calculateDaysBetween(b.startDate, b.endDate),
              0,
            ) / completedBookings.length,
          )
        : 0;

    return {
      totalRevenue,
      avgUtilization,
      maintenanceCount,
      avgRentalDays,
      totalAssets: assets.length,
      totalBookings: bookings.length,
      activeBookings: activeBookings.length,
    };
  }

  getCategoryUtilization(): CategoryUtilization[] {
    const assets = this.assetRepo.getAll();
    const categoryMap = new Map<string, { total: number; count: number }>();

    assets.forEach((asset) => {
      const existing = categoryMap.get(asset.category) || { total: 0, count: 0 };
      categoryMap.set(asset.category, {
        total: existing.total + asset.utilization,
        count: existing.count + 1,
      });
    });

    return Array.from(categoryMap.entries())
      .map(([category, data]) => ({
        category,
        utilization: Math.round(data.total / data.count),
        assetCount: data.count,
      }))
      .sort((a, b) => b.utilization - a.utilization);
  }

  getTopAssets(limit: number = 5): TopAsset[] {
    const assets = this.assetRepo.getAll();
    const bookings = this.bookingRepo.getAll();

    return assets
      .map((asset) => {
        const assetBookings = bookings.filter(
          (b) => b.assetId === asset.id && b.status !== 'Cancelled',
        );
        const earnings = assetBookings.reduce((sum, b) => sum + b.total, 0);

        return {
          id: asset.id,
          name: asset.name,
          category: asset.category,
          earnings,
          bookingCount: assetBookings.length,
          utilization: asset.utilization,
        };
      })
      .sort((a, b) => b.earnings - a.earnings)
      .slice(0, limit);
  }

  getMonthlyRevenue(months: number = 6): RevenueDataPoint[] {
    const bookings = this.bookingRepo.getAll().filter((b) => b.status !== 'Cancelled');
    const now = new Date();
    const result: RevenueDataPoint[] = [];

    for (let i = months - 1; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthLabel = date.toLocaleDateString('en-US', { month: 'short' });
      const monthStart = date.getTime();
      const monthEnd = new Date(date.getFullYear(), date.getMonth() + 1, 0).getTime();

      const monthRevenue = bookings
        .filter((b) => {
          const bookingDate = new Date(b.startDate).getTime();
          return bookingDate >= monthStart && bookingDate <= monthEnd;
        })
        .reduce((sum, b) => sum + b.total, 0);

      result.push({ month: monthLabel, revenue: monthRevenue });
    }

    return result;
  }
}
