/**
 * Design System v2 — Ordered Chart Series Palette
 * Max 6 categories; additional categories are grouped as "Other".
 * Ordered for lightness & hue separation across deuteranopia, protanopia, and tritanopia.
 */

import type { ResolvedTheme } from '@/hooks/useTheme';

export const MAX_CHART_SERIES = 6;

export const CHART_SERIES_LIGHT = [
  '#4F46E5', // Indigo (primary series)
  '#0072B2', // Blue
  '#009E73', // Bluish green
  '#D55E00', // Vermilion
  '#CC79A7', // Reddish purple
  '#8A5A00', // Brass / Ochre
] as const;

export const CHART_SERIES_DARK = [
  '#A5B4FC', // Light Indigo (primary series)
  '#56B4E9', // Sky blue
  '#34D399', // Mint green
  '#FB923C', // Soft orange
  '#F0ABFC', // Orchid
  '#E3B341', // Brass
] as const;

export function getChartPalette(theme: ResolvedTheme): readonly string[] {
  return theme === 'dark' ? CHART_SERIES_DARK : CHART_SERIES_LIGHT;
}

export function getChartSeriesColor(index: number, theme: ResolvedTheme): string {
  const palette = getChartPalette(theme);
  return palette[index % palette.length];
}

/**
 * Groups items beyond maxCategories (default 6) into a single "Other" bucket.
 */
export function groupChartSeries<T extends { percentage: number }>(
  items: T[],
  createOther: (percentage: number, count: number) => T,
  maxCategories = MAX_CHART_SERIES,
): T[] {
  if (items.length <= maxCategories) return items;
  const head = items.slice(0, maxCategories - 1);
  const rest = items.slice(maxCategories - 1);
  const otherPct = Math.round(rest.reduce((sum, item) => sum + Number(item.percentage || 0), 0));
  return [...head, createOther(otherPct, rest.length)];
}
