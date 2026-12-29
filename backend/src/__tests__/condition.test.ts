import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { blockDemoWrites, DEMO_READ_ONLY_MESSAGE } from '../middlewares/demoReadOnly.middleware';
import type { AuthRequest } from '../middlewares/auth.middleware';
import {
  clearAssetQuarantine,
  isHandoverLocked,
  isReturnLocked,
  loadBookingWithAssets,
  quarantineAssetForDamage,
  syncQuarantineOnMaintenanceComplete,
  validateConditionInput,
} from '../services/condition.service';
import { createReturnBookingHandler } from '../controllers/booking.controller';
import {
  CONDITION_PHOTO_MAX_PER_EVENT,
  CONDITION_SIGNED_URL_TTL_SECONDS,
  CONDITION_TEMPLATE_MAX_ITEMS,
  CONDITION_TEMPLATE_MAX_LABEL_LENGTH,
  buildConditionPhotoPath,
  getDefaultChecklistForCategory,
  isTenantOwnedConditionPhotoPath,
  summarizeChecklistFlags,
  validateChecklistSnapshot,
  validateChecklistTemplate,
} from '../utils/conditionChecklists';

const TENANT_A = '11111111-1111-4111-8111-111111111111';
const TENANT_B = '22222222-2222-4222-8222-222222222222';
const BOOKING_1 = '33333333-3333-4333-8333-333333333333';
const ASSET_1 = '44444444-4444-4444-8444-444444444444';
const EVENT_1 = '55555555-5555-4555-8555-555555555555';
const PHOTO_1 = '66666666-6666-4666-8666-666666666666';
const LOG_1 = '77777777-7777-4777-8777-777777777777';

describe('condition checklists & validation', () => {
  it('returns sensible camera defaults and generic fallback', () => {
    const cam = getDefaultChecklistForCategory('Cinema Cameras');
    assert.deepEqual(
      cam.map((i) => i.id),
      ['body', 'lens', 'battery', 'charger', 'card', 'bag'],
    );
    const generic = getDefaultChecklistForCategory('Misc Props');
    assert.ok(generic.length >= 4);
  });

  it('validates checklist_template limits: max 30 items, label cap, unique IDs', () => {
    assert.equal(validateChecklistTemplate(null), null);
    assert.equal(validateChecklistTemplate([]), null);

    const tooMany = Array.from({ length: CONDITION_TEMPLATE_MAX_ITEMS + 1 }, (_, i) => ({
      id: `item-${i}`,
      label: `Item ${i}`,
    }));
    assert.throws(() => validateChecklistTemplate(tooMany), /cannot exceed 30/);

    assert.throws(
      () =>
        validateChecklistTemplate([
          { id: 'dup', label: 'A' },
          { id: 'DUP', label: 'B' },
        ]),
      /Duplicate checklist item id/,
    );

    assert.throws(
      () =>
        validateChecklistTemplate([
          { id: 'long', label: 'x'.repeat(CONDITION_TEMPLATE_MAX_LABEL_LENGTH + 1) },
        ]),
      /exceeds 80 characters/,
    );

    assert.throws(
      () => validateChecklistTemplate([{ id: 'bad id!', label: 'Bad' }]),
      /alphanumeric/,
    );

    const valid = validateChecklistTemplate([
      { id: 'body', label: '  Camera body  ' },
      { id: 'lens', label: 'Lens' },
    ]);
    assert.deepEqual(valid, [
      { id: 'body', label: 'Camera body' },
      { id: 'lens', label: 'Lens' },
    ]);
  });

  it('validates checklist snapshots and summarizes damage/missing flags', () => {
    assert.throws(
      () => validateChecklistSnapshot([{ id: 'a', label: 'A', status: 'broken' }]),
      /ok, damaged, or missing/,
    );
    assert.throws(
      () =>
        validateChecklistSnapshot([
          { id: 'a', label: 'A', status: 'damaged', note: 'x'.repeat(301) },
        ]),
      /exceeds 300 characters/,
    );

    const flags = summarizeChecklistFlags([
      { id: 'body', label: 'Camera body', status: 'ok' },
      { id: 'lens', label: 'Lens', status: 'damaged', note: 'Scratch' },
      { id: 'cap', label: 'Lens cap', status: 'missing' },
    ]);
    assert.equal(flags.hasDamage, true);
    assert.equal(flags.hasMissing, true);
    assert.deepEqual(flags.damagedLabels, ['Lens (Scratch)']);
    assert.deepEqual(flags.missingLabels, ['Lens cap']);
  });

  it('auto-quarantines on damaged item; missing warns only unless toggled', () => {
    const allowed = new Set([ASSET_1]);

    const missingOnlyDefault = validateConditionInput(
      {
        asset_id: ASSET_1,
        checklist_snapshot: [{ id: 'cap', label: 'Lens cap', status: 'missing' }],
      },
      allowed,
      'return',
    );
    assert.equal(missingOnlyDefault.hasMissing, true);
    assert.equal(missingOnlyDefault.hasDamage, false);
    assert.equal(missingOnlyDefault.quarantineReason, null);

    const missingWithToggle = validateConditionInput(
      {
        asset_id: ASSET_1,
        checklist_snapshot: [{ id: 'cap', label: 'Lens cap', status: 'missing' }],
        quarantine_on_missing: true,
      },
      allowed,
      'return',
    );
    assert.match(missingWithToggle.quarantineReason || '', /Missing: Lens cap/);

    const damaged = validateConditionInput(
      {
        asset_id: ASSET_1,
        checklist_snapshot: [{ id: 'lens', label: 'Lens', status: 'damaged', note: 'Cracked' }],
      },
      allowed,
      'return',
    );
    assert.match(damaged.quarantineReason || '', /Damaged: Lens \(Cracked\)/);

    assert.throws(
      () =>
        validateConditionInput(
          { asset_id: TENANT_B, checklist_snapshot: [] },
          allowed,
          'return',
        ),
      /not linked to this booking/,
    );
  });
});

