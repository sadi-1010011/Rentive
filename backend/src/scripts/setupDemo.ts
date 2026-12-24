import crypto from 'node:crypto';
import dotenv from 'dotenv';
import {
  DEMO_BUSINESS_NAME,
  DEMO_BUSINESS_STATE,
  DEMO_SAMPLE_GSTIN,
  resolveDemoTenant,
  seedDemoWorkspaceUnlocked,
} from '../services/demo.service';
import { getAdminClient } from '../services/supabase';

dotenv.config();

const BAN_DURATION_PERMANENT = '876600h'; // ~100 years: disables GoTrue login for the demo user

async function findUserIdByEmail(email: string): Promise<string | null> {
  const admin = getAdminClient();
  const target = email.toLowerCase();
  let page = 1;
  const perPage = 200;

  while (true) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    const match = (data.users || []).find((u) => (u.email || '').toLowerCase() === target);
    if (match) return match.id;
    if (!data.users || data.users.length < perPage) return null;
    page += 1;
  }
}

async function main() {
  const email = process.env.DEMO_USER_EMAIL?.trim();
  if (!email) {
    process.stderr.write('Error: DEMO_USER_EMAIL environment variable is required.\n');
    process.exit(1);
  }

  const admin = getAdminClient();
  const existingProfile = await resolveDemoTenant(admin);
  let demoUserId: string | null = existingProfile?.id ?? null;

  if (!demoUserId) {
    demoUserId = await findUserIdByEmail(email);
  }

  if (!demoUserId) {
    const randomPassword = crypto.randomBytes(32).toString('base64url');
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: randomPassword,
      email_confirm: true,
      ban_duration: BAN_DURATION_PERMANENT,
      user_metadata: { is_demo: true, full_name: DEMO_BUSINESS_NAME },
    });
    if (error || !data.user) {
      throw new Error(`Failed to create demo auth user: ${error?.message || 'unknown error'}`);
    }
    demoUserId = data.user.id;
    process.stdout.write(`Created banned demo auth user (${demoUserId}).\n`);
  } else {
    // Ensure GoTrue login stays disabled on re-runs without breaking service-role access.
    const { error: banErr } = await admin.auth.admin.updateUserById(demoUserId, {
      ban_duration: BAN_DURATION_PERMANENT,
      email_confirm: true,
    });
    if (banErr) {
      process.stderr.write(`Warning: could not update ban_duration: ${banErr.message}\n`);
    }
    process.stdout.write(`Using existing demo user (${demoUserId}).\n`);
  }

  // Flag profile with is_demo = true so seedDemoWorkspaceUnlocked accepts it.
  const { error: profErr } = await admin.from('profiles').upsert(
    {
      id: demoUserId,
      business_name: DEMO_BUSINESS_NAME,
      business_state: DEMO_BUSINESS_STATE,
      tax_id: DEMO_SAMPLE_GSTIN,
      sac_code: null,
      onboarding_completed: true,
      is_demo: true,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' },
  );
  if (profErr) throw profErr;

  const summary = await seedDemoWorkspaceUnlocked(admin, demoUserId);
  process.stdout.write(
    `Demo workspace seeded: ${summary.categories} categories, ${summary.assets} assets, ${summary.customers} customers, ${summary.bookings} bookings, ${summary.payments} ledger entries, ${summary.maintenanceLogs} maintenance log(s), ${summary.notifications} notifications.\n`,
  );
}

main().catch((err) => {
  process.stderr.write(`Demo setup failed: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
