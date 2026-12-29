import type { Request, Response } from 'express';
import { attachLedgersToBookings } from '../services/booking.service';
import { verifyCronSecret } from '../services/demo.service';
import { escapeEmailHtml, sendEmail } from '../services/email.service';
import { getAdminClient } from '../services/supabase';
import { formatShopDateTime, getShopDayBoundsUtc, resolveShopTimezone } from '../utils/bookingTime';
import { formatCurrency } from '../utils/format';
import { asyncHandler, HttpError } from '../utils/httpError';

/**
 * Triggered daily by Render Cron, GitHub Actions, or Supabase pg_cron.
 * Protected via `x-cron-secret` header matching `process.env.CRON_SECRET`.
 */
export const runDailyReminders = asyncHandler(async (req: Request, res: Response) => {
  const configuredSecret = process.env.CRON_SECRET;
  const providedSecret = String(req.headers['x-cron-secret'] || '');

  if (!verifyCronSecret(providedSecret, configuredSecret)) {
    throw new HttpError(401, 'Unauthorized cron invocation.');
  }

  const supabase = getAdminClient();
  const { data: profiles, error: profErr } = await supabase
    .from('profiles')
    .select('id, business_name, full_name, preferences, currency, timezone, is_demo')
    .eq('is_demo', false);

  if (profErr) throw profErr;

  const now = new Date();

  let notificationsCreated = 0;
  let emailsSent = 0;

  for (const profile of profiles || []) {
    if (profile.is_demo) continue;
    const prefs = (profile.preferences || {}) as {
      emailAlerts?: boolean;
      lowInventory?: boolean;
      weeklyReports?: boolean;
    };

    const shopTz = resolveShopTimezone(profile.timezone).timezone;
    const { startUtc: startOfToday, endUtc: endOfToday } = getShopDayBoundsUtc(now, shopTz);

    const { data: bookings } = await supabase
      .from('bookings')
      .select('id, status, start_date, end_date, pickup_at, return_at, booking_timezone, customers(name)')
      .eq('tenant_id', profile.id)
      .in('status', ['Upcoming', 'Ready for Pickup', 'Active', 'Out for Delivery', 'Overdue Payment']);

    const bookingsWithLedger = await attachLedgersToBookings(supabase, profile.id, bookings || []);

    const dueHandovers = bookingsWithLedger.filter((b) => {
      const sd = new Date(b.pickup_at || b.start_date);
      return (
        ['Upcoming', 'Ready for Pickup'].includes(b.status) &&
        sd >= startOfToday &&
        sd <= endOfToday
      );
    });

    const dueReturns = bookingsWithLedger.filter((b) => {
      const ed = new Date(b.return_at || b.end_date);
      return ['Active', 'Out for Delivery'].includes(b.status) && ed <= endOfToday;
    });

    const handoverPreview = dueHandovers
      .slice(0, 3)
      .map((b) => formatShopDateTime(b.pickup_at || b.start_date, b.booking_timezone || shopTz))
      .join(', ');
    const returnPreview = dueReturns
      .slice(0, 3)
      .map((b) => formatShopDateTime(b.return_at || b.end_date, b.booking_timezone || shopTz))
      .join(', ');

    const outstandingBalance =
      Math.round(
        bookingsWithLedger.reduce((sum, b) => sum + b.ledger.amountDue, 0) * 100,
      ) / 100;
    const openBalanceCount = bookingsWithLedger.filter((b) => b.ledger.amountDue > 0).length;

    const currencySymbol =
      profile.currency === 'USD'
        ? '$'
        : profile.currency === 'EUR'
          ? '€'
          : profile.currency === 'GBP'
            ? '£'
            : '₹';

    if (dueHandovers.length > 0 || dueReturns.length > 0 || openBalanceCount > 0) {
      const formattedBalance = formatCurrency(outstandingBalance, currencySymbol);
      const balanceNote =
        openBalanceCount > 0
          ? ` ${openBalanceCount} booking(s) have ${formattedBalance} due.`
          : '';
      await supabase.from('notifications').insert({
        tenant_id: profile.id,
        title: "Today's Rental Agenda",
        message: `${dueHandovers.length} handover(s)${handoverPreview ? ` (${handoverPreview})` : ''} and ${dueReturns.length} return(s)${returnPreview ? ` (${returnPreview})` : ''} scheduled today.${balanceNote}`,
        type: dueReturns.length > 0 || openBalanceCount > 0 ? 'warning' : 'info',
        link: '/calendar',
        is_read: false,
      });
      notificationsCreated += 1;

      if (prefs.emailAlerts) {
        const { data: authUser } = await supabase.auth.admin.getUserById(profile.id);
        const toEmail = authUser?.user?.email;
        if (toEmail) {
          const emailRes = await sendEmail({
            to: toEmail,
            subject: `[${profile.business_name || 'Rentive'}] Today's Agenda: ${dueHandovers.length} pickups, ${dueReturns.length} returns`,
            html: `
              <h2>Hello ${escapeEmailHtml(profile.full_name || 'there')},</h2>
              <p>Here is your daily rental summary for <strong>${escapeEmailHtml(profile.business_name || 'Rentive')}</strong>:</p>
              <ul>
                <li><strong>Pickups / Handovers today:</strong> ${dueHandovers.length}</li>
                <li><strong>Returns due / overdue:</strong> ${dueReturns.length}</li>
                <li><strong>Outstanding balance due:</strong> ${escapeEmailHtml(formattedBalance)} (${openBalanceCount} booking(s))</li>
              </ul>
              <p><a href="https://rentive-phi.vercel.app/calendar">Open Calendar →</a></p>
            `,
          });
          if (emailRes.sent) emailsSent += 1;
        }
      }
    }
  }

  res.json({
    ok: true,
    tenantsChecked: (profiles || []).length,
    notificationsCreated,
    emailsSent,
  });
});
