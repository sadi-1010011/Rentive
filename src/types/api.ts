import type {
  AssetStatus,
  BookingStatus,
  BookingTaxMode,
  BookingTaxType,
  CustomerTier,
  DeliveryType,
  DiscountType,
  InsuranceType,
  MaintenanceStatus,
  PaymentLedgerKind,
  PaymentLedgerSummary,
  PaymentMethod,
} from './index';

// ─── Raw Backend API DTOs (snake_case from Supabase/Express) ────────────────────

export interface ApiCategory {
  id: string;
  name: string;
  image_url?: string | null;
  checklist_template?: Array<{ id: string; label: string }> | null;
  assets?: Array<{ count: number }>;
}

export interface ApiAsset {
  id: string;
  name: string;
  category_id: string | null;
  categories?: { name?: string } | null;
  sku: string;
  image_url: string;
  daily_rate: number;
  replacement_value: number;
  health_score: number;
  status: AssetStatus;
  quarantined_at?: string | null;
  quarantine_reason?: string | null;
  quarantine_booking_id?: string | null;
  quarantine_condition_event_id?: string | null;
  quarantine_maintenance_log_id?: string | null;
}

export interface ApiBookingAsset {
  asset_id?: string;
  assets?: {
    id: string;
    name: string;
    sku?: string;
    daily_rate: number;
    status?: AssetStatus;
  } | null;
}

export interface ApiBooking {
  id: string;
  customer_id?: string;
  customers?: {
    name?: string;
    email?: string;
    phone?: string;
    avatar_url?: string;
    tier?: CustomerTier;
  } | null;
  booking_assets?: ApiBookingAsset[];
  asset_id?: string;
  start_date: string;
  end_date: string;
  pickup_at?: string | null;
  return_at?: string | null;
  booking_timezone?: string | null;
  is_legacy_migrated?: boolean | null;
  pricing_days_snapshot?: number | null;
  actual_handover_at?: string | null;
  actual_return_at?: string | null;
  created_at?: string;
  status: BookingStatus;
  notes?: string;
  total_amount?: number;
  subtotal?: number;
  discount?: number;
  tax_amount?: number;
  tax_rate?: number;
  tax_name?: string | null;
  tax_type?: BookingTaxType | null;
  tax_mode?: BookingTaxMode | null;
  shop_state?: string | null;
  shop_gstin?: string | null;
  shop_name?: string | null;
  shop_address?: string | null;
  customer_state?: string | null;
  place_of_supply?: string | null;
  advance_paid?: number;
  security_deposit?: number;
  payment_method?: PaymentMethod | null;
  discount_type?: DiscountType | null;
  discount_value?: number | null;
  delivery_type?: DeliveryType;
  insurance_type?: InsuranceType;
  cancellation_reason?: string;
  ledger?: PaymentLedgerSummary;
}

export interface ApiCustomer {
  id: string;
  name: string;
  email: string;
  phone?: string;
  dob?: string;
  address?: string | null;
  notes?: string | null;
  kyc_status?: string | null;
  avatar_url?: string;
  tier?: CustomerTier;
  id_document_url?: string;
}

export interface ApiCustomerDocument {
  id: string;
  customer_id: string;
  document_type: string;
  document_url: string;
  signed_url?: string | null;
  verification_status?: string | null;
  uploaded_at?: string | null;
  created_at?: string | null;
}

export interface ApiNotification {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'success' | 'alert';
  created_at: string;
  is_read: boolean;
  link?: string;
}

export interface ApiMaintenanceLog {
  id: string;
  asset_id: string;
  description?: string;
  date: string;
  scheduled_start_at?: string | null;
  scheduled_end_at?: string | null;
  status: MaintenanceStatus;
  technician?: string;
  cost?: number;
  assets?: {
    id: string;
    name: string;
    sku: string;
    image_url?: string | null;
    status: AssetStatus;
  } | null;
}

export interface MaintenanceSummaryDto {
  pendingCount: number;
  overdueCount: number;
  completedCount: number;
  totalSpend: number;
  totalCount: number;
}

export interface ApiPaymentEntry {
  id: string;
  booking_id: string;
  tenant_id: string;
  amount: number;
  kind: PaymentLedgerKind;
  direction?: 1 | -1;
  reversal_of?: string | null;
  method: string;
  paid_at: string;
  note?: string | null;
  created_at: string;
}

export interface PaymentLedgerResponse {
  payments: ApiPaymentEntry[];
  summary: PaymentLedgerSummary;
}

export interface ExtendBookingResponse {
  booking: ApiBooking;
  previousTotal: number;
  newTotal: number;
  deltaAmount: number;
  addedDays: number;
  durationMinutes?: number;
  durationHours?: number;
  billableDays?: number;
  graceApplied?: boolean;
  durationLabel?: string;
}

export interface QuoteBookingPayload {
  new_pickup_at?: string;
  new_return_at?: string;
  asset_ids?: string[];
}

