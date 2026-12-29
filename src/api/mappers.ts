import type {
  Asset,
  Booking,
  Category,
  Customer,
  CustomerDocument,
  MaintenanceLog,
  NotificationType,
  PaymentLedgerSummary,
} from '@/types';
import type {
  ApiAsset,
  ApiBooking,
  ApiBookingAsset,
  ApiCategory,
  ApiCustomer,
  ApiCustomerDocument,
  ApiMaintenanceLog,
  ApiNotification,
} from '@/types/api';
import { extractCancellationReason, formatDate, formatRelativeTime } from '@/lib/utils';

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  time: string;
  timeFull: string;
  isRead: boolean;
  link?: string;
}

export function mapApiAsset(a: ApiAsset): Asset {
  return {
    id: a.id,
    name: a.name,
    category: a.categories?.name || 'Uncategorized',
    categoryId: a.category_id,
    sku: a.sku,
    image: a.image_url,
    rate: a.daily_rate,
    replacementValue: a.replacement_value,
    healthScore: a.health_score,
    status: a.status,
    utilization: 0,
    quarantinedAt: a.quarantined_at ?? null,
    quarantineReason: a.quarantine_reason ?? null,
    quarantineBookingId: a.quarantine_booking_id ?? null,
    quarantineConditionEventId: a.quarantine_condition_event_id ?? null,
    quarantineMaintenanceLogId: a.quarantine_maintenance_log_id ?? null,
  };
}

export function mapApiCategory(c: ApiCategory): Category {
  return {
    id: c.id,
    title: c.name,
    description: '',
    image: c.image_url || '',
    itemCount: c.assets ? c.assets[0]?.count || 0 : 0,
    checklistTemplate: c.checklist_template ?? null,
  };
}

export function mapApiCustomer(c: ApiCustomer): Customer {
  return {
    id: c.id,
    name: c.name,
    email: c.email || '',
    phone: c.phone || '',
    avatar: c.avatar_url || '',
    tier: c.tier || 'Standard',
    dob: c.dob,
    address: c.address || '',
    notes: c.notes || '',
    kycStatus: c.kyc_status || 'Pending',
  };
}

export function mapApiCustomerDocument(d: ApiCustomerDocument): CustomerDocument {
  return {
    id: d.id,
    customerId: d.customer_id,
    documentType: d.document_type,
    documentUrl: d.document_url,
    signedUrl: d.signed_url ?? null,
    verificationStatus: d.verification_status || 'Pending',
    createdAt: d.uploaded_at ?? d.created_at ?? null,
  };
}

export function getBookingLedger(booking: {
  total?: number;
  advancePaid?: number;
  securityDeposit?: number;
  status?: string;
  ledger?: PaymentLedgerSummary;
}): PaymentLedgerSummary {
  if (booking.ledger) {
    return booking.ledger;
  }

  const isDraftOrCancelled = booking.status === 'Draft' || booking.status === 'Cancelled';
  const rentCharged = isDraftOrCancelled ? 0 : Math.round((booking.total || 0) * 100) / 100;
  const paymentsCollected = Math.round((booking.advancePaid || 0) * 100) / 100;
  const depositHeld = Math.round((booking.securityDeposit || 0) * 100) / 100;
  const amountDue = Math.max(0, Math.round((rentCharged - paymentsCollected) * 100) / 100);
  const overpaid = Math.max(0, Math.round((paymentsCollected - rentCharged) * 100) / 100);

  return {
    rentCharged,
    lateFees: 0,
    damageFees: 0,
    extraFees: 0,
    totalCharged: rentCharged,
    paymentsCollected,
    depositApplied: 0,
    collected: paymentsCollected,
    amountDue,
    overpaid,
    depositHeld,
    depositRefunded: 0,
    depositBalance: depositHeld,
  };
}

export function mapApiBooking(b: ApiBooking): Booking {
  const { cleanNotes, reason } = extractCancellationReason(b.notes);
  const bookedItems = b.booking_assets || [];
  const firstAsset = bookedItems[0]?.assets;
  const firstAssetName = firstAsset?.name;
  const formattedAssetName = firstAssetName
    ? bookedItems.length > 1
      ? `${firstAssetName} +${bookedItems.length - 1} more`
      : firstAssetName
    : bookedItems.length === 0
      ? 'Deleted / Missing Asset'
      : 'Multiple Items';

  return {
    id: b.id,
    customerId: b.customer_id,
    customerName: b.customers?.name || 'Unknown',
    customerEmail: b.customers?.email || '',
    customerPhone: b.customers?.phone || '',
    customerAvatar: b.customers?.avatar_url || '',
    customerTier: b.customers?.tier || 'Standard',
    assetName: formattedAssetName,
    assetId: firstAsset?.id || bookedItems[0]?.asset_id || b.asset_id,
    rawStartDate: b.pickup_at || b.start_date,
    rawEndDate: b.return_at || b.end_date,
    pickupAt: b.pickup_at || b.start_date,
    returnAt: b.return_at || b.end_date,
    bookingTimezone: b.booking_timezone || null,
    isLegacyMigrated: Boolean(b.is_legacy_migrated),
    pricingDaysSnapshot: b.pricing_days_snapshot ?? null,
    actualHandoverAt: b.actual_handover_at ?? null,
    actualReturnAt: b.actual_return_at ?? null,
    createdAt: b.created_at || b.pickup_at || b.start_date,
    startDate: formatDate(b.pickup_at || b.start_date),
    endDate: formatDate(b.return_at || b.end_date),
    status: b.status,
    details: cleanNotes,
    total: b.total_amount || 0,
    subtotal: b.subtotal || 0,
    discount: b.discount || 0,
    taxAmount: b.tax_amount || 0,
    taxRate: b.tax_rate || 0,
    taxName: b.tax_name || null,
    taxType: b.tax_type || null,
    taxMode: b.tax_mode || null,
    shopState: b.shop_state || null,
    shopGstin: b.shop_gstin || null,
    shopName: b.shop_name || null,
    shopAddress: b.shop_address || null,
    customerState: b.customer_state || null,
    placeOfSupply: b.place_of_supply || null,
    advancePaid: b.advance_paid || 0,
    securityDeposit: b.security_deposit || 0,
    paymentMethod: b.payment_method || null,
    discountType: b.discount_type || null,
    discountValue: b.discount_value || null,
    deliveryType: b.delivery_type || 'Pickup',
    insuranceType: b.insurance_type || 'None',
    rentedAssets: bookedItems.map((ba: ApiBookingAsset) => ({
      id: ba.assets?.id || ba.asset_id,
      name: ba.assets?.name || 'Asset',
      sku: ba.assets?.sku || undefined,
      rate: ba.assets?.daily_rate || 0,
      status: ba.assets?.status,
    })),
    cancellationReason: b.cancellation_reason || reason,
    ledger: b.ledger,
  };
}

export function mapApiMaintenanceLog(log: ApiMaintenanceLog): MaintenanceLog {
  return {
    id: log.id,
    title: log.description || 'Maintenance Task',
    date: formatDate(log.date),
    rawDate: log.date,
    status: log.status,
    technician: log.technician || 'Unassigned',
    cost: log.cost || 0,
    description: log.description || '',
    assetId: log.asset_id,
  };
}

export function mapApiNotification(n: ApiNotification): NotificationItem {
  return {
    id: n.id,
    title: n.title,
    message: n.message,
    type: n.type,
    time: formatRelativeTime(n.created_at),
    timeFull: new Date(n.created_at).toLocaleString(),
    isRead: n.is_read,
    link: n.link,
  };
}
