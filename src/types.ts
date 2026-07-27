/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Category {
  id: string;
  title: string;
  description: string;
  itemCount: number;
  image: string;
}

export interface Asset {
  id: string;
  name: string;
  category: string;
  sku: string;
  image: string;
  rate: number;
  replacementValue: number;
  healthScore: number;
  status: 'Available' | 'Rented' | 'Maintenance';
  utilization: number;
}

export interface Booking {
  id: string;
  customerName: string;
  customerEmail: string;
  customerAvatar?: string;
  customerTier: 'Standard' | 'Premium' | 'VIP Gold';
  assetName: string;
  assetId?: string;
  startDate: string;
  endDate: string;
  status: 'Ready for Pickup' | 'Overdue Payment' | 'Out for Delivery' | 'Active' | 'Completed';
  details: string;
  total: number;
  deliveryType: 'Delivery' | 'Pickup';
  insuranceType: 'Premium' | 'Basic' | 'None';
}

export interface MaintenanceLog {
  id: string;
  title: string;
  date: string;
  status: 'Completed' | 'Pending';
  technician: string;
  cost: number;
  description: string;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatar?: string;
  tier: 'Standard' | 'Premium' | 'VIP Gold';
  dob?: string;
}
