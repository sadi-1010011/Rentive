/**
 * StatusBadge — booking/asset status-specific badge with correct color mapping.
 * Uses centralized status styles from constants.
 */

import React from 'react';
import { Badge } from './Badge';
import {
  ASSET_STATUS_STYLES,
  BOOKING_STATUS_STYLES,
  CUSTOMER_TIER_STYLES,
  PAYMENT_STATUS_STYLES,
} from '@/constants';

interface StatusBadgeProps {
  status: string;
  type: 'asset' | 'booking' | 'customer-tier' | 'payment';
  className?: string;
}

export function StatusBadge({ status, type, className }: StatusBadgeProps) {
  let styles: { bg: string; text: string } | undefined;

  switch (type) {
    case 'asset':
      styles = ASSET_STATUS_STYLES[status];
      break;
    case 'booking':
      styles = BOOKING_STATUS_STYLES[status];
      break;
    case 'customer-tier':
      styles = CUSTOMER_TIER_STYLES[status];
      break;
    case 'payment':
      styles = PAYMENT_STATUS_STYLES[status];
      break;
  }

  const bg = styles?.bg || 'bg-surface-muted';
  const text = styles?.text || 'text-ink-secondary';

  return (
    <Badge bg={bg} text={text} className={className}>
      {status}
    </Badge>
  );
}