describe('storage paths, signed URL TTL & evidence locking', () => {
  it('enforces 5-min signed URL TTL and max 6 photos per event', () => {
    assert.equal(CONDITION_SIGNED_URL_TTL_SECONDS, 300);
    assert.equal(CONDITION_PHOTO_MAX_PER_EVENT, 6);
  });

  it('builds tenant-scoped condition photo paths and rejects HEIC / traversal / cross-tenant', () => {
    const path = buildConditionPhotoPath(TENANT_A, BOOKING_1, 'handover', PHOTO_1, 'image/webp');
    assert.equal(path, `${TENANT_A}/${BOOKING_1}/handover/${PHOTO_1}.webp`);
    assert.equal(isTenantOwnedConditionPhotoPath(path, TENANT_A), true);
    assert.equal(isTenantOwnedConditionPhotoPath(path, TENANT_B), false);
    assert.equal(isTenantOwnedConditionPhotoPath(`https://evil.com/${PHOTO_1}.jpg`, TENANT_A), false);
    assert.equal(isTenantOwnedConditionPhotoPath(`${TENANT_A}/../${TENANT_B}/x.jpg`, TENANT_A), false);
    assert.throws(
      () => buildConditionPhotoPath(TENANT_A, BOOKING_1, 'handover', PHOTO_1, 'image/heic'),
      /Only JPEG, PNG, or WebP/,
    );
  });

  it('locks handover once return starts or booking completes; locks return on completion', () => {
    assert.equal(isHandoverLocked({ bookingStatus: 'Active', hasReturnEvent: false }), false);
    assert.equal(isHandoverLocked({ bookingStatus: 'Active', hasReturnEvent: true }), true);
    assert.equal(isHandoverLocked({ bookingStatus: 'Completed', hasReturnEvent: false }), true);
    assert.equal(isReturnLocked({ bookingStatus: 'Active' }), false);
    assert.equal(isReturnLocked({ bookingStatus: 'Out for Delivery' }), false);
    assert.equal(isReturnLocked({ bookingStatus: 'Completed' }), true);
    assert.equal(isReturnLocked({ bookingStatus: 'Cancelled' }), true);
  });
});

describe('demo read-only server 403 enforcement', () => {
  it('blocks POST/PUT/DELETE for demo sessions with 403 and allows GET', () => {
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      let statusCode = 0;
      let body: unknown = null;
      let nextCalled = false;
      const req = { isDemo: true, method } as AuthRequest;
      const res = {
        status(code: number) {
          statusCode = code;
          return this;
        },
        json(payload: unknown) {
          body = payload;
          return this;
        },
      };
      blockDemoWrites(req, res as never, () => {
        nextCalled = true;
      });
      assert.equal(nextCalled, false);
      assert.equal(statusCode, 403);
      assert.deepEqual(body, { error: DEMO_READ_ONLY_MESSAGE });
    }

    let getNext = false;
    blockDemoWrites({ isDemo: true, method: 'GET' } as AuthRequest, {} as never, () => {
      getNext = true;
    });
    assert.equal(getNext, true);
  });
});

