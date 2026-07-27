/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { KeyRound } from 'lucide-react';

interface SplashProps {
  onComplete: () => void;
}

export default function Splash({ onComplete }: SplashProps) {
  const [fadeOut, setFadeOut] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setFadeOut(true);
      const completeTimer = setTimeout(() => {
        onComplete();
      }, 500); // Allow fade animation to finish
      return () => clearTimeout(completeTimer);
    }, 2200);

    return () => clearTimeout(timer);
  }, [onComplete]);

  return (
    <div
      id="splash-screen"
      className={`fixed inset-0 z-50 bg-[#faf9f6] flex flex-col justify-between p-12 transition-opacity duration-500 ${
        fadeOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="flex-1" />
      <main className="flex flex-col items-center justify-center flex-none">
        <div className="flex flex-col items-center animate-pulse">
          {/* Golden Logo Icon */}
          <div className="flex h-24 w-24 items-center justify-center rounded-full bg-white shadow-md mb-6 border border-[#e3e2e0]">
            <KeyRound className="text-[#d4af37] w-12 h-12 stroke-[1.5]" />
          </div>
          {/* Brand Name */}
          <h1 className="font-sans text-4xl font-semibold text-[#1a1c1a] tracking-tight text-center">
            Rentive
          </h1>
        </div>
      </main>
      <footer className="flex-1 flex items-end justify-center">
        <p className="font-sans text-xs text-[#7f7663] tracking-widest uppercase font-medium">
          Powered by Intelligence
        </p>
      </footer>
    </div>
  );
}
