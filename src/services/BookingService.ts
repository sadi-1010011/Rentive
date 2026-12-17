/**
 * BookingService — business logic for booking lifecycle management.
 */

import type { Booking, BookingStatus, DeliveryType, InsuranceType, Asset, Customer } from '@/types';
import type { IBookingRepository, IAssetRepository } from '@/repositories/interfaces';
import { generateId, calculateDaysBetween } from '@/lib/utils';
import { TAX_RATE, DELIVERY_FEE, INSURANCE_RATES, SECURITY_DEPOSIT } from '@/constants';

export class BookingService {
  constructor(
    private readonly bookingRepo: IBookingRepository,
    private readonly assetRepo: IAssetRepository,
  ) {}

  getAll(): Booking[] {
    return this.bookingRepo.getAll();
  }

  getById(id: string): Booking | null {
    return this.bookingRepo.getById(id);
  }

  getByStatus(status: BookingStatus): Booking[] {
    return this.getAll().filter((b) => b.status === status);
  }

  getUpcoming(): Booking[] {
    return this.getAll().filter(
      (b) => b.status === 'Ready for Pickup' || b.status === 'Overdue Payment',
    );
  }

  getActive(): Booking[] {
    return this.getAll().filter((b) => b.status === 'Out for Delivery' || b.status === 'Active');
  }

  getCompleted(): Booking[] {
    return this.getAll().filter((b) => b.status === 'Completed');
  }

  create(
    customer: Customer,
    asset: Asset,
    startDate: string,
    endDate: string,
    deliveryType: DeliveryType,
    insuranceType: InsuranceType,
  ): Booking {
    const total = this.calculateTotal(asset.rate, startDate, endDate, deliveryType, insuranceType);

    const booking: Booking = {
      id: generateId('B'),
      customerName: customer.name,
      customerEmail: customer.email,
      customerAvatar: customer.avatar,
      customerTier: customer.tier,
      assetName: asset.name,
      assetId: asset.id,
      startDate,
      endDate,
      status: 'Ready for Pickup',
      details: 'Booking created. Awaiting pickup or delivery.',
      total,
      deliveryType,
      insuranceType,
    };

    // Mark asset as Rented
    this.assetRepo.update(asset.id, { status: 'Rented' });

    return this.bookingRepo.create(booking);
  }

  updateStatus(id: string, newStatus: BookingStatus): Booking | null {
    const booking = this.bookingRepo.getById(id);
    if (!booking) return null;

    // Validate status transition
    if (!this.isValidTransition(booking.status, newStatus)) {
      return null;
    }

    // If completing or cancelling, release the asset
    if ((newStatus === 'Completed' || newStatus === 'Cancelled') && booking.assetId) {
      this.assetRepo.update(booking.assetId, { status: 'Available' });
    }

    return this.bookingRepo.update(id, { status: newStatus });
  }

  update(id: string, data: Partial<Booking>): Booking | null {
    return this.bookingRepo.update(id, data);
  }

  /**
   * Check if an asset has conflicting bookings for a given date range.
   */
  hasConflict(
    assetId: string,
    startDate: string,
    endDate: string,
    excludeBookingId?: string,
  ): boolean {
    const bookings = this.getAll().filter(
      (b) =>
        b.assetId === assetId &&
        b.id !== excludeBookingId &&
        b.status !== 'Completed' &&
        b.status !== 'Cancelled',
    );

    const start = new Date(startDate).getTime();
    const end = new Date(endDate).getTime();

    return bookings.some((b) => {
      const bStart = new Date(b.startDate).getTime();
      const bEnd = new Date(b.endDate).getTime();
      return start < bEnd && end > bStart; // Overlapping ranges
    });
  }

  /**
   * Get booked date ranges for a specific asset.
   */
  getBookedDatesForAsset(assetId: string): Array<{ start: string; end: string }> {
    return this.getAll()
      .filter((b) => b.assetId === assetId && b.status !== 'Completed' && b.status !== 'Cancelled')
      .map((b) => ({ start: b.startDate, end: b.endDate }));
  }

  /**
   * Calculate the total cost for a booking.
   */
  calculateTotal(
    dailyRate: number,
    startDate: string,
    endDate: string,
    deliveryType: DeliveryType,
    insuranceType: InsuranceType,
  ): number {
    const days = calculateDaysBetween(startDate, endDate);
    const subtotal = dailyRate * days;
    const deliveryFee = deliveryType === 'Delivery' ? DELIVERY_FEE : 0;
    const insuranceFee = INSURANCE_RATES[insuranceType] * days;
    return subtotal + deliveryFee + insuranceFee;
  }

  /**
   * Calculate taxes for a total.
   */
  calculateTaxes(total: number): number {
    return Math.round(total * TAX_RATE);
  }

  /**
   * Calculate grand total including taxes and deposit.
   */
  calculateGrandTotal(total: number): number {
    return total + this.calculateTaxes(total) + SECURITY_DEPOSIT;
  }

  /**
   * Get total revenue from all bookings.
   */
  getTotalRevenue(): number {
    return this.getAll()
      .filter((b) => b.status !== 'Cancelled')
      .reduce((sum, b) => sum + b.total, 0);
  }

  /**
   * Validate booking status transitions.
   */
  private isValidTransition(from: BookingStatus, to: BookingStatus): boolean {
    const transitions: Record<BookingStatus, BookingStatus[]> = {
      Draft: ['Ready for Pickup', 'Out for Delivery', 'Cancelled'],
      Upcoming: ['Ready for Pickup', 'Active', 'Out for Delivery', 'Cancelled'],
      'Ready for Pickup': ['Active', 'Out for Delivery', 'Cancelled'],
      'Overdue Payment': ['Ready for Pickup', 'Cancelled'],
      'Out for Delivery': ['Active', 'Cancelled'],
      Active: ['Completed', 'Cancelled'],
      Completed: [],
      Cancelled: [],
    };
    return transitions[from]?.includes(to) ?? false;
  }

  search(query: string): Booking[] {
    const q = query.toLowerCase();
    return this.getAll().filter(
      (b) =>
        b.customerName.toLowerCase().includes(q) ||
        b.assetName.toLowerCase().includes(q) ||
        b.id.toLowerCase().includes(q),
    );
  }
}
