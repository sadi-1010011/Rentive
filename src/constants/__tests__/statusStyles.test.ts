import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createElement } from 'react';
import {
  ASSET_STATUS_STYLES,
  BOOKING_STATUS_STYLES,
  CUSTOMER_TIER_STYLES,
  KYC_STATUS_STYLES,
  PAYMENT_STATUS_STYLES,
} from '@/constants';
import {
  CHART_SERIES_DARK,
  CHART_SERIES_LIGHT,
  MAX_CHART_SERIES,
  groupChartSeries,
} from '@/constants/charts';
import { StatusBadge } from '@/components/ui/StatusBadge';

describe('Status styles & chart palette contracts', () => {
  const maps = [
    ['ASSET_STATUS_STYLES', ASSET_STATUS_STYLES],
    ['BOOKING_STATUS_STYLES', BOOKING_STATUS_STYLES],
    ['PAYMENT_STATUS_STYLES', PAYMENT_STATUS_STYLES],
    ['KYC_STATUS_STYLES', KYC_STATUS_STYLES],
    ['CUSTOMER_TIER_STYLES', CUSTOMER_TIER_STYLES],
  ] as const;

  for (const [name, map] of maps) {
    it(`${name}: every status has bg, text, border, and icon (never colour-alone)`, () => {
      for (const [status, style] of Object.entries(map)) {
        expect(style.bg, `${name}.${status}.bg`).toBeTruthy();
        expect(style.text, `${name}.${status}.text`).toBeTruthy();
        expect(style.border, `${name}.${status}.border`).toBeTruthy();
        expect(style.icon, `${name}.${status}.icon`).toBeTruthy();
      }
    });
  }

  it('StatusBadge renders label, semantic border class, and decorative icon', () => {
    const { container } = render(
      createElement(StatusBadge, { status: 'Overdue', type: 'booking' }),
    );
    expect(screen.getByText('Overdue')).toBeInTheDocument();
    const badge = container.firstElementChild;
    expect(badge?.className).toContain('bg-danger-tint');
    expect(badge?.className).toContain('text-danger');
    expect(badge?.className).toContain('border-danger-border');
    expect(badge?.querySelector('svg')).toBeInTheDocument();
  });

  it('StatusBadge maps Ready for Pickup to brass accent signature tokens', () => {
    const { container } = render(
      createElement(StatusBadge, { status: 'Ready for Pickup', type: 'booking' }),
    );
    const badge = container.firstElementChild;
    expect(badge?.className).toContain('bg-accent-tint');
    expect(badge?.className).toContain('text-accent');
  });

  it('chart palettes have exactly MAX_CHART_SERIES (6) entries and group overflow as Other', () => {
    expect(CHART_SERIES_LIGHT).toHaveLength(MAX_CHART_SERIES);
    expect(CHART_SERIES_DARK).toHaveLength(MAX_CHART_SERIES);

    const items = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ name: `Cat ${n}`, percentage: 10 }));
    const grouped = groupChartSeries(items, (pct, count) => ({
      name: `Other (${count})`,
      percentage: pct,
    }));
    expect(grouped).toHaveLength(6);
    expect(grouped[5]).toEqual({ name: 'Other (3)', percentage: 30 });
  });
});
