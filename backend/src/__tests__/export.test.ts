import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildWorkspaceExportBundle,
  escapeCsvCell,
  serializeWorkspaceExportToCsv,
} from '../services/export.service';

const TENANT_A = 'aafc04c7-ac16-4679-a1e9-4acb168c8163';
const TENANT_B = '125bb8ee-1b2d-4474-a9f4-e46c1ffe5a6c';

describe('workspace export service (isolation, secrets, CSV safety)', () => {
  it('builds a clean tenant-scoped bundle stripping share_token and deriving invoice metadata', () => {
    const bundle = buildWorkspaceExportBundle({
      tenantId: TENANT_A,
      invoicePrefix: 'INV',
      exportedAt: '2026-12-25T02:00:00.000Z',
      categories: [
        { id: 'cat-1', name: 'Cameras', image_url: null, created_at: '2026-11-30T00:00:00Z' },
      ],
      maintenanceLogs: [
        { id: 'mnt-1', asset_id: 'asset-a1', description: 'Sensor cleaning', cost: 500, date: '2026-12-10', status: 'Completed' },
      ],
      assets: [
        {
          id: 'asset-a1',
          name: 'Sony FX3',
          sku: 'CAM-001',
          category_id: 'cat-1',
          daily_rate: 3500,
          replacement_value: 350000,
          health_score: 100,
          status: 'Available',
          created_at: '2026-12-01T00:00:00Z',
        },
      ],
      customers: [
        {
          id: 'cust-a1',
          name: 'Asha Rao',
          email: 'asha@example.com',
          phone: '9999999999',
          dob: null,
          address: 'Kochi',
          tier: 'Standard',
          kyc_status: 'Verified',
          notes: 'Regular client',
          created_at: '2026-12-02T00:00:00Z',
        },
      ],
      bookings: [
        {
          id: '0fb68525-1111-4444-8888-000000000000',
          customer_id: 'cust-a1',
          start_date: '2026-12-23T12:00:00Z',
          end_date: '2026-12-23T12:00:00Z',
          status: 'Completed',
          subtotal: 2500,
          discount: 0,
          tax_name: 'GST',
          tax_rate: 18,
          tax_amount: 450,
          total_amount: 2950,
          place_of_supply: 'Kerala',
          share_token: 'super_secret_share_token_must_not_export',
          created_at: '2026-12-23T00:00:00Z',
        },
      ],
      payments: [
        {
          id: 'pay-a1',
          booking_id: '0fb68525-1111-4444-8888-000000000000',
          amount: 2950,
          kind: 'balance',
          direction: 1,
          reversal_of: null,
          method: 'UPI',
          paid_at: '2026-12-23T12:00:00Z',
          note: 'Settled',
          created_at: '2026-12-23T12:00:00Z',
        },
      ],
    });

    assert.equal(bundle.tenantId, TENANT_A);
    assert.notEqual(bundle.tenantId, TENANT_B);
    assert.equal(bundle.categories.length, 1);
    assert.equal(bundle.maintenanceLogs.length, 1);
    assert.equal('share_token' in bundle.bookings[0], false);
    assert.equal(JSON.stringify(bundle).includes('super_secret_share_token_must_not_export'), false);
    assert.equal(bundle.invoices.length, 1);
    assert.equal(bundle.invoices[0].invoice_number, 'INV-0FB68525');
    assert.equal(bundle.invoices[0].total_amount, 2950);
    assert.equal(bundle.invoices[0].place_of_supply, 'Kerala');
  });

  it('neutralizes CSV formula injection and escapes quotes/newlines per RFC 4180', () => {
    assert.equal(escapeCsvCell('=CMD("calc")'), `"'=CMD(""calc"")"`);
    assert.equal(escapeCsvCell('+1234'), "'+1234");
    assert.equal(escapeCsvCell('-500'), "'-500");
    assert.equal(escapeCsvCell('@SUM(A1:A2)'), "'@SUM(A1:A2)");
    assert.equal(escapeCsvCell('Hello, "World"'), '"Hello, ""World"""');
    assert.equal(escapeCsvCell(null), '');

    const csv = serializeWorkspaceExportToCsv(
      buildWorkspaceExportBundle({
        tenantId: TENANT_A,
        assets: [{ id: 'a1', name: '=1+1', sku: 'SKU-1' }],
        customers: [{ id: 'c1', name: 'Normal, Name', notes: 'Line1\nLine2' }],
        bookings: [],
        payments: [],
      }),
    );

    assert.match(csv, /^# CATEGORIES/m);
    assert.match(csv, /^# ASSETS/m);
    assert.match(csv, /^# CUSTOMERS/m);
    assert.match(csv, /^# BOOKINGS/m);
    assert.match(csv, /^# PAYMENTS_LEDGER/m);
    assert.match(csv, /^# MAINTENANCE_LOGS/m);
    assert.match(csv, /^# INVOICE_METADATA/m);
    assert.match(csv, /'=1\+1/);
    assert.match(csv, /"Normal, Name"/);
    assert.match(csv, /"Line1\nLine2"/);
  });

  it('keeps export controller strictly scoped to authenticated tenant and blocks demo mode', async () => {
    const fs = await import('node:fs');
    const authSrc = fs.readFileSync(
      new URL('../controllers/auth.controller.ts', import.meta.url),
      'utf8',
    );
    assert.match(authSrc, /if \(req\.isDemo\)/);
    assert.match(authSrc, /Workspace data export is disabled in demo mode/);
    assert.doesNotMatch(authSrc, /req\.query\.tenant_id/);
    assert.doesNotMatch(authSrc, /req\.params\.tenant_id/);
    assert.match(authSrc, /action:\s*'workspace_export'/);

    const custSrc = fs.readFileSync(
      new URL('../controllers/customer.controller.ts', import.meta.url),
      'utf8',
    );
    assert.match(custSrc, /SIGNED_DOCUMENT_URL_TTL_SECONDS\s*=\s*60 \* 5/);
    assert.match(custSrc, /isTenantOwnedStoragePath/);
    assert.match(custSrc, /action:\s*'document_view'/);
    assert.match(custSrc, /action:\s*'document_delete'/);
  });
});
