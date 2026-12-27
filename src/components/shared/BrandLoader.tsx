import { useEffect, useState } from 'react';

interface BrandLoaderProps {
  /** Use full dynamic viewport height for top-level gates; false fits cleanly inside AppShell. */
  fullScreen?: boolean;
  label?: string;
  /** Delay before painting so sub-threshold loads never flash. Defaults to 0 (instant). */
  delayMs?: number;
}

export function BrandLoader({
  fullScreen = true,
  label = 'Loading workspace',
  delayMs = 0,
}: BrandLoaderProps) {
  const [visible, setVisible] = useState(delayMs <= 0);

  useEffect(() => {
    if (delayMs <= 0) {
      setVisible(true);
      return;
    }
    const timer = window.setTimeout(() => setVisible(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [delayMs]);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className={`bg-canvas pb-safe relative flex w-full flex-col items-center justify-center overflow-hidden px-6 select-none ${
        fullScreen ? 'min-h-dvh' : 'min-h-[60dvh] rounded-3xl py-12'
      }`}
    >
      {/* Ambient indigo & brass radial glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 h-60 w-60 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-55 blur-3xl sm:h-72 sm:w-72"
        style={{
          background:
            'radial-gradient(circle, color-mix(in srgb, var(--color-brand) 28%, transparent) 0%, color-mix(in srgb, var(--color-accent-bright) 14%, transparent) 45%, transparent 72%)',
        }}
      />

      <div className="animate-fadeIn relative z-10 flex flex-col items-center gap-5 sm:gap-6">
        {/* Precision orbital ring framing the monogram */}
        <div className="relative flex h-20 w-20 items-center justify-center sm:h-24 sm:w-24">
          {/* Outer faint static track */}
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 h-full w-full"
          >
            <circle
              cx="50"
              cy="50"
              r="45"
              fill="none"
              className="stroke-edge-strong/50"
              strokeWidth="2.5"
            />
          </svg>

          {/* Animated indigo-to-brass sweep arc (inline style stopColor ensures Safari/iOS WebKit compatibility) */}
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="loader-essential-motion absolute inset-0 h-full w-full animate-[rentiveOrbit_1.1s_cubic-bezier(0.55,0.15,0.45,0.85)_infinite]"
          >
            <defs>
              <linearGradient id="rentiveLoaderArc" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" style={{ stopColor: 'var(--color-brand)', stopOpacity: 1 }} />
                <stop
                  offset="55%"
                  style={{ stopColor: 'var(--color-accent-bright)', stopOpacity: 0.85 }}
                />
                <stop offset="100%" style={{ stopColor: 'var(--color-brand)', stopOpacity: 0 }} />
              </linearGradient>
            </defs>
            <circle
              cx="50"
              cy="50"
              r="45"
              fill="none"
              stroke="url(#rentiveLoaderArc)"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray="124 170"
            />
          </svg>

          {/* Subtle inner halo */}
          <div
            aria-hidden="true"
            className="bg-brand-tint/80 border-brand/25 absolute inset-2.5 rounded-full border shadow-inner sm:inset-3"
          />

          {/* Rentive monogram emblem */}
          <img
            src="/favicon.svg"
            alt=""
            className="relative z-10 h-11 w-11 rounded-2xl shadow-md ring-1 ring-black/5 sm:h-13 sm:w-13 dark:ring-white/10"
          />
        </div>

        {/* Wordmark + crisp indeterminate indigo/brass bar */}
        <div className="flex flex-col items-center gap-2.5 text-center">
          <div className="space-y-1">
            <p className="font-display text-ink text-lg font-semibold tracking-tight sm:text-xl">
              Rentive
            </p>
            <p className="text-ink-muted text-[10px] font-semibold tracking-[0.22em] uppercase sm:text-[11px]">
              {label}
            </p>
          </div>

          <div
            aria-hidden="true"
            className="bg-edge relative h-0.5 w-28 overflow-hidden rounded-full sm:w-36"
          >
            <span className="loader-essential-motion from-brand/0 via-brand to-accent-bright/80 absolute inset-y-0 left-0 w-1/2 animate-[rentiveShimmer_1.35s_ease-in-out_infinite] rounded-full bg-gradient-to-r" />
          </div>
        </div>
      </div>

      <span className="sr-only">{label}...</span>
    </div>
  );
}