export interface QuoteBookingConflict {
  kind: 'booking' | 'maintenance' | 'status';
  assetId: string;
  assetName: string;
  bookingId?: string;
  bookingRef?: string;
  customerName?: string;
  message: string;
}

export interface QuoteBookingResponse {
  bookingId: string;
  timezone: string;
  pickupAt: string;
  returnAt: string;
  formattedRange: string;
  durationMinutes: number;
  durationHours: number;
  billableDays: number;
  previousDays: number;
  addedDays: number;
  graceApplied: boolean;
  durationLabel: string;
  previousTotal: number;
  newTotal: number;
  deltaAmount: number;
  taxDelta: number;
  hasConflict: boolean;
  conflictMessage: string | null;
  conflicts: QuoteBookingConflict[];
}

// ─── Analytics Response DTO ──────────────────────────────────────────────────────

export interface AnalyticsTrendItem {
  value: string;
  positive: boolean;
}

export interface AnalyticsRevenuePoint {
  month: string;
  value: number;
}

export interface AnalyticsCategoryAllocation {
  name: string;
  percentage: number;
  color: string;
}

export interface AnalyticsPaymentMethodItem {
  method: string;
  amount: string;
  percentage: number;
  color: string;
}

export interface AnalyticsMomRevenueItem {
  month: string;
  revenue: number;
  label?: string;
}

export interface AnalyticsTopAsset {
  id: string;
  name: string;
  image: string;
  utilization: string;
  insurance: string;
  earnings: string;
}

export interface DashboardCollectionPeriod {
  current: number;
  previous: number;
  growth: string;
  positive: boolean;
}

export interface DashboardMetricsDto {
  collections: {
    today: DashboardCollectionPeriod;
    week: DashboardCollectionPeriod;
    month: DashboardCollectionPeriod;
    year: DashboardCollectionPeriod;
  };
  receivables: number;
  depositsHeld: number;
  openBalancesCount: number;
}

export interface AnalyticsReportDto {
  summary?: {
    totalProfit?: string;
    grossRevenue?: string;
    receivables?: string;
    depositsHeld?: string;
    openBalancesCount?: number;
    totalExpenses?: string;
    avgUtil?: string;
    serviceTickets?: string;
    avgRentalTerm?: string;
    ytdRevenue?: string;
    avgMomGrowth?: string;
    trends?: {
      profit?: AnalyticsTrendItem;
      utilization?: AnalyticsTrendItem;
      serviceTickets?: AnalyticsTrendItem;
      avgRentalTerm?: AnalyticsTrendItem;
    };
  };
  revenueData?: AnalyticsRevenuePoint[];
  categoryUtilization?: AnalyticsCategoryAllocation[];
  paymentMethodsData?: AnalyticsPaymentMethodItem[];
  momRevenueData?: AnalyticsMomRevenueItem[];
  topYieldingAssetsData?: AnalyticsTopAsset[];
  optimizationInsight?: string;
}

// ─── API Payloads & Error Narrowing ─────────────────────────────────────────────

export interface CreateCategoryPayload {
  title: string;
  image: string;
  checklistTemplate?: Array<{ id: string; label: string }> | null;
}

export interface UpdateCategoryPayload extends CreateCategoryPayload {
  id: string;
}

export interface CreateAssetPayload {
  name: string;
  sku: string;
  category_id: string;
  daily_rate: number;
  replacement_value: number;
  image_url: string;
}

export interface UpdateAssetPayload extends Partial<CreateAssetPayload> {
  id: string;
  status?: AssetStatus;
}

export interface CreateCustomerPayload {
  name: string;
  email: string;
  phone: string;
  dob?: string | null;
  address?: string | null;
  notes?: string | null;
  tier: CustomerTier;
  avatar_url?: string;
  kyc_status?: string;
  id_url?: string | null;
  id_document_url?: string | null;
}

export interface UpdateCustomerPayload extends Partial<CreateCustomerPayload> {
  id: string;
}

export interface CreateBookingPayload {
  customer_id: string;
  asset_ids: string[];
  start_date: string;
  end_date: string;
  pickup_at?: string;
  return_at?: string;
  booking_timezone?: string;
  status: BookingStatus;
  notes?: string;
  total_amount: number;
  subtotal: number;
  discount: number;
  advance_paid: number;
  security_deposit: number;
  payment_method: PaymentMethod | null;
  discount_type: DiscountType | null;
  discount_value: number | null;
  delivery_type: DeliveryType;
  insurance_type: InsuranceType;
  actual_handover_at?: string | null;
  place_of_supply?: string | null;
  customer_state?: string | null;
}

export interface UpdateBookingPayload
  extends Partial<Omit<CreateBookingPayload, 'advance_paid' | 'security_deposit'>> {
  cancellation_reason?: string;
  actual_return_at?: string | null;
  confirm_early_handover?: boolean;
}

export type ConditionEventType = 'handover' | 'return';

export interface ApiConditionChecklistItem {
  id: string;
  label: string;
  status: 'ok' | 'damaged' | 'missing';
  note?: string;
}

