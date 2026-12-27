import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

function parseBlockTokens(css: string, selectorRegex: RegExp): Record<string, string> {
  const match = css.match(selectorRegex);
  if (!match || !match[1]) {
    throw new Error(`Could not locate CSS block matching ${selectorRegex}`);
  }
  const tokens: Record<string, string> = {};
  const declRe = /(--color-[a-z0-9-]+)\s*:\s*([^;]+);/gi;
  let m: RegExpExecArray | null;
  while ((m = declRe.exec(match[1])) !== null) {
    tokens[m[1]] = m[2].trim();
  }
  return tokens;
}

function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrastRatio(fg: string, bg: string): number {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
const light = parseBlockTokens(css, /@theme\s*\{([\s\S]*?)\n\}/);
const dark = parseBlockTokens(css, /html\.dark\s*\{([\s\S]*?)\n\}/);

describe('Rentive v2 token contrast (WCAG AA/AAA)', () => {
  it('uses approved lightened dark edge-strong #786E5F', () => {
    expect(dark['--color-edge-strong'].toUpperCase()).toBe('#786E5F');
  });

  const textPairs: Array<[string, string, number, string]> = [
    ['--color-ink', '--color-canvas', 7, 'primary ink on canvas'],
    ['--color-ink', '--color-surface', 7, 'primary ink on surface'],
    ['--color-ink-secondary', '--color-canvas', 7, 'secondary ink on canvas'],
    ['--color-ink-secondary', '--color-surface', 7, 'secondary ink on surface'],
    ['--color-ink-muted', '--color-canvas', 4.5, 'muted ink on canvas'],
    ['--color-ink-muted', '--color-surface', 4.5, 'muted ink on surface'],
    ['--color-ink-faint', '--color-surface-field', 4.5, 'placeholder on surface-field'],
    ['--color-ink-faint', '--color-surface', 4.5, 'placeholder on surface'],
    ['--color-brand-contrast', '--color-brand', 4.5, 'primary button label'],
    ['--color-brand-text', '--color-surface', 4.5, 'brand text on surface'],
    ['--color-brand-text', '--color-brand-tint', 4.5, 'brand text on brand-tint'],
    ['--color-accent', '--color-accent-tint', 4.5, 'accent text on accent-tint'],
    ['--color-success', '--color-success-tint', 4.5, 'success badge'],
    ['--color-success-contrast', '--color-success', 4.5, 'success solid button'],
    ['--color-warning', '--color-warning-tint', 4.5, 'warning badge'],
    ['--color-danger', '--color-danger-tint', 4.5, 'danger badge'],
    ['--color-danger-contrast', '--color-danger', 4.5, 'danger solid button'],
    ['--color-info', '--color-info-tint', 4.5, 'info badge'],
    ['--color-neutral-status', '--color-neutral-status-tint', 4.5, 'neutral badge'],
  ];

  const nonTextPairs: Array<[string, string, number, string]> = [
    ['--color-edge-strong', '--color-canvas', 3, 'edge-strong on canvas'],
    ['--color-edge-strong', '--color-surface', 3, 'edge-strong on surface'],
    ['--color-edge-strong', '--color-surface-field', 3, 'edge-strong on surface-field'],
    ['--color-edge-strong', '--color-surface-muted', 3, 'edge-strong on surface-muted'],
    ['--color-edge-strong', '--color-surface-raised', 3, 'edge-strong on surface-raised'],
    ['--color-focus', '--color-canvas', 3, 'focus ring on canvas'],
    ['--color-focus', '--color-surface', 3, 'focus ring on surface'],
  ];

  for (const [modeName, tokens] of [
    ['light', light],
    ['dark', dark],
  ] as const) {
    for (const [fgKey, bgKey, minRatio, label] of [...textPairs, ...nonTextPairs]) {
      it(`${modeName}: ${label} (${fgKey} on ${bgKey}) >= ${minRatio}:1`, () => {
        const fg = tokens[fgKey];
        const bg = tokens[bgKey];
        expect(fg, `Missing ${fgKey} in ${modeName}`).toMatch(/^#[0-9a-fA-F]{6}$/);
        expect(bg, `Missing ${bgKey} in ${modeName}`).toMatch(/^#[0-9a-fA-F]{6}$/);
        const ratio = contrastRatio(fg, bg);
        expect(ratio, `${modeName} ${fg} on ${bg} = ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(
          minRatio,
        );
      });
    }
  }
});