describe('quarantine lifecycle (both clear paths) & cross-tenant denial', () => {
  it('loadBookingWithAssets returns 404 for cross-tenant booking', async () => {
    const fakeSupabase = {
      from() {
        return {
          select() {
            return this;
          },
          eq() {
            return this;
          },
          async maybeSingle() {
            return { data: null, error: null };
          },
        };
      },
    };
    await assert.rejects(
      () => loadBookingWithAssets(fakeSupabase as never, TENANT_B, BOOKING_1),
      /Booking not found/,
    );
  });

  it('quarantineAssetForDamage creates Pending maintenance log & sets Maintenance + quarantine_*', async () => {
    let insertedLog: Record<string, unknown> | null = null;
    let updatedAsset: Record<string, unknown> | null = null;
    const auditLogs: Array<Record<string, unknown>> = [];

    const fakeSupabase = {
      from(table: string) {
        if (table === 'assets') {
          return {
            select() {
              return this;
            },
            eq() {
              return this;
            },
            async maybeSingle() {
              return {
                data: {
                  id: ASSET_1,
                  status: 'Rented',
                  quarantine_condition_event_id: null,
                  quarantine_maintenance_log_id: null,
                },
                error: null,
              };
            },
            update(payload: Record<string, unknown>) {
              updatedAsset = payload;
              return {
                eq() {
                  return this;
                },
                then(resolve: (val: unknown) => void) {
                  resolve({ error: null });
                },
              };
            },
          };
        }
        if (table === 'maintenance_logs') {
          return {
            insert(payload: Record<string, unknown>) {
              insertedLog = payload;
              return {
                select() {
                  return this;
                },
                async single() {
                  return { data: { id: LOG_1 }, error: null };
                },
              };
            },
          };
        }
        if (table === 'audit_logs') {
          return {
            async insert(payload: Record<string, unknown>) {
              auditLogs.push(payload);
              return { error: null };
            },
          };
        }
        throw new Error(`Unexpected table ${table}`);
      },
    };

    const res = await quarantineAssetForDamage(fakeSupabase as never, {
      tenantId: TENANT_A,
      assetId: ASSET_1,
      bookingId: BOOKING_1,
      conditionEventId: EVENT_1,
      reason: 'Damaged: Lens (Cracked)',
    });

    assert.equal(res.maintenanceLogId, LOG_1);
    assert.equal((insertedLog as unknown as { status: string }).status, 'Pending');
    assert.equal((updatedAsset as unknown as { status: string }).status, 'Maintenance');
    assert.equal(
      (updatedAsset as unknown as { quarantine_maintenance_log_id: string })
        .quarantine_maintenance_log_id,
      LOG_1,
    );
    assert.equal(auditLogs.length, 1);
    assert.equal(auditLogs[0].action, 'asset_quarantine');
  });

  it('Path 1: clearAssetQuarantine completes linked maintenance log and restores Available', async () => {
    let completedLogUpdate: Record<string, unknown> | null = null;
    let clearedAssetUpdate: Record<string, unknown> | null = null;

    const fakeSupabase = {
      from(table: string) {
        if (table === 'assets') {
          return {
            select() {
              return this;
            },
            eq() {
              return this;
            },
            async maybeSingle() {
              return {
                data: {
                  id: ASSET_1,
                  status: 'Maintenance',
                  quarantined_at: '2026-12-30T10:00:00.000Z',
                  quarantine_maintenance_log_id: LOG_1,
                },
                error: null,
              };
            },
            update(payload: Record<string, unknown>) {
              clearedAssetUpdate = payload;
              return {
                eq() {
                  return this;
                },
                then(resolve: (val: unknown) => void) {
                  resolve({ error: null });
                },
              };
            },
          };
        }
        if (table === 'maintenance_logs') {
          return {
            update(payload: Record<string, unknown>) {
              completedLogUpdate = payload;
              return {
                eq() {
                  return this;
                },
                select() {
                  return this;
                },
                async maybeSingle() {
                  return { data: { id: LOG_1 }, error: null };
                },
              };
            },
            select() {
              return {
                eq() {
                  return this;
                },
                then(resolve: (val: unknown) => void) {
                  resolve({ data: [], error: null });
                },
              };
            },
          };
        }
        if (table === 'booking_assets') {
          return {
            select() {
              return this;
            },
            in() {
              return this;
            },
            eq() {
              return this;
            },
            then(resolve: (val: unknown) => void) {
              resolve({ data: [], error: null });
            },
          };
        }
        if (table === 'profiles') {
          return {
            select() {
              return this;
            },
            eq() {
              return this;
            },
            async maybeSingle() {
              return { data: { timezone: 'Asia/Kolkata' }, error: null };
            },
          };
        }
        if (table === 'audit_logs') {
          return {
            async insert() {
              return { error: null };
            },
          };
        }
        throw new Error(`Unexpected table ${table}`);
      },
    };

    const res = await clearAssetQuarantine(fakeSupabase as never, TENANT_A, ASSET_1);
    assert.equal(res.quarantineCleared, true);
    assert.equal(res.completedMaintenanceLogId, LOG_1);
    assert.equal(res.status, 'Available');
    assert.equal((completedLogUpdate as unknown as { status: string }).status, 'Completed');
    assert.equal((clearedAssetUpdate as unknown as { quarantined_at: null }).quarantined_at, null);
    assert.equal(
      (clearedAssetUpdate as unknown as { quarantine_maintenance_log_id: null })
        .quarantine_maintenance_log_id,
      null,
    );
  });

  it('Path 2: completing linked maintenance log clears quarantine_* metadata', async () => {
    let clearedPayload: Record<string, unknown> | null = null;
    const fakeSupabase = {
      from(table: string) {
        if (table === 'assets') {
          return {
            select() {
              return this;
            },
            eq() {
              return this;
            },
            async maybeSingle() {
              return {
                data: {
                  id: ASSET_1,
                  status: 'Maintenance',
                  quarantined_at: '2026-12-30T10:00:00.000Z',
                  quarantine_maintenance_log_id: LOG_1,
                },
                error: null,
              };
            },
            update(payload: Record<string, unknown>) {
              clearedPayload = payload;
              return {
                eq() {
                  return this;
                },
                then(resolve: (val: unknown) => void) {
                  resolve({ error: null });
                },
              };
            },
          };
        }
        if (table === 'audit_logs') {
          return {
            async insert() {
              return { error: null };
            },
          };
        }
        throw new Error(`Unexpected table ${table}`);
      },
    };

    const cleared = await syncQuarantineOnMaintenanceComplete(
      fakeSupabase as never,
      TENANT_A,
      ASSET_1,
      LOG_1,
      0,
    );
    assert.equal(cleared, true);
    assert.equal((clearedPayload as unknown as { quarantined_at: null }).quarantined_at, null);
    assert.equal(
      (clearedPayload as unknown as { quarantine_maintenance_log_id: null })
        .quarantine_maintenance_log_id,
      null,
    );
  });

  it('returnBooking rejects invalid condition payload BEFORE calling update_booking_atomic', async () => {
    let rpcCalled = false;
    const fakeSupabase = {
      from(table: string) {
        if (table === 'bookings') {
          return {
            select() {
              return this;
            },
            eq() {
              return this;
            },
            async maybeSingle() {
              return {
                data: {
                  id: BOOKING_1,
                  status: 'Active',
                  start_date: '2026-12-20T04:30:00.000Z',
                  end_date: '2026-12-21T04:30:00.000Z',
                  pickup_at: '2026-12-20T04:30:00.000Z',
                  return_at: '2026-12-21T04:30:00.000Z',
                  booking_timezone: 'Asia/Kolkata',
                  notes: null,
                  actual_handover_at: '2026-12-20T04:30:00.000Z',
                },
                error: null,
              };
            },
          };
        }
        if (table === 'booking_assets') {
          return {
            select() {
              return this;
            },
            eq() {
              return {
                then(resolve: (val: unknown) => void) {
                  resolve({
                    data: [
                      {
                        asset_id: ASSET_1,
                        assets: {
                          id: ASSET_1,
                          name: 'Sony A7 IV',
                          status: 'Rented',
                          daily_rate: 2400,
                          tenant_id: TENANT_A,
                        },
                      },
                    ],
                    error: null,
                  });
                },
              };
            },
          };
        }
        throw new Error(`Unexpected table ${table}`);
      },
      async rpc() {
        rpcCalled = true;
        return { data: {}, error: null };
      },
    };

    const handler = createReturnBookingHandler({ getSupabase: () => fakeSupabase as never });
    const capturedErr = await new Promise<unknown>((resolve) => {
      handler(
        {
          user: { id: TENANT_A },
          params: { id: BOOKING_1 },
          body: {
            actual_return_at: '2026-12-21T04:30:00.000Z',
            condition: [{ asset_id: TENANT_B, checklist_snapshot: [] }],
          },
        } as unknown as AuthRequest,
        { status: () => ({ json: () => resolve(null) }), json: () => resolve(null) } as never,
        (err: unknown) => {
          resolve(err);
        },
      );
    });

    assert.equal(rpcCalled, false);
    assert.ok(capturedErr);
    assert.equal((capturedErr as { statusCode?: number }).statusCode, 400);
  });
});

describe('demo placeholder WebP header integrity', () => {
  it('validates minimal WebP RIFF/WEBP magic bytes', () => {
    const buf = Buffer.from('UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=', 'base64');
    assert.equal(buf.subarray(0, 4).toString('ascii'), 'RIFF');
    assert.equal(buf.subarray(8, 12).toString('ascii'), 'WEBP');
  });
});
