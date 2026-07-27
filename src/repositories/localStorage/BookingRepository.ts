import type { Booking } from '@/types';
import type { IBookingRepository } from '@/repositories/interfaces';
import { LocalStorageBase } from './BaseRepository';
import { STORAGE_KEYS } from '@/constants';

export class BookingRepository
  extends LocalStorageBase<Booking>
  implements IBookingRepository
{
  constructor() {
    super(STORAGE_KEYS.BOOKINGS);
  }
}
