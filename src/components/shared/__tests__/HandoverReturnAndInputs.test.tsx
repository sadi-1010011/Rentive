import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { BookingCard } from '@/components/bookings/BookingCard';
import { CustomerRegistrationForm } from '@/components/bookings/CustomerRegistrationForm';
import { DateRangePickerModal } from '@/components/bookings/DateRangePickerModal';
import { TodayAgendaList } from '@/components/dashboard/TodayAgendaList';
import { AssetForm } from '@/components/inventory/AssetForm';
import { CategoryForm } from '@/components/categories/CategoryForm';
import { HandoverConfirmDialog } from '@/components/shared/HandoverConfirmDialog';
import { ReturnBookingModal } from '@/components/shared/ReturnBookingModal';
import type { AgendaItem } from '@/lib/domain';
import { formatDateTimeLocalInput } from '@/lib/domain/lateFee';
import type { Booking } from '@/types';

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

const makeBooking = (overrides: Partial<Booking> = {}): Booking => ({
  id: 'booking-123456',
  customerName: 'T1TEST Customer',
  customerEmail: 't1@example.com',
  customerTier: 'Standard',
  assetName: 'Sony A7 IV',
  assetId: 'asset-1',
  startDate: 'Dec 20, 2026',
  endDate: 'Dec 20, 2026',
  rawStartDate: '2026-12-20T12:00:00.000Z',
  rawEndDate: '2026-12-20T12:00:00.000Z',
  status: 'Active',
  details: '',
  total: 2400,
  subtotal: 2400,
  deliveryType: 'Pickup',
  insuranceType: 'None',
  rentedAssets: [{ id: 'asset-1', name: 'Sony A7 IV', rate: 2400, status: 'Rented' }],
  ...overrides,
});

describe('text input space preservation regression tests', () => {
  it('preserves spaces while typing in CustomerRegistrationForm and trims only on submit', async () => {
    const user = userEvent.setup();
    const onSubmitPayload = vi.fn();

    render(
      <MemoryRouter>
        <CustomerRegistrationForm
          isSubmitting={false}
          onCancel={vi.fn()}
          onSubmitPayload={onSubmitPayload}
        />
      </MemoryRouter>,
    );

    const nameInput = screen.getByLabelText(/Full Name/i);
    await user.type(nameInput, '  RETEST Customer  ');
    expect(nameInput).toHaveValue('  RETEST Customer  ');

    await user.type(screen.getByLabelText(/Email Address/i), 'retest@example.com');
    await user.click(screen.getByRole('button', { name: /Register Customer/i }));

    expect(onSubmitPayload).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'RETEST Customer',
        email: 'retest@example.com',
      }),
    );
  });

  it('preserves spaces while typing in AssetForm and CategoryForm', async () => {
    const user = userEvent.setup();
    const onAssetSubmit = vi.fn();

    const { unmount } = render(
      <MemoryRouter>
        <AssetForm
          editingAsset={null}
          categories={[{ id: 'cat-1', title: 'Cinema Cameras', description: '', itemCount: 0, image: '' }]}
          currencySymbol="₹"
          isSubmitting={false}
          onCancel={vi.fn()}
          onSubmitPayload={onAssetSubmit}
        />
      </MemoryRouter>,
    );

    const assetName = screen.getByLabelText(/Asset Name/i);
    await user.type(assetName, 'Sony A7 IV');
    expect(assetName).toHaveValue('Sony A7 IV');
    unmount();

    const onCategorySubmit = vi.fn();
    render(
      <MemoryRouter>
        <CategoryForm
          isEditing={false}
          isSubmitting={false}
          onCancel={vi.fn()}
          onSubmitValues={onCategorySubmit}
        />
      </MemoryRouter>,
    );

    const categoryTitle = screen.getByLabelText(/Category Title/i);
    await user.type(categoryTitle, 'Cinema Cameras');
    expect(categoryTitle).toHaveValue('Cinema Cameras');
  });
});

describe('DateRangePickerModal backdated bookings', () => {
  it('enables previous month navigation and clicking past dates', () => {
    const onMonthChange = vi.fn();
    const onChangeRange = vi.fn();
    const now = new Date();

    render(
      <DateRangePickerModal
        isOpen
        startDate="Dec 23, 2026"
        endDate="Dec 24, 2026"
        currentMonthView={new Date(now.getFullYear(), now.getMonth(), 1)}
        onMonthChange={onMonthChange}
        onChangeRange={onChangeRange}
        onClose={vi.fn()}
      />,
    );

    const prevMonthBtn = screen.getByRole('button', { name: /Previous month/i });
    expect(prevMonthBtn).not.toBeDisabled();
    fireEvent.click(prevMonthBtn);
    expect(onMonthChange).toHaveBeenCalledTimes(1);

    const yesterdayBtn = screen.getByRole('button', { name: 'Yesterday' });
    fireEvent.click(yesterdayBtn);
    expect(onChangeRange).toHaveBeenCalledTimes(1);
  });
});

