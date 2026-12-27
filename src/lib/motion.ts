import type { Transition, Variants, ViewportOptions } from 'motion/react';

export const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const DURATION_FAST = 0.16;
export const DURATION_BASE = 0.2;
export const DURATION_REVEAL = 0.38;

export const SPRING_SNAPPY: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 32,
  mass: 0.8,
};

export const SPRING_SHEET: Transition = {
  type: 'spring',
  stiffness: 360,
  damping: 34,
  mass: 0.9,
};

export const VIEWPORT_ONCE: ViewportOptions = {
  once: true,
  amount: 'some',
};

/**
 * Mount-only fade + subtle rise for route views so the new URL immediately
 * displays its own page or skeleton without lingering previous-page frames.
 */
export const pageTransitionVariants: Variants = {
  initial: { opacity: 0, y: 6 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: DURATION_BASE, ease: EASE_OUT_EXPO },
  },
};

export const tabPanelVariants: Variants = {
  initial: { opacity: 0, y: 5 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: DURATION_FAST, ease: EASE_OUT_EXPO },
  },
};

export const scrollRevealVariants: Variants = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: DURATION_REVEAL, ease: EASE_OUT_EXPO },
  },
};
