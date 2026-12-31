import { motion } from 'framer-motion';
import { RefreshCw } from 'lucide-react';
import React, { useRef, useState } from 'react';
import { triggerHaptic } from '../native/rafzInstaller';

interface PullToRefreshProps {
  isRefreshing: boolean;
  disabled?: boolean;
  onRefresh: () => void;
  children: React.ReactNode;
}

const THRESHOLD = 68;

export function PullToRefresh({
  isRefreshing,
  disabled = false,
  onRefresh,
  children,
}: PullToRefreshProps) {
  const startY = useRef<number | null>(null);
  const hapticFired = useRef(false);
  const [pullY, setPullY] = useState(0);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (disabled || isRefreshing) return;
    if (window.scrollY <= 0) {
      startY.current = e.touches[0].clientY;
      hapticFired.current = false;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (disabled || startY.current === null || isRefreshing) return;
    const delta = e.touches[0].clientY - startY.current;
    if (delta > 0) {
      const damped = Math.min(96, delta * 0.48);
      setPullY(damped);
      if (damped >= THRESHOLD && !hapticFired.current) {
        hapticFired.current = true;
        void triggerHaptic('light');
      }
    }
  };

  const handleTouchEnd = () => {
    if (!disabled && pullY >= THRESHOLD && !isRefreshing) {
      onRefresh();
    }
    startY.current = null;
    setPullY(0);
  };

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className="relative flex-1"
    >
      {(pullY > 6 || isRefreshing) && (
        <div
          className="pointer-events-none flex items-center justify-center overflow-hidden transition-[height] duration-150"
          style={{ height: isRefreshing ? 48 : pullY }}
        >
          <motion.div
            animate={{ rotate: isRefreshing ? 360 : pullY * 4 }}
            transition={
              isRefreshing
                ? { repeat: Infinity, duration: 0.9, ease: 'linear' }
                : { duration: 0 }
            }
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.12] bg-[#11131A] text-violet-300"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          </motion.div>
        </div>
      )}
      {children}
    </div>
  );
}
