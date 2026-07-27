/**
 * PaymentService — business logic for payment tracking.
 */

import type { Payment, PaymentStatus } from '@/types';
import type { IPaymentRepository } from '@/repositories/interfaces';
import { generateId } from '@/lib/utils';

export class PaymentService {
  constructor(private readonly repo: IPaymentRepository) {}

  getAll(): Payment[] {
    return this.repo.getAll();
  }

  getById(id: string): Payment | null {
    return this.repo.getById(id);
  }

  getByBookingId(bookingId: string): Payment[] {
    return this.repo.getByBookingId(bookingId);
  }

  getByCustomerId(customerId: string): Payment[] {
    return this.repo.getByCustomerId(customerId);
  }

  create(data: Omit<Payment, 'id'>): Payment {
    const payment: Payment = {
      ...data,
      id: generateId('PAY'),
    };
    return this.repo.create(payment);
  }

  updateStatus(id: string, status: PaymentStatus): Payment | null {
    return this.repo.update(id, { status });
  }

  getTotalRevenue(): number {
    return this.getAll()
      .filter((p) => p.status === 'Paid' || p.status === 'Partial')
      .reduce((sum, p) => sum + p.amount, 0);
  }

  getOutstandingBalance(): number {
    return this.getAll()
      .filter((p) => p.status === 'Pending' || p.status === 'Overdue')
      .reduce((sum, p) => sum + p.amount, 0);
  }

  search(query: string): Payment[] {
    const q = query.toLowerCase();
    return this.getAll().filter(
      (p) =>
        p.customerName.toLowerCase().includes(q) ||
        p.bookingId.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q),
    );
  }
}
