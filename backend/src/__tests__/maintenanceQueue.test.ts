import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { blockDemoWrites } from '../middlewares/demoReadOnly.middleware';
import type { AuthRequest } from '../middlewares/auth.middleware';

describe('maintenance_logs -> assets PostgREST FK disambiguation (PGRST201 regression)', () => {
  it('disambiguates every maintenance_logs -> assets embed in maintenance and export controllers', () => {
    const filesToCheck = [
      path.join(__dirname, '..', 'controllers', 'maintenance.controller.ts'),
      path.join(__dirname, '..', 'controllers', 'auth.controller.ts'),
    ];

    for (const filePath of filesToCheck) {
      const source = fs.readFileSync(filePath, 'utf8');
      assert.equal(
        source.includes('assets!inner('),
        false,
        `Found ambiguous assets!inner( embed in ${path.basename(filePath)}; use assets!maintenance_logs_asset_id_fkey!inner(`,
      );
      assert.equal(
        source.includes('assets!maintenance_logs_asset_id_fkey!inner('),
        true,
        `Expected disambiguated FK embed in ${path.basename(filePath)}`,
      );
    }
  });

  it('keeps demo write requests to maintenance routes blocked with 403', () => {
    for (const method of ['POST', 'PUT', 'DELETE']) {
      let status = 0;
      let nextCalled = false;
      blockDemoWrites(
        { isDemo: true, method } as AuthRequest,
        {
          status(code: number) {
            status = code;
            return this;
          },
          json() {
            return this;
          },
        } as never,
        () => {
          nextCalled = true;
        },
      );
      assert.equal(nextCalled, false);
      assert.equal(status, 403);
    }
  });
});
