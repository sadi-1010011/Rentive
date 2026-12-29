/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { z } from 'zod/v4';

// ─── Status & Enum Types ───────────────────────────────────────────────────────

export type AssetStatus = 'Available' | 'Rented' | 'Maintenance' | 'Archived';

export type BookingStatus =
  | 'Draft'
  | 'Upcoming'
  | 'Ready for Pickup'
  | 'Overdue Payment'
  | 'Out for Delivery'
  | 'Active'
  | 'Completed'
  | 'Cancelled';

export type CustomerTier = 'Standard' | 'Premium' | 'VIP Gold';

export type DeliveryType = 'Delivery' | 'Pickup';

export type InsuranceType = 'Premium' | 'Basic' | 'None';

export type PaymentMethod = 'Cash' | 'UPI' | 'Card' | 'Bank';

export type DiscountType = 'Percentage' | 'Rupees';

export type BookingTaxType = 'cgst_sgst' | 'igst' | 'single' | 'none';
export type BookingTaxMode = 'exclusive' | 'inclusive';

export type PaymentStatus = 'Paid' | 'Pending' | 'Overdue' | 'Refunded' | 'Partial';

export type NotificationType = 'success' | 'error' | 'warning' | 'info' | 'alert';

export type MaintenanceStatus = 'Completed' | 'Pending';

// ─── Entity Interfaces ─────────────────────────────────────────────────────────

export interface Category {
  id: string;
  title: string;
  description: string;
  itemCount: number;
  image: string;
  checklistTemplate?: Array<{ id: string; label: string }> | null;
}

export interface Asset {
  id: string;
  name: string;
  category: string;
  categoryId?: string | null;
  sku: string;
  image: string;
  rate: number;
  replacementValue: number;
  healthScore: number;
  status: AssetStatus;
  utilization: number;
  quarantinedAt?: string | null;
  quarantineReason?: string | null;
  quarantineBookingId?: string | null;
  quarantineConditionEventId?: string | null;
  quarantineMaintenanceLogId?: string | null;
}

export interface Booking {
  id: string;
  customerId?: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  customerAvatar?: string;
  customerTier: CustomerTier;
  assetName: string;
  assetId?: string;
  startDate: string;
  endDate: string;
  rawStartDate?: string;
  rawEndDate?: string;
  pickupAt?: string | null;
  returnAt?: string | null;
  bookingTimezone?: string | null;
  isLegacyMigrated?: boolean;
  pricingDaysSnapshot?: number | null;
  actualHandoverAt?: string | null;
  actualReturnAt?: string | null;
  createdAt?: string;
  status: BookingStatus;
  details: string;
  total: number;
  deliveryType: DeliveryType;
  insuranceType: InsuranceType;
  subtotal?: number;
  discount?: number;
  taxAmount?: number;
  taxRate?: number;
  taxName?: string | null;
  taxType?: BookingTaxType | null;
  taxMode?: BookingTaxMode | null;
  shopState?: string | null;
  shopGstin?: string | null;
  shopName?: string | null;
  shopAddress?: string | null;
  customerState?: string | null;
  placeOfSupply?: string | null;
  advancePaid?: number;
  securityDeposit?: number;
  paymentMethod?: PaymentMethod | null;
  discountType?: DiscountType | null;
  discountValue?: number | null;
  rentedAssets?: { name: string; id?: string; sku?: string; rate: number; status?: AssetStatus }[];
  cancellationReason?: string;
  ledger?: PaymentLedgerSummary;
}

export interface MaintenanceLog {
  id: string;
  title: string;
  date: string;
  rawDate?: string;
  status: MaintenanceStatus;
  technician: string;
  cost: number;
  description: string;
  assetId?: string;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatar?: string;
  tier: CustomerTier;
  dob?: string;
  address?: string;
  notes?: string;
  kycStatus?: 'Pending' | 'Verified' | 'Rejected' | string;
}

export interface CustomerDocument {
  id: string;
  customerId: string;
  documentType: string;
  documentUrl: string;
  signedUrl?: string | null;
  verificationStatus: 'Pending' | 'Verified' | 'Rejected' | string;
  createdAt?: string | null;
}

