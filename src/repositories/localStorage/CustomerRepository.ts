import type { Customer } from '@/types';
import type { ICustomerRepository } from '@/repositories/interfaces';
import { LocalStorageBase } from './BaseRepository';
import { STORAGE_KEYS } from '@/constants';

export class CustomerRepository
  extends LocalStorageBase<Customer>
  implements ICustomerRepository
{
  constructor() {
    super(STORAGE_KEYS.CUSTOMERS);
  }
}
