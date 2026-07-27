/**
 * Repository interfaces defining the data access contract.
 * These interfaces allow swapping localStorage for a real API backend
 * without changing any UI or service code.
 */

import type {
  Asset,
  Booking,
  Customer,
  Category,
  Payment,
  MaintenanceLog,
  AppNotification,
} from '@/types';

export interface IAssetRepository {
  getAll(): Asset[];
  getById(id: string): Asset | null;
  create(asset: Asset): Asset;
  update(id: string, data: Partial<Asset>): Asset | null;
  delete(id: string): boolean;
}

export interface IBookingRepository {
  getAll(): Booking[];
  getById(id: string): Booking | null;
  create(booking: Booking): Booking;
  update(id: string, data: Partial<Booking>): Booking | null;
  delete(id: string): boolean;
}

export interface ICustomerRepository {
  getAll(): Customer[];
  getById(id: string): Customer | null;
  create(customer: Customer): Customer;
  update(id: string, data: Partial<Customer>): Customer | null;
  delete(id: string): boolean;
}

export interface ICategoryRepository {
  getAll(): Category[];
  getById(id: string): Category | null;
  create(category: Category): Category;
  update(id: string, data: Partial<Category>): Category | null;
  delete(id: string): boolean;
}

export interface IPaymentRepository {
  getAll(): Payment[];
  getById(id: string): Payment | null;
  create(payment: Payment): Payment;
  update(id: string, data: Partial<Payment>): Payment | null;
  getByBookingId(bookingId: string): Payment[];
  getByCustomerId(customerId: string): Payment[];
}

export interface IMaintenanceLogRepository {
  getAll(): MaintenanceLog[];
  getByAssetId(assetId: string): MaintenanceLog[];
  create(log: MaintenanceLog): MaintenanceLog;
  update(id: string, data: Partial<MaintenanceLog>): MaintenanceLog | null;
}

export interface INotificationRepository {
  getAll(): AppNotification[];
  create(notification: AppNotification): AppNotification;
  markAsRead(id: string): void;
  markAllAsRead(): void;
  getUnreadCount(): number;
}