export interface BillingSettings {
  taxEnabled: boolean;
  taxName: string;
  taxRate: number;
  taxId: string;
  businessAddress: string;
  businessState?: string;
  businessEmail?: string;
  sacCode?: string;
  invoicePrefix: string;
  invoiceTerms: string;
  logoUrl?: string;
  defaultDeliveryFee: number;
  defaultSecurityDeposit: number;
  insuranceBasicRate: number;
  insurancePremiumRate: number;
}

export type PaymentLedgerKind =
  | 'rent_charge'
  | 'rent_credit'
  | 'advance'
  | 'balance'
  | 'deposit_hold'
  | 'deposit_refund'
  | 'deposit_applied'
  | 'damage_fee'
  | 'late_fee';

export interface PaymentLedgerEntry {
  id: string;
  bookingId: string;
  amount: number;
  kind: PaymentLedgerKind;
  direction?: 1 | -1;
  reversalOf?: string | null;
  method: string;
  paidAt: string;
  note?: string | null;
}

export interface PaymentLedgerSummary {
  rentCharged: number;
  lateFees: number;
  damageFees: number;
  extraFees: number;
  totalCharged: number;
  paymentsCollected: number;
  depositApplied: number;
  collected: number;
  amountDue: number;
  overpaid: number;
  depositHeld: number;
  depositRefunded: number;
  depositBalance: number;
  /** @deprecated Kept optional until BookingPaymentsLedger migration in Phase 3 Part 2 */
  rentPaid?: number;
}

export interface Payment {
  id: string;
  bookingId: string;
  customerId: string;
  customerName: string;
  amount: number;
  status: PaymentStatus;
  date: string;
  method: string;
  description: string;
}

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
}

export interface NotificationPreferences {
  smsAlerts: boolean;
  emailAlerts: boolean;
  lowInventory: boolean;
  weeklyReports: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  businessName: string;
  avatar: string;
  hasCompletedOnboarding: boolean;
  businessType?: string;
  currency?: string;
  timezone?: string;
  phone?: string;
  isDemo?: boolean;
  notifications?: NotificationPreferences;
  billing?: BillingSettings;
}

// ─── Zod Schemas ────────────────────────────────────────────────────────────────

export const assetSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  category: z.string().min(1, 'Category is required'),
  sku: z.string().min(2, 'SKU must be at least 2 characters'),
  image: z.string().url('Must be a valid URL').or(z.literal('')).optional(),
  rate: z.coerce.number().positive('Rate must be greater than 0'),
  replacementValue: z.coerce.number().nonnegative('Must be non-negative').optional(),
});

export type CreateAssetInput = z.infer<typeof assetSchema>;

export const categorySchema = z.object({
  title: z.string().min(2, 'Title must be at least 2 characters'),
  description: z.string().optional(),
  image: z.string().url('Must be a valid URL').or(z.literal('')).optional(),
});

export type CreateCategoryInput = z.infer<typeof categorySchema>;

export const customerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  phone: z.string().optional(),
  dob: z.string().optional(),
  tier: z.enum(['Standard', 'Premium', 'VIP Gold']),
});

export type CreateCustomerInput = z.infer<typeof customerSchema>;

export const bookingDetailsSchema = z.object({
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().min(1, 'End date is required'),
  deliveryType: z.enum(['Delivery', 'Pickup']),
  insuranceType: z.enum(['Premium', 'Basic', 'None']),
});

export type BookingDetailsInput = z.infer<typeof bookingDetailsSchema>;

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  rememberMe: z.boolean().optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const profileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  phone: z.string().optional(),
  company: z.string().optional(),
  currency: z.string(),
  timezone: z.string(),
});

export type ProfileInput = z.infer<typeof profileSchema>;

export const maintenanceSchema = z.object({
  title: z.string().min(2, 'Title is required'),
  technician: z.string().optional(),
  date: z.string().min(1, 'Date is required'),
});

export type MaintenanceInput = z.infer<typeof maintenanceSchema>;

// ─── Input Types for Services ───────────────────────────────────────────────────

export type UpdateAssetInput = Partial<Omit<Asset, 'id'>>;
export type UpdateBookingInput = Partial<Omit<Booking, 'id'>>;
export type UpdateCustomerInput = Partial<Omit<Customer, 'id'>>;
export type UpdateCategoryInput = Partial<Omit<Category, 'id'>>;
