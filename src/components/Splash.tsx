/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { EASE_OUT_EXPO } from '@/lib/motion';

interface SplashProps {
  onComplete: () => void;
}

export default function Splash({ onComplete }: SplashProps) {
  const [fadeOut, setFadeOut] = useState(false);

  useEffect(() => {
    let completeTimer: ReturnType<typeof setTimeout> | undefined;
    const timer = setTimeout(() => {
      setFadeOut(true);
      completeTimer = setTimeout(() => {
        onComplete();
      }, 280);
    }, 650);

    return () => {
      clearTimeout(timer);
      if (completeTimer) clearTimeout(completeTimer);
    };
  }, [onComplete]);

  return (
    <motion.div
      id="splash-screen"
      initial={{ opacity: 1 }}
      animate={{ opacity: fadeOut ? 0 : 1 }}
      transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
      className={`bg-canvas fixed inset-0 z-50 flex flex-col justify-between p-12 ${
        fadeOut ? 'pointer-events-none' : ''
      }`}
    >
      <div className="flex-1" />
      <main className="flex flex-none flex-col items-center justify-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.6, ease: EASE_OUT_EXPO }}
          className="flex flex-col items-center"
        >
          <img
            src="/favicon.svg"
            alt="Rentive logo"
            className="mb-6 h-20 w-20 rounded-2xl shadow-md"
          />
          <h1 className="text-ink font-display text-center text-4xl font-semibold tracking-tight">
            Rentive
          </h1>
        </motion.div>
      </main>
      <footer className="pb-safe flex flex-1 items-end justify-center">
        <p className="text-ink-muted font-sans text-xs font-medium tracking-widest uppercase">
          Rental Management System
        </p>
      </footer>
    </motion.div>
  );
}
