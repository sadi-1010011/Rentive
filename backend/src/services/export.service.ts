import { formatShopDateTime, resolveShopTimezone } from '../utils/bookingTime';

export interface ExportRow {
  [key: string]: unknown;
}

export interface WorkspaceExportBundle {
  exportedAt: string;
  tenantId: string;
  categories: ExportRow[];
  assets: ExportRow[];
  customers: ExportRow[];
  bookings: ExportRow[];
  payments: ExportRow[];
  maintenanceLogs: ExportRow[];
  invoices: ExportRow[];
}

/**
 * Neutralizes CSV spreadsheet formula injection (=, +, -, @, tab, CR) and quotes
 * cells strictly per RFC 4180.
 */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let str = typeof value === 'object' ? JSON.stringify(value) : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function sectionToCsv(title: string, columns: string[], rows: ExportRow[]): string {
  const header = columns.map(escapeCsvCell).join(',');
  const body = rows.map((row) => columns.map((col) => escapeCsvCell(row[col])).join(','));
  return [`# ${title}`, header, ...body].join('\n');
}

export function serializeWorkspaceExportToCsv(bundle: WorkspaceExportBundle): string {
  const sections = [
    sectionToCsv('CATEGORIES', ['id', 'name', 'image_url', 'created_at'], bundle.categories),
    sectionToCsv(
      'ASSETS',
      ['id', 'name', 'sku', 'category_id', 'daily_rate', 'replacement_value', 'health_score', 'status', 'created_at'],
      bundle.assets,
    ),
    sectionToCsv(
      'CUSTOMERS',
      ['id', 'name', 'email', 'phone', 'dob', 'address', 'tier', 'kyc_status', 'notes', 'created_at'],
      bundle.customers,
    ),
    sectionToCsv(
      'BOOKINGS',
      ['id', 'customer_id', 'pickup_at', 'return_at', 'booking_timezone', 'pickup_local', 'return_local', 'is_legacy_migrated', 'pricing_days_snapshot', 'start_date', 'end_date', 'actual_handover_at', 'actual_return_at', 'status', 'subtotal', 'discount', 'tax_name', 'tax_rate', 'tax_amount', 'tax_type', 'tax_mode', 'shop_state', 'shop_gstin', 'shop_name', 'shop_address', 'customer_state', 'total_amount', 'place_of_supply', 'delivery_type', 'insurance_type', 'payment_method', 'notes', 'created_at'],
      bundle.bookings,
    ),
    sectionToCsv(
      'PAYMENTS_LEDGER',
      ['id', 'booking_id', 'amount', 'kind', 'direction', 'reversal_of', 'method', 'paid_at', 'note', 'created_at'],
      bundle.payments,
    ),
    sectionToCsv(
      'MAINTENANCE_LOGS',
      ['id', 'asset_id', 'description', 'technician', 'cost', 'date', 'scheduled_start_at', 'scheduled_end_at', 'status', 'created_at'],
      bundle.maintenanceLogs,
    ),
    sectionToCsv(
      'INVOICE_METADATA',
      ['invoice_number', 'booking_id', 'status', 'issued_at', 'subtotal', 'discount', 'tax_name', 'tax_rate', 'tax_amount', 'tax_type', 'tax_mode', 'shop_state', 'shop_gstin', 'shop_name', 'shop_address', 'customer_state', 'total_amount', 'place_of_supply'],
      bundle.invoices,
    ),
  ];

  return `${sections.join('\n\n')}\n`;
}

/**
 * Strips any secret/share-token fields from bookings and builds a clean invoice metadata list.
 */
export function buildWorkspaceExportBundle(params: {
  tenantId: string;
  invoicePrefix?: string | null;
  categories?: ExportRow[];
  assets: ExportRow[];
  customers: ExportRow[];
  bookings: ExportRow[];
  payments: ExportRow[];
  maintenanceLogs?: ExportRow[];
  exportedAt?: string;
}): WorkspaceExportBundle {
  const prefix = (params.invoicePrefix || 'INV').trim() || 'INV';

  const safeBookings: ExportRow[] = params.bookings.map((b) => {
    const { share_token: _omitShare, ...rest } = b;
    void _omitShare;
    const pickupIso = (b.pickup_at ?? b.start_date ?? null) as string | null;
    const returnIso = (b.return_at ?? b.end_date ?? null) as string | null;
    const tz = resolveShopTimezone(b.booking_timezone as string | null | undefined).timezone;
    return {
      ...rest,
      pickup_at: pickupIso,
      return_at: returnIso,
      booking_timezone: (b.booking_timezone as string | null | undefined) ?? tz,
      pickup_local: pickupIso ? formatShopDateTime(pickupIso, tz) : '',
      return_local: returnIso ? formatShopDateTime(returnIso, tz) : '',
    };
  });

  const invoices = safeBookings.map((b) => ({
    invoice_number: `${prefix}-${String(b.id || '').slice(0, 8).toUpperCase()}`,
    booking_id: b.id ?? null,
    status: b.status ?? null,
    issued_at: b.created_at ?? null,
    subtotal: b.subtotal ?? 0,
    discount: b.discount ?? 0,
    tax_name: b.tax_name ?? null,
    tax_rate: b.tax_rate ?? 0,
    tax_amount: b.tax_amount ?? 0,
    tax_type: b.tax_type ?? null,
    tax_mode: b.tax_mode ?? 'exclusive',
    shop_state: b.shop_state ?? null,
    shop_gstin: b.shop_gstin ?? null,
    shop_name: b.shop_name ?? null,
    shop_address: b.shop_address ?? null,
    customer_state: b.customer_state ?? null,
    total_amount: b.total_amount ?? 0,
    place_of_supply: b.place_of_supply ?? null,
  }));

  return {
    exportedAt: params.exportedAt ?? new Date().toISOString(),
    tenantId: params.tenantId,
    categories: params.categories ?? [],
    assets: params.assets,
    customers: params.customers,
    bookings: safeBookings,
    payments: params.payments,
    maintenanceLogs: params.maintenanceLogs ?? [],
    invoices,
  };
}
