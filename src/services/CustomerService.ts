/**
 * CustomerService — business logic for customer management.
 */

import type { Customer, CreateCustomerInput } from '@/types';
import type { ICustomerRepository, IBookingRepository } from '@/repositories/interfaces';
import { generateId } from '@/lib/utils';
import { DEFAULT_AVATAR } from '@/constants';

export class CustomerService {
  constructor(
    private readonly customerRepo: ICustomerRepository,
    private readonly bookingRepo: IBookingRepository,
  ) {}

  getAll(): Customer[] {
    return this.customerRepo.getAll();
  }

  getById(id: string): Customer | null {
    return this.customerRepo.getById(id);
  }

  create(input: CreateCustomerInput): Customer {
    const customer: Customer = {
      id: generateId('C'),
      name: input.name,
      email: input.email,
      phone: input.phone || '',
      tier: input.tier,
      dob: input.dob,
      avatar: DEFAULT_AVATAR,
    };
    return this.customerRepo.create(customer);
  }

  update(id: string, data: Partial<Customer>): Customer | null {
    return this.customerRepo.update(id, data);
  }

  /**
   * Delete a customer. Prevents deletion if they have active bookings.
   */
  delete(id: string): { success: boolean; error?: string } {
    const customer = this.customerRepo.getById(id);
    if (!customer) return { success: false, error: 'Customer not found' };

    const activeBookings = this.bookingRepo
      .getAll()
      .filter(
        (b) =>
          b.customerEmail === customer.email &&
          b.status !== 'Completed' &&
          b.status !== 'Cancelled',
      );

    if (activeBookings.length > 0) {
      return { success: false, error: 'Cannot delete customer with active bookings' };
    }

    return { success: this.customerRepo.delete(id) };
  }

  search(query: string): Customer[] {
    const q = query.toLowerCase();
    return this.getAll().filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.includes(q),
    );
  }

  getByTier(tier: string): Customer[] {
    return this.getAll().filter((c) => c.tier === tier);
  }
}