describe('BookingCard early handover & inline disabled reasons', () => {
  it('keeps future booking handover enabled as Hand Over Early and allows returning Active future booking', () => {
    const onHandover = vi.fn();
    const onMarkReturned = vi.fn();
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 5);
    const futureIso = futureDate.toISOString();

    const { rerender } = render(
      <BookingCard
        booking={makeBooking({
          status: 'Ready for Pickup',
          rawStartDate: futureIso,
          rentedAssets: [{ id: 'asset-1', name: 'Sony A7 IV', rate: 2400, status: 'Available' }],
        })}
        activeTab="Upcoming"
        currencySymbol="₹"
        isUpdating={false}
        onSelect={vi.fn()}
        onEditDraft={vi.fn()}
        onConfirmDraft={vi.fn()}
        onHandover={onHandover}
        onMarkReturned={onMarkReturned}
      />,
    );

    const earlyBtn = screen.getByRole('button', { name: /Hand Over Early/i });
    expect(earlyBtn).not.toBeDisabled();
    fireEvent.click(earlyBtn);
    expect(onHandover).toHaveBeenCalledTimes(1);

    rerender(
      <BookingCard
        booking={makeBooking({
          status: 'Active',
          rawStartDate: futureIso,
          actualHandoverAt: new Date().toISOString(),
        })}
        activeTab="Active"
        currencySymbol="₹"
        isUpdating={false}
        onSelect={vi.fn()}
        onEditDraft={vi.fn()}
        onConfirmDraft={vi.fn()}
        onHandover={onHandover}
        onMarkReturned={onMarkReturned}
      />,
    );

    const returnBtn = screen.getByRole('button', { name: /Mark Returned/i });
    expect(returnBtn).not.toBeDisabled();
    fireEvent.click(returnBtn);
    expect(onMarkReturned).toHaveBeenCalledTimes(1);
  });

  it('shows an inline reason next to disabled action when asset is deleted', () => {
    render(
      <BookingCard
        booking={makeBooking({ status: 'Ready for Pickup', rentedAssets: [] })}
        activeTab="Upcoming"
        currencySymbol="₹"
        isUpdating={false}
        onSelect={vi.fn()}
        onEditDraft={vi.fn()}
        onConfirmDraft={vi.fn()}
        onHandover={vi.fn()}
        onMarkReturned={vi.fn()}
      />,
    );

    const handoverBtn = screen.getByRole('button', { name: /Handover/i });
    expect(handoverBtn).toBeDisabled();
    expect(screen.getByText(/Action disabled: linked asset was deleted\./i)).toBeInTheDocument();
  });
});

describe('TodayAgendaList disabled bug fix', () => {
  it('disables button when item.isDisabled is true and shows inline reason', () => {
    const items: AgendaItem[] = [
      {
        id: 'start-1',
        bookingId: 'b1',
        actionType: 'start',
        deliveryType: 'Pickup',
        time: '10:00 AM',
        date: '2026-12-23',
        type: 'SELF PICKUP',
        assetName: 'Deleted Lens',
        renter: 'Ria',
        status: 'Ready for Pickup',
        actionText: 'Asset Deleted',
        actionCompletedText: 'Handover Completed',
        isCompleted: false,
        isDisabled: true,
        isEarlyHandover: false,
        disabledReason: 'Linked asset was deleted or is missing. Handover and return are blocked.',
        badgeLabel: 'Ready for Pickup',
      },
    ];

    render(
      <MemoryRouter>
        <TodayAgendaList
          items={items}
          isUpdating={false}
          onViewDetails={vi.fn()}
          onTriggerAction={vi.fn()}
        />
      </MemoryRouter>,
    );

    expect(screen.getByRole('button', { name: /Asset Deleted/i })).toBeDisabled();
    expect(screen.getByText(/Linked asset was deleted or is missing/i)).toBeInTheDocument();
  });
});

describe('HandoverConfirmDialog & ReturnBookingModal', () => {
  it('confirms early handover with actual handover timestamp', () => {
    const onConfirm = vi.fn();
    render(
      <HandoverConfirmDialog
        booking={makeBooking({ status: 'Ready for Pickup', startDate: 'Dec 28, 2026', rawStartDate: '2026-12-28T04:30:00.000Z', bookingTimezone: 'Asia/Kolkata' })}
        onClose={vi.fn()}
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByText(/Scheduled to start on 28 Dec 2026, 10:00 AM IST\./i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Confirm Handover/i }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(typeof onConfirm.mock.calls[0]?.[0]).toBe('string');
  });

  it('calculates late fee, allows editing, resetting, and waiving without charging', () => {
    const onConfirm = vi.fn();
    // Scheduled return Dec 20, 2026 12:00 PM IST (06:30:00Z)
    const booking = makeBooking({
      rawEndDate: '2026-12-20T06:30:00.000Z',
      returnAt: '2026-12-20T06:30:00.000Z',
      bookingTimezone: 'Asia/Kolkata',
      rentedAssets: [{ id: 'asset-1', name: 'Sony A7 IV', rate: 2400, status: 'Rented' }],
    });

    render(
      <ReturnBookingModal
        booking={booking}
        currencySymbol="₹"
        onClose={vi.fn()}
        onConfirm={onConfirm}
      />,
    );

    // Move actual return to 2h 30m after 12:00 PM -> 1h 30m past 60m grace -> 2 billable hrs * ₹100/hr = ₹200
    const returnInput = screen.getByLabelText(/Actual Return Date & Time/i);
    const lateDate = new Date(2026, 11, 20, 14, 30, 0);
    fireEvent.change(returnInput, { target: { value: formatDateTimeLocalInput(lateDate) } });

    const feeInput = screen.getByLabelText(/^Late Fee \(/i);
    expect(feeInput).toHaveValue(200);

    // Edit fee to 150, verify reset appears
    fireEvent.change(feeInput, { target: { value: '150' } });
    expect(feeInput).toHaveValue(150);
    expect(screen.getByRole('button', { name: /Reset \(₹200\)/i })).toBeInTheDocument();

    // Waive fee with reason
    fireEvent.click(screen.getByLabelText(/Waive late fee/i));
    fireEvent.change(screen.getByLabelText(/Waiver Reason/i), {
      target: { value: 'Repeat customer goodwill' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Confirm Return/i }));

    expect(onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        late_fee_waived: true,
        late_fee_amount: 0,
        calculated_late_fee: 200,
        waive_reason: 'Repeat customer goodwill',
      }),
    );
  });
});
