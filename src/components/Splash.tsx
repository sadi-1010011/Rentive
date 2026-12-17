/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { KeyRound } from 'lucide-react';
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
      }, 450);
    }, 1800);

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
      transition={{ duration: 0.4, ease: EASE_OUT_EXPO }}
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
          <div className="bg-surface border-edge mb-6 flex h-24 w-24 items-center justify-center rounded-full border shadow-md">
            <KeyRound className="text-brand-accent h-10 w-10 stroke-[1.5]" />
          </div>
          <h1 className="text-ink text-center font-sans text-4xl font-semibold tracking-tight">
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