export interface ApiConditionEvent {
  id: string;
  tenant_id: string;
  booking_id: string;
  asset_id: string;
  event_type: ConditionEventType;
  recorded_at: string;
  recorded_by: string;
  notes: string | null;
  has_damage: boolean;
  has_missing: boolean;
  quarantine_requested: boolean;
  locked_at: string | null;
  checklist_snapshot: ApiConditionChecklistItem[];
}

export interface ApiConditionPhoto {
  id: string;
  tenant_id: string;
  booking_id: string;
  asset_id: string;
  condition_event_id: string;
  event_type: ConditionEventType;
  storage_path: string;
  mime_type: string;
  file_size_bytes: number;
  status: 'pending' | 'ready';
  caption: string | null;
  uploaded_by: string;
  uploaded_at: string;
  signed_url: string | null;
  signed_url_expires_in: number | null;
  linked_payment_ids?: string[];
}

export interface BookingConditionResponse {
  bookingId: string;
  bookingStatus: BookingStatus;
  events: ApiConditionEvent[];
  photos: ApiConditionPhoto[];
  photoPaymentLinks: Array<{ payment_id: string; condition_photo_id: string }>;
  locks: {
    handoverLockedByAsset: Record<string, boolean>;
    returnLocked: boolean;
  };
}

export interface AssetConditionHistoryResponse {
  assetId: string;
  events: ApiConditionEvent[];
  photos: ApiConditionPhoto[];
}

export interface ConditionPhotoUploadUrlResponse {
  alreadyConfirmed?: boolean;
  photo: ApiConditionPhoto;
  storagePath: string;
  signedUrl: string | null;
  token: string | null;
}

export interface ReturnConditionEntryPayload {
  asset_id: string;
  checklist_snapshot: ApiConditionChecklistItem[];
  notes?: string | null;
  quarantine_on_missing?: boolean;
}

export interface ReturnBookingPayload {
  actual_return_at: string;
  late_fee_amount?: number;
  late_fee_adjusted?: boolean;
  late_fee_note?: string;
  late_fee_waived?: boolean;
  waive_reason?: string;
  calculated_late_fee?: number;
  condition?: ReturnConditionEntryPayload[];
}

export interface ReturnBookingResponse {
  booking: ApiBooking;
  ledger: PaymentLedgerSummary;
  lateFeeApplied: number;
  lateFeeWaived: boolean;
  calculatedLateFee?: number;
  billableOverdueHours?: number;
  quarantinedAssetIds?: string[];
  maintenanceLogIds?: string[];
}

export interface CreateMaintenancePayload {
  asset_id: string;
  description: string;
  date: string;
  technician?: string;
  cost?: number;
  status?: MaintenanceStatus;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasMore: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface CustomersSummary {
  total: number;
  vipCount: number;
  verifiedCount: number;
}

export interface PaginatedCustomersResponse extends PaginatedResponse<ApiCustomer> {
  summary: CustomersSummary;
}

export interface AssetBlockingBooking {
  id: string;
  reference: string;
  status: string;
  customerName: string;
  startDate: string;
  endDate: string;
}

export interface AssetBlockingMaintenance {
  id: string;
  description: string;
  status: string;
  date: string;
}

export interface AssetDeletionCheckResponse {
  assetId: string;
  assetName: string;
  status: AssetStatus;
  canDelete: boolean;
  canArchive: boolean;
  blockingBookings: AssetBlockingBooking[];
  blockingMaintenance: AssetBlockingMaintenance[];
  message: string | null;
}

export interface AssetDeleteBlockedPayload {
  error: string;
  code: 'ASSET_DELETE_BLOCKED';
  canArchive: boolean;
  blockingBookings: AssetBlockingBooking[];
  blockingMaintenance: AssetBlockingMaintenance[];
}

export function getAssetDeleteBlockedError(error: unknown): AssetDeleteBlockedPayload | null {
  if (!error || typeof error !== 'object') return null;
  const data = (error as { response?: { data?: Partial<AssetDeleteBlockedPayload> } }).response
    ?.data;
  if (data?.code === 'ASSET_DELETE_BLOCKED') {
    return {
      error: data.error || 'Cannot delete asset because it is referenced by active records.',
      code: 'ASSET_DELETE_BLOCKED',
      canArchive: data.canArchive ?? true,
      blockingBookings: Array.isArray(data.blockingBookings) ? data.blockingBookings : [],
      blockingMaintenance: Array.isArray(data.blockingMaintenance) ? data.blockingMaintenance : [],
    };
  }
  return null;
}

export function getErrorMessage(
  error: unknown,
  fallback = 'An unexpected error occurred.',
): string {
  if (typeof error === 'string' && error.trim()) {
    return error;
  }
  if (error && typeof error === 'object') {
    const maybeAxios = error as { response?: { data?: { error?: string } }; message?: string };
    if (maybeAxios.response?.data?.error) {
      return maybeAxios.response.data.error;
    }
    if (maybeAxios.message) {
      return maybeAxios.message;
    }
  }
  return fallback;
}
