/**
 * StatusBadge — booking/asset/payment/customer-tier badge with semantic colors, 1px border, and icon.
 * Never communicates status by color alone.
 */

import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  ArrowLeftRight,
  Calendar,
  CheckCircle2,
  Clock,
  Crown,
  Info,
  Package,
  Pencil,
  RotateCcw,
  Shield,
  ShieldCheck,
  Sparkles,
  Truck,
  User,
  Wrench,
  XCircle,
} from 'lucide-react';
import { Badge } from './Badge';
import {
  ASSET_STATUS_STYLES,
  BOOKING_STATUS_STYLES,
  CUSTOMER_TIER_STYLES,
  KYC_STATUS_STYLES,
  PAYMENT_STATUS_STYLES,
  type StatusIconName,
  type StatusStyleEntry,
} from '@/constants';

const ICON_MAP: Record<StatusIconName, React.ElementType> = {
  check: CheckCircle2,
  calendar: Calendar,
  handover: ArrowLeftRight,
  truck: Truck,
  clock: Clock,
  alert: AlertCircle,
  'alert-triangle': AlertTriangle,
  wrench: Wrench,
  archive: Archive,
  pencil: Pencil,
  package: Package,
  x: XCircle,
  info: Info,
  shield: Shield,
  'shield-check': ShieldCheck,
  'rotate-ccw': RotateCcw,
  crown: Crown,
  sparkles: Sparkles,
  user: User,
};

interface StatusBadgeProps {
  status: string;
  type: 'asset' | 'booking' | 'customer-tier' | 'payment' | 'kyc';
  showIcon?: boolean;
  className?: string;
}

export function StatusBadge({ status, type, showIcon = true, className }: StatusBadgeProps) {
  let styles: StatusStyleEntry | undefined;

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
    case 'kyc':
      styles = KYC_STATUS_STYLES[status];
      break;
  }

  const bg = styles?.bg || 'bg-neutral-status-tint';
  const text = styles?.text || 'text-neutral-status';
  const border = styles?.border || 'border-neutral-status-border';
  const Icon = showIcon && styles?.icon ? ICON_MAP[styles.icon] : null;

  return (
    <Badge
      bg={bg}
      text={text}
      border={border}
      icon={Icon ? <Icon className="h-3 w-3 stroke-[2.25]" aria-hidden="true" /> : undefined}
      className={className}
    >
      {status}
    </Badge>
  );
}
