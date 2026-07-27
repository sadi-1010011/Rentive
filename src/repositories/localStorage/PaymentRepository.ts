import type { Payment } from '@/types';
import type { IPaymentRepository } from '@/repositories/interfaces';
import { LocalStorageBase } from './BaseRepository';
import { STORAGE_KEYS } from '@/constants';

export class PaymentRepository
  extends LocalStorageBase<Payment>
  implements IPaymentRepository
{
  constructor() {
    super(STORAGE_KEYS.PAYMENTS);
  }

  getByBookingId(bookingId: string): Payment[] {
    return this.readAll().filter((p) => p.bookingId === bookingId);
  }

  getByCustomerId(customerId: string): Payment[] {
    return this.readAll().filter((p) => p.customerId === customerId);
  }
}
